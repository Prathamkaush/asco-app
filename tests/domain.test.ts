import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, emptyEntry } from '../src/data/seed';
import { execute, nextEmployeeId, paise, pettyBalance, totals } from '../src/domain/engine';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canAccessModule,
  canAccessProject,
  canPerformAction,
  kolkataDay,
  rolePreset,
  sameDay,
} from '../src/domain/permissions';
import { Database, Employee, EntryInput } from '../src/domain/models';
const admin = 'EMP-001';
const engineer = 'EMP-002';
const expense = (overrides: Partial<EntryInput> = {}): EntryInput => ({
  ...emptyEntry('expense', 'PRJ-1'),
  title: 'Cement unloading',
  amount: 125050,
  vendor: 'Local labour',
  ...overrides,
});
function ramesh(db: Database): Database {
  const value: Omit<Employee, 'id'> = {
    name: 'Ramesh Kumar',
    mobile: '9876543210',
    role: 'Site Engineer',
    admin: false,
    active: true,
    projects: ['PRJ-1', 'PRJ-4'],
    ...rolePreset('Site Engineer'),
  };
  value.folders = ['Work orders', 'Approvals', 'Test reports'];
  value.categories = ['Architectural', 'Structural', 'Plumbing'];
  return execute(db, admin, { type: 'employee', value });
}
test('seed values match client scenario', () => {
  const db = seed();
  assert.equal(db.projects.length, 5);
  assert.deepEqual(totals(db.entries), { total: 12220000, approved: 3020000, waiting: 9200000 });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1550000);
});
test('employee IDs are sequential, immutable and never reused after deletion', () => {
  let db = ramesh(seed());
  assert.equal(db.employees.at(-1)?.id, 'EMP-005');
  db = execute(db, admin, { type: 'delete', entity: 'employee', id: 'EMP-005' });
  assert.equal(nextEmployeeId(db), 'EMP-006');
  db = execute(db, admin, { type: 'restore', entity: 'employee', id: 'EMP-005' });
  assert.equal(db.employees.at(-1)?.id, 'EMP-005');
});
test('duplicate mobile is rejected even for deleted employee', () => {
  let db = ramesh(seed());
  db = execute(db, admin, { type: 'delete', entity: 'employee', id: 'EMP-005' });
  assert.throws(() => ramesh(db), /already registered/);
});
test('role labels do not determine individual module permission', () => {
  const db = seed();
  const u = db.employees[1];
  u.permissions.expense = ['view'];
  assert.equal(canPerformAction(u, 'PRJ-1', 'expense', 'add'), false);
  u.role = 'Owner / Admin';
  assert.equal(canPerformAction(u, 'PRJ-1', 'expense', 'approve'), false);
});
test('account state and project assignment gate access', () => {
  const u = seed().employees[1];
  assert.equal(canAccessProject(u, 'PRJ-2'), false);
  assert.equal(canAccessProject(u, 'PRJ-1'), true);
  u.active = false;
  assert.equal(canAccessModule(u, 'PRJ-1', 'dpr'), false);
  u.active = true;
  u.deletedAt = new Date().toISOString();
  assert.equal(canAccessProject(u, 'PRJ-1'), false);
});
test('folder and drawing restrictions in Ramesh scenario', () => {
  const u = ramesh(seed()).employees.at(-1)!;
  assert.equal(canAccessDocumentFolder(u, 'PRJ-1', 'Agreements'), false);
  assert.equal(canAccessDocumentFolder(u, 'PRJ-1', 'Work orders'), true);
  assert.equal(canAccessDrawingCategory(u, 'PRJ-1', 'Electrical'), false);
  assert.equal(canAccessDrawingCategory(u, 'PRJ-1', 'Structural'), true);
  assert.equal(canAccessProject(u, 'PRJ-4'), true);
  assert.equal(canAccessProject(u, 'PRJ-5'), false);
});
test('local transactions enforce admin and project permissions', () => {
  const db = seed();
  assert.throws(
    () => execute(db, engineer, { type: 'save', value: expense({ projectId: 'PRJ-2' }) }),
    /Access denied/,
  );
  assert.throws(() => execute(db, engineer, { type: 'approve', id: 'EXP-001' }), /Access denied/);
  assert.throws(
    () => execute(db, engineer, { type: 'delete', entity: 'entry', id: 'EXP-001' }),
    /Access denied/,
  );
  assert.throws(
    () => execute(db, engineer, { type: 'employee', value: db.employees[0] }),
    /Access denied/,
  );
});
test('expense addition calculates totals in paise', () => {
  const db = execute(seed(), engineer, { type: 'save', value: expense() });
  assert.equal(totals(db.entries).total, 12345050);
  assert.equal(db.entries[0].status, 'Waiting');
  assert.equal(paise('1250.50'), 125050);
  assert.throws(() => paise('12.222'));
  assert.throws(() => paise('-1'));
  assert.throws(() => paise('Infinity'));
});
test('approval transition is single and records reviewer', () => {
  let db = execute(seed(), admin, { type: 'approve', id: 'EXP-001' });
  assert.equal(totals(db.entries).approved, 12220000);
  assert.equal(totals(db.entries).waiting, 0);
  assert.equal(db.entries.find((e) => e.id === 'EXP-001')?.approvedBy, admin);
  assert.throws(() => execute(db, admin, { type: 'approve', id: 'EXP-001' }), /Only waiting/);
  db = execute(seed(), admin, { type: 'approve', id: 'EXP-001', reject: 'Rate mismatch' });
  assert.equal(db.entries[0].status, 'Rejected');
});
test('rejection requires a reason', () => {
  assert.throws(
    () => execute(seed(), admin, { type: 'approve', id: 'EXP-001', reject: '' }),
    /reason/,
  );
});
test('petty cash deducts only explicitly funded expenses', () => {
  let db = execute(seed(), engineer, { type: 'save', value: expense({ payment: 'Cash' }) });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1550000);
  db = execute(db, engineer, { type: 'save', value: expense({ pettyEmployee: engineer }) });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1424950);
  const id = db.entries[0].id;
  db = execute(db, admin, { type: 'approve', id });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1424950);
  assert.throws(
    () =>
      execute(db, engineer, {
        type: 'save',
        value: expense({ amount: 2000000, pettyEmployee: engineer }),
      }),
    /Insufficient/,
  );
});
test('petty cash rejection, deletion, restoration and allocations stay consistent', () => {
  let db = execute(seed(), engineer, { type: 'save', value: expense({ pettyEmployee: engineer }) });
  const id = db.entries[0].id;
  db = execute(db, admin, { type: 'approve', id, reject: 'Wrong bill' });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1550000);
  db = execute(db, admin, { type: 'delete', entity: 'entry', id: 'EXP-003' });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 2000000);
  db = execute(db, admin, { type: 'restore', entity: 'entry', id: 'EXP-003' });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1550000);
  db = execute(db, admin, {
    type: 'allocate',
    projectId: 'PRJ-1',
    employeeId: engineer,
    amount: 100000,
  });
  assert.equal(pettyBalance(db, 'PRJ-1', engineer), 1650000);
});
test('India date boundary is used for same-day editing', () => {
  assert.equal(kolkataDay('2026-12-18T19:00:00Z'), '2026-12-19');
  assert.equal(sameDay('2026-12-18T19:00:00Z', new Date('2026-12-19T12:00:00Z')), true);
  assert.equal(sameDay('2026-12-18T18:00:00Z', new Date('2026-12-19T12:00:00Z')), false);
});
test('old records cannot be edited', () => {
  const db = seed();
  db.employees[1].permissions.expense.push('edit');
  db.entries[0].createdAt = '2000-01-01T00:00:00Z';
  assert.throws(
    () => execute(db, engineer, { type: 'save', id: 'EXP-001', value: expense() }),
    /creation day/,
  );
});
test('partial receipts cannot exceed request or occur before ordering', () => {
  let db = seed();
  assert.throws(
    () => execute(db, engineer, { type: 'receive', id: 'IND-001', quantity: 1 }),
    /ordered/,
  );
  db = execute(db, admin, { type: 'approve', id: 'IND-001' });
  assert.throws(
    () => execute(db, engineer, { type: 'order', id: 'IND-001', vendor: 'Cement supplier' }),
    /Access denied/,
  );
  db = execute(db, admin, { type: 'order', id: 'IND-001', vendor: 'Cement supplier' });
  db = execute(db, engineer, { type: 'receive', id: 'IND-001', quantity: 80 });
  assert.equal(db.entries.find((e) => e.id === 'IND-001')?.status, 'Partially received');
  assert.throws(
    () => execute(db, engineer, { type: 'receive', id: 'IND-001', quantity: 121 }),
    /outstanding/,
  );
  db = execute(db, engineer, { type: 'receive', id: 'IND-001', quantity: 120 });
  assert.equal(db.entries.find((e) => e.id === 'IND-001')?.status, 'Received');
});
test('procurement generates exactly one linked waiting expense', () => {
  let db = execute(seed(), admin, { type: 'receive', id: 'IND-004', quantity: 5000 });
  db = execute(db, admin, { type: 'purchase', id: 'IND-004', amount: 4200000 });
  const id = db.entries.find((e) => e.id === 'IND-004')!.linkedExpenseId;
  assert.equal(db.entries.find((e) => e.id === id)?.status, 'Waiting');
  assert.equal(db.entries.find((e) => e.id === id)?.linkedIndentId, 'IND-004');
  assert.throws(
    () => execute(db, admin, { type: 'purchase', id: 'IND-004', amount: 4200000 }),
    /already exists/,
  );
});
test('soft deletion excludes totals and restoration retains ID', () => {
  let db = execute(seed(), admin, {
    type: 'delete',
    entity: 'entry',
    id: 'EXP-001',
    reason: 'Duplicate',
  });
  assert.equal(totals(db.entries).total, 3020000);
  db = execute(db, admin, { type: 'restore', entity: 'entry', id: 'EXP-001' });
  assert.equal(totals(db.entries).total, 12220000);
  assert.equal(db.entries.find((e) => e.id === 'EXP-001')?.deletedAt, undefined);
});
test('sync acknowledgement deduplicates and never creates business records', () => {
  let db = execute(seed(), engineer, { type: 'save', value: expense() }, true);
  const ids = db.queue.map((o) => o.id);
  const count = db.entries.length;
  db = execute(db, engineer, { type: 'sync', operationIds: [...ids, ...ids] });
  db = execute(db, engineer, { type: 'sync', operationIds: ids });
  assert.equal(db.queue.length, 0);
  assert.equal(db.processed.length, 1);
  assert.equal(db.entries.length, count);
});
test('persistent JSON roundtrip preserves all local records and queue', () => {
  const original = execute(ramesh(seed()), 'EMP-005', { type: 'save', value: expense() }, true);
  const restored: Database = JSON.parse(JSON.stringify(original));
  assert.deepEqual(restored, JSON.parse(JSON.stringify(original)));
  assert.equal(restored.employees.at(-1)?.mobile, '9876543210');
  assert.equal(restored.queue.length, 1);
  assert.equal(restored.entries[0].amount, 125050);
});
test('permission changes apply to existing employee ID immediately', () => {
  let db = ramesh(seed());
  const u = db.employees.at(-1)!;
  db = execute(db, admin, {
    type: 'employee',
    id: u.id,
    value: { ...u, permissions: { ...u.permissions, expense: [] } },
  });
  assert.throws(() => execute(db, u.id, { type: 'save', value: expense() }), /Access denied/);
});
test('drawing revisions preserve prior file references', () => {
  let db = seed();
  db = execute(db, admin, {
    type: 'revision',
    id: 'DWG-001',
    attachment: { uri: 'file:///local/r3.pdf', name: 'r3.pdf', type: 'application/pdf', size: 12 },
    gfc: true,
  });
  const drawing = db.entries.find((e) => e.id === 'DWG-001')!;
  assert.equal(drawing.revision, 3);
  assert.equal(drawing.revisions.at(-1)?.revision, 2);
  assert.equal(drawing.attachment?.name, 'r3.pdf');
});
test('DPR validates counts and writes a waiting report', () => {
  const value = {
    ...emptyEntry('dpr', 'PRJ-1'),
    title: 'Slab steel binding complete',
    fields: { tomorrow: 'Cast slab', skilled: '7', unskilled: '12' },
  };
  const db = execute(seed(), engineer, { type: 'save', value });
  assert.equal(db.entries[0].status, 'Waiting');
  assert.throws(
    () =>
      execute(db, engineer, {
        type: 'save',
        value: { ...value, fields: { ...value.fields, skilled: '-1' } },
      }),
    /labour/,
  );
});
test('transactions are immutable and audit snapshots survive later changes', () => {
  const original = seed();
  const db = execute(original, admin, { type: 'approve', id: 'EXP-001' });
  assert.equal(original.entries[0].status, 'Waiting');
  assert.equal((db.audit[0].before as { status: string }).status, 'Waiting');
  assert.equal((db.audit[0].after as { status: string }).status, 'Approved');
});
