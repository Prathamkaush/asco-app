import { WorkspaceCatalog, defaultCatalog } from './catalog';
import { Allocation, Database, Employee, Entry, EntryInput, Project, roles } from './models';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canAccessProject,
  canPerformAction,
  isAdmin,
  sameDay,
  validAccount,
} from './permissions';

let sequence = 0;
export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(++sequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export function assert(condition: unknown, message = 'Access denied'): asserts condition {
  if (!condition) throw new Error(message);
}
export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100);
export function paise(value: string) {
  assert(/^\d+(\.\d{1,2})?$/.test(value.trim()), 'Enter a valid amount (maximum 2 decimals)');
  const n = Math.round(Number(value) * 100);
  assert(Number.isSafeInteger(n) && n > 0, 'Amount must be positive');
  return n;
}
export const nextEmployeeId = (db: Database) =>
  `EMP-${String(db.employeeSequence + 1).padStart(3, '0')}`;
export const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
export const totals = (entries: Entry[]) =>
  entries
    .filter((e) => !e.deletedAt && e.module === 'expense')
    .reduce(
      (t, e) => ({
        total: t.total + e.amount,
        approved: t.approved + (e.status === 'Approved' ? e.amount : 0),
        waiting: t.waiting + (e.status === 'Waiting' ? e.amount : 0),
      }),
      { total: 0, approved: 0, waiting: 0 },
    );
export const pettyBalance = (db: Database, p: string, employee: string) =>
  db.allocations
    .filter((a) => a.projectId === p && a.employeeId === employee)
    .reduce((n, a) => n + a.amount, 0) -
  db.entries
    .filter(
      (e) =>
        e.module === 'expense' &&
        !e.deletedAt &&
        e.projectId === p &&
        e.pettyEmployee === employee &&
        e.status !== 'Rejected',
    )
    .reduce((n, e) => n + e.amount, 0);
export type Command =
  | { type: 'employee'; value: Omit<Employee, 'id'>; id?: string }
  | { type: 'project'; value: Omit<Project, 'id'>; id?: string; assigned: string[] }
  | { type: 'save'; value: EntryInput; id?: string }
  | { type: 'approve'; id: string; reject?: string }
  | { type: 'order'; id: string; vendor: string }
  | { type: 'receive'; id: string; quantity: number; attachment?: Entry['attachment'] }
  | { type: 'purchase'; id: string; amount: number }
  | { type: 'revision'; id: string; attachment: NonNullable<Entry['attachment']>; gfc: boolean }
  | { type: 'delete' | 'restore'; entity: 'employee' | 'entry'; id: string; reason?: string }
  | { type: 'allocate'; projectId: string; employeeId: string; amount: number }
  | { type: 'sync'; operationIds: string[] };

export function requireEntryAccess(
  user: Employee | undefined,
  entry: Entry,
  action: Parameters<typeof canPerformAction>[3],
) {
  assert(!entry.deletedAt, 'This entry is deleted');
  assert(canPerformAction(user, entry.projectId, entry.module, action));
  if (entry.module === 'documents')
    assert(canAccessDocumentFolder(user, entry.projectId, entry.category));
  if (entry.module === 'drawings')
    assert(canAccessDrawingCategory(user, entry.projectId, entry.category));
}
function validateEntry(v: EntryInput, catalog: WorkspaceCatalog) {
  assert(
    catalog.moduleDefinitions.some((m) => m.key === v.module),
    'Invalid module',
  );
  assert(v.title.trim().length >= 3, 'Enter at least 3 characters');
  assert(validDate(v.date), 'Use YYYY-MM-DD for dates');
  if (v.module === 'expense')
    assert(
      Number.isSafeInteger(v.amount) && v.amount > 0 && !!v.vendor.trim(),
      'Enter a positive amount and vendor',
    );
  if (v.module === 'dpr') {
    for (const key of ['skilled', 'unskilled'])
      assert(
        /^\d+$/.test(v.fields[key] || '') && Number(v.fields[key]) <= 100000,
        'Enter valid labour counts',
      );
    assert(!!v.fields.tomorrow?.trim(), 'Enter work planned for tomorrow');
  }
  if (v.module === 'indent') {
    assert(
      Number.isFinite(v.quantity) && v.quantity > 0 && Number.isSafeInteger(v.rate) && v.rate > 0,
      'Enter valid quantity and rate',
    );
    assert(
      !!v.fields.unit?.trim() && validDate(v.fields.required || ''),
      'Enter unit and required date',
    );
    assert(v.fields.required >= v.date, 'Required date cannot precede request date');
  }
  if (v.module === 'documents' || v.module === 'drawings')
    assert(!!v.attachment?.uri, 'Choose a file');
  if (v.module === 'documents')
    assert(catalog.folders.includes(v.category), 'Invalid document folder');
  if (v.module === 'drawings')
    assert(catalog.categories.includes(v.category), 'Invalid drawing category');
  if (v.module === 'drawings') assert(!!v.number.trim(), 'Enter drawing number');
}

