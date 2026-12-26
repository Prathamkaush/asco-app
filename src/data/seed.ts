import { Database, Entry, Module, Role, categories, folders } from '../domain/models';
import { kolkataDay, rolePreset } from '../domain/permissions';
export function emptyEntry(
  module: Module,
  projectId: string,
): Omit<Entry, 'id' | 'createdAt' | 'createdBy'> {
  return {
    module,
    projectId,
    title: '',
    description: '',
    date: kolkataDay(),
    status: 'Waiting',
    amount: 0,
    category:
      module === 'documents' ? folders[0] : module === 'drawings' ? categories[0] : 'Material',
    vendor: '',
    payment: 'UPI',
    photos: [],
    fields: {},
    quantity: 0,
    received: 0,
    rate: 0,
    number: '',
    revision: 0,
    revisions: [],
    gfc: false,
  };
}
export function seed(): Database {
  const now = new Date().toISOString();
  const projects: Database['projects'] = [
    'Haridwar',
    'Chattarpur',
    'Burari',
    'Aligaon',
    'Kashipur',
  ].map((name, i) => ({
    id: `PRJ-${i + 1}`,
    name,
    location: ['Haridwar, Uttarakhand', 'Delhi', 'Delhi', 'Okhla, Delhi', 'Uttarakhand'][i],
    description: [
      'Residential development • RCC structure and finishing',
      'Commercial complex • Civil works',
      'Residential apartments • Foundation and structure',
      'Industrial facility • Construction and services',
      'Housing development • Site execution',
    ][i],
    status: 'Active',
    start: `${new Date().getFullYear()}-01-15`,
    end: `${new Date().getFullYear() + 1}-06-30`,
  }));
  const employees: Database['employees'] = (
    ['Owner / Admin', 'Site Engineer', 'Accountant', 'Supervisor'] as Role[]
  ).map((role, i) => ({
    id: `EMP-00${i + 1}`,
    name: ['Admin', 'Amit Sharma', 'Priya Verma', 'Sunil Singh'][i],
    mobile: `981000000${i + 1}`,
    role,
    admin: i === 0,
    active: true,
    projects:
      i === 0 || i === 2
        ? projects.map((p) => p.id)
        : i === 1
          ? ['PRJ-1', 'PRJ-5']
          : ['PRJ-2', 'PRJ-3'],
    ...rolePreset(role),
  }));
  const entries: Entry[] = [];
  const add = (m: Module, id: string, values: Partial<Entry>) =>
    entries.push({
      ...emptyEntry(m, 'PRJ-1'),
      id,
      createdAt: now,
      createdBy: 'EMP-002',
      ...values,
    });
  [
    'TMT steel 12 mm – 1.5 MT',
    'Labour for slab casting',
    'Labour for cement unloading',
    'Diesel for mixer',
    'Sand – 2 tractor trolleys',
  ].forEach((title, i) =>
    add('expense', `EXP-00${i + 1}`, {
      title,
      amount: [92000, 6500, 4500, 3200, 16000][i] * 100,
      status: i ? 'Approved' : 'Waiting',
      category: ['Material', 'Labour', 'Labour', 'Fuel', 'Material'][i],
      vendor: [
        'Steel supplier',
        'Local labour',
        'Local labour',
        'Shiv Fuel',
        'Ganga Building Material',
      ][i],
      payment: i === 2 ? 'Cash' : 'UPI',
      pettyEmployee: i === 2 ? 'EMP-002' : undefined,
      linkedIndentId: i === 0 ? 'IND-002' : undefined,
      approvedBy: i ? 'EMP-001' : undefined,
      approvedAt: i ? now : undefined,
    }),
  );
  [
    'Slab shuttering complete, steel binding 60% on first floor',
    'First-floor slab shuttering 70%; column casting C4–C7',
    'Brickwork ground floor east wall, 450 sq ft',
  ].forEach((title, i) => {
    const date = new Date();
    date.setDate(date.getDate() - i);
    add('dpr', `DPR-00${i + 1}`, {
      title,
      date: kolkataDay(date),
      status: i === 1 ? 'Waiting' : 'Approved',
      fields: {
        weather: 'Clear',
        tomorrow: 'Continue steel binding and prepare for inspection',
        skilled: String(7 - i),
        unskilled: '10',
        equipment: 'Concrete mixer, vibrator',
        consumed: 'Cement 40 bags, steel 250 kg',
        issues: i === 0 ? 'Rain for 2 hours' : i === 1 ? 'Cement delivery late by 3 hours' : 'None',
        remarks: 'Safety briefing completed before work.',
      },
    });
  });
  [
    'Cement OPC 53',
    'TMT steel 12 mm',
    'Coarse sand',
    'Red clay bricks',
    'Plumbing supplies',
  ].forEach((title, i) =>
    add('indent', `IND-00${i + 1}`, {
      title,
      status: ['Waiting', 'Received', 'Approved', 'Ordered', 'Partially received'][
        i
      ] as Entry['status'],
      quantity: [200, 1.5, 400, 5000, 100][i],
      received: [0, 1.5, 0, 0, 40][i],
      rate: [38000, 6100000, 4000, 800, 25000][i],
      fields: {
        unit: ['bags', 'MT', 'cft', 'nos', 'nos'][i],
        required: kolkataDay(),
        priority: i === 0 ? 'High' : 'Normal',
        specification: [
          'OPC 53 grade, IS 12269',
          'Fe500D, 12 mm diameter',
          'Washed coarse river sand',
          'First class, standard size',
          'CPVC pipes and fittings',
        ][i],
      },
      vendor: [
        'UltraTech dealer',
        'Steel supplier',
        'Ganga Building Material',
        'Shiv Bricks',
        'Plumbing supplier',
      ][i],
      linkedExpenseId: i === 1 ? 'EXP-001' : undefined,
    }),
  );
  folders.forEach((category, i) =>
    add('documents', `DOC-00${i + 1}`, {
      title: [
        'Civil works order',
        'Civil contractor agreement',
        'Steel supply invoice',
        'Slab casting approval',
        'Concrete cube test report',
      ][i],
      category,
      description: 'ASCO Haridwar project • sample document for client demonstration',
      status: 'Approved',
      fields: { sample: 'true' },
    }),
  );
  categories.forEach((category, i) =>
    add('drawings', `DWG-00${i + 1}`, {
      title: [
        'Ground floor plan',
        'First-floor slab',
        'Electrical layout',
        'Plumbing and drainage',
      ][i],
      number: ['A-101', 'S-201', 'E-301', 'P-401'][i],
      category,
      revision: [2, 1, 1, 0][i],
      revisions: Array.from({ length: [2, 1, 1, 0][i] }, (_, revision) => ({
        revision,
        date: now,
      })),
      gfc: i < 2,
      status: 'Approved',
      fields: { sample: 'true' },
    }),
  );
  return {
    projects,
    employees,
    entries,
    audit: [
      {
        id: 'AUD-SEED',
        actorId: 'EMP-001',
        actorName: 'Admin',
        action: 'Initialized',
        entity: 'Demo',
        entityId: 'seed',
        timestamp: now,
        description: 'Local demonstration workspace initialized.',
      },
    ],
    allocations: [
      {
        id: 'CASH-001',
        employeeId: 'EMP-002',
        projectId: 'PRJ-1',
        amount: 2000000,
        date: now,
        by: 'EMP-001',
      },
    ],
    employeeSequence: 4,
    queue: [],
    processed: [],
  };
}