/** Pure local transaction boundary. API adapters should preserve these invariants. */
export function execute(
  original: Database,
  actorId: string | undefined,
  command: Command,
  offline = false,
  catalog: WorkspaceCatalog = defaultCatalog,
): Database {
  const db: Database = JSON.parse(JSON.stringify(original));
  const user = db.employees.find((e) => e.id === actorId);
  assert(validAccount(user), 'Account is inactive or unavailable');
  const now = new Date().toISOString();
  let entity = 'entry',
    entityId = '',
    projectId: string | undefined,
    before: unknown,
    after: unknown;
  const admin = () => assert(isAdmin(user));
  const get = (id: string) => {
    const e = db.entries.find((x) => x.id === id);
    assert(e, 'Entry not found');
    entityId = id;
    projectId = e.projectId;
    before = JSON.parse(JSON.stringify(e));
    return e;
  };
  switch (command.type) {
    case 'employee': {
      admin();
      entity = 'employee';
      const v = command.value;
      assert((roles as readonly string[]).includes(v.role), 'Invalid employee role');
      assert(
        v.name.trim().length >= 2 && /^[6-9]\d{9}$/.test(v.mobile),
        'Enter name and valid 10-digit mobile',
      );
      assert(
        !db.employees.some((e) => e.mobile === v.mobile && e.id !== command.id),
        'Mobile number is already registered',
      );
      assert(
        v.projects.every((p) => db.projects.some((x) => x.id === p)),
        'Invalid project assignment',
      );
      const old = db.employees.find((e) => e.id === command.id);
      if (command.id) assert(old && !old.deletedAt, 'Employee not found');
      if (old?.id === user.id) assert(v.active && v.admin, 'Keep your own admin account active');
      before = old;
      entityId = old?.id || nextEmployeeId(db);
      const value: Employee = { ...v, id: entityId, admin: v.role === 'Owner / Admin' };
      if (old) db.employees = db.employees.map((e) => (e.id === old.id ? value : e));
      else {
        db.employees.push(value);
        db.employeeSequence++;
      }
      after = value;
      break;
    }
    case 'project': {
      admin();
      entity = 'project';
      const v = command.value;
      assert(v.name.trim().length >= 2 && !!v.location.trim(), 'Enter project name and location');
      assert(
        validDate(v.start) && validDate(v.end) && v.end >= v.start,
        'Enter valid project dates',
      );
      const old = db.projects.find((p) => p.id === command.id);
      if (command.id) assert(old, 'Project not found');
      entityId = old?.id || uid('PRJ');
      projectId = entityId;
      before = old;
      after = { ...v, id: entityId };
      if (old) db.projects = db.projects.map((p) => (p.id === old.id ? (after as Project) : p));
      else db.projects.push(after as Project);
      db.employees.forEach((e) => {
        e.projects = e.projects.filter((p) => p !== entityId);
        if (command.assigned.includes(e.id)) e.projects.push(entityId);
      });
      break;
    }
    case 'save': {
      const v = command.value;
      validateEntry(v, catalog);
      projectId = v.projectId;
      assert(
        db.projects.some((p) => p.id === v.projectId && p.status !== 'Archived'),
        'Project is archived or unavailable',
      );
      const old = command.id ? get(command.id) : undefined;
      if (old) {
        assert(
          old.module === v.module && old.projectId === v.projectId,
          'Cannot move records between projects',
        );
        requireEntryAccess(user, old, 'edit');
        assert(sameDay(old.createdAt), 'Editing is allowed on the creation day only (India time)');
        assert(
          old.status === 'Waiting' && !old.linkedIndentId,
          'Only unprocessed records can be edited',
        );
      } else
        requireEntryAccess(
          user,
          { ...v, id: '', createdAt: now, createdBy: user.id },
          v.module === 'documents' || v.module === 'drawings' ? 'upload' : 'add',
        );
      entityId = old?.id || uid(v.module.toUpperCase());
      const value: Entry = {
        ...v,
        id: entityId,
        createdAt: old?.createdAt || now,
        createdBy: old?.createdBy || user.id,
        status:
          old?.status ||
          (v.module === 'documents' || v.module === 'drawings' ? 'Approved' : 'Waiting'),
        received: old?.received || 0,
        linkedExpenseId: old?.linkedExpenseId,
        approvedAt: old?.approvedAt,
        approvedBy: old?.approvedBy,
      };
      value.deletedAt = undefined;
      value.deletedBy = undefined;
      value.deletionReason = undefined;
      value.linkedIndentId = old?.linkedIndentId;
      value.rejectionReason = old?.rejectionReason;
      if (!old) {
        value.revision = 0;
        value.revisions = [];
        value.receivedAt = undefined;
        value.actualAmount = undefined;
      }
      if (v.module === 'expense' && v.pettyEmployee) {
        assert(user.admin || v.pettyEmployee === user.id, 'You can only spend your own petty cash');
        assert(
          db.employees.some(
            (e) => e.id === v.pettyEmployee && validAccount(e) && canAccessProject(e, v.projectId),
          ),
          'Invalid petty cash employee',
        );
        const available =
          pettyBalance(db, v.projectId, v.pettyEmployee) +
          (old?.pettyEmployee === v.pettyEmployee ? old.amount : 0);
        assert(available >= v.amount, 'Insufficient petty cash balance');
      }
      if (old) db.entries = db.entries.map((e) => (e.id === old.id ? value : e));
      else db.entries.unshift(value);
      after = value;
      break;
    }
    case 'approve': {
      const e = get(command.id);
      requireEntryAccess(user, e, 'approve');
      assert(e.status === 'Waiting', 'Only waiting entries can be reviewed');
      if (command.reject !== undefined)
        assert(command.reject.trim().length >= 3, 'Enter rejection reason');
      e.status = command.reject ? 'Rejected' : 'Approved';
      e.rejectionReason = command.reject;
      e.approvedBy = user.id;
      e.approvedAt = now;
      after = e;
      break;
    }
    case 'order': {
      admin();
      const e = get(command.id);
      requireEntryAccess(user, e, 'view');
      assert(
        e.module === 'indent' && e.status === 'Approved',
        'Approve the indent before ordering',
      );
      assert(!!command.vendor.trim(), 'Enter vendor');
      e.vendor = command.vendor;
      e.status = 'Ordered';
      after = e;
      break;
    }
    case 'receive': {
      const e = get(command.id);
      requireEntryAccess(user, e, 'receive');
      assert(
        e.module === 'indent' && ['Ordered', 'Partially received'].includes(e.status),
        'Only ordered materials can be received',
      );
      assert(
        Number.isFinite(command.quantity) &&
          command.quantity > 0 &&
          command.quantity <= e.quantity - e.received,
        'Quantity must be positive and cannot exceed outstanding quantity',
      );
      e.received = Math.round((e.received + command.quantity) * 1000000) / 1000000;
      e.receivedAt = now;
      e.status = e.received === e.quantity ? 'Received' : 'Partially received';
      if (command.attachment) e.photos.push(command.attachment);
      after = e;
      break;
    }
    case 'purchase': {
      admin();
      const e = get(command.id);
      requireEntryAccess(user, e, 'view');
      assert(
        e.module === 'indent' && e.status === 'Received',
        'Receive all material before generating expense',
      );
      assert(
        !e.linkedExpenseId && !db.entries.some((x) => x.linkedIndentId === e.id),
        'Linked expense already exists',
      );
      assert(
        Number.isSafeInteger(command.amount) && command.amount > 0,
        'Enter positive actual purchase amount',
      );
      const id = uid('EXP');
      const expense: Entry = {
        ...e,
        id,
        module: 'expense',
        title: `${e.title} (from indent)`,
        amount: command.amount,
        category: 'Material',
        status: 'Waiting',
        createdAt: now,
        createdBy: user.id,
        linkedIndentId: e.id,
        linkedExpenseId: undefined,
        approvedAt: undefined,
        approvedBy: undefined,
        pettyEmployee: undefined,
      };
      db.entries.unshift(expense);
      e.linkedExpenseId = id;
      e.actualAmount = command.amount;
      after = e;
      break;
    }
    case 'revision': {
      const e = get(command.id);
      requireEntryAccess(user, e, 'upload');
      assert(e.module === 'drawings', 'Not a drawing');
      assert(!!command.attachment.uri, 'Choose revision file');
      e.revisions.push({ revision: e.revision, attachment: e.attachment, date: now });
      e.revision++;
      e.attachment = command.attachment;
      e.gfc = command.gfc;
      after = e;
      break;
    }
    case 'delete':
    case 'restore': {
      entity = command.entity;
      const restore = command.type === 'restore';
      const e =
        command.entity === 'employee'
          ? db.employees.find((x) => x.id === command.id)
          : db.entries.find((x) => x.id === command.id);
      assert(e, 'Record not found');
      entityId = e.id;
      before = JSON.parse(JSON.stringify(e));
      if (restore || command.entity === 'employee') admin();
      else requireEntryAccess(user, e as Entry, 'delete');
      assert(
        restore ? !!e.deletedAt : !e.deletedAt,
        restore ? 'Record is already active' : 'Record already deleted',
      );
      if (command.entity === 'employee') assert(e.id !== user.id, 'Cannot delete your own account');
      if (restore && command.entity === 'entry') {
        const entry = e as Entry;
        if (entry.pettyEmployee && entry.status !== 'Rejected')
          assert(
            pettyBalance(db, entry.projectId, entry.pettyEmployee) >= entry.amount,
            'Insufficient petty cash to restore this expense',
          );
      }
      e.deletedAt = restore ? undefined : now;
      e.deletedBy = restore ? undefined : user.id;
      e.deletionReason = restore ? undefined : command.reason;
      if (command.entity === 'entry') projectId = (e as Entry).projectId;
      after = e;
      break;
    }
    case 'allocate': {
      admin();
      assert(
        db.projects.some((p) => p.id === command.projectId && p.status !== 'Archived'),
        'Invalid project',
      );
      const employee = db.employees.find((e) => e.id === command.employeeId);
      assert(
        validAccount(employee) && canAccessProject(employee, command.projectId),
        'Choose assigned active employee',
      );
      assert(Number.isSafeInteger(command.amount) && command.amount > 0, 'Amount must be positive');
      const a: Allocation = {
        id: uid('CASH'),
        projectId: command.projectId,
        employeeId: command.employeeId,
        amount: command.amount,
        date: now,
        by: user.id,
      };
      db.allocations.push(a);
      entity = 'petty cash';
      entityId = a.id;
      projectId = a.projectId;
      after = a;
      break;
    }
    case 'sync': {
      assert(!offline, 'Reconnect before retrying');
      const ids = new Set(command.operationIds);
      const completed = db.queue.filter((o) => ids.has(o.id));
      db.processed = [...new Set([...db.processed, ...completed.map((o) => o.id)])];
      db.queue = db.queue.filter((o) => !ids.has(o.id));
      return db;
    }
  }
  db.audit.unshift({
    id: uid('AUD'),
    actorId: user.id,
    actorName: user.name,
    action: command.type,
    entity,
    entityId,
    projectId,
    timestamp: now,
    description: `${user.name} · ${command.type} · ${entityId}`,
    before,
    after,
  });
  if (offline) db.queue.push({ id: uid('OP'), entityId, action: command.type, timestamp: now });
  return db;
}
