import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, emptyEntry } from '../src/data/seed';
import { Command, execute, requireEntryAccess, validDate } from '../src/domain/engine';
import { registeredEmployee, verifyDemoOtp } from '../src/domain/auth';
import { canAccessProject, rolePreset } from '../src/domain/permissions';
import { createAppStore } from '../src/stores/createStore';
test('client scenario: admin creates Ramesh, restricted engineer submits three records, offline acknowledgement, admin approval', () => {
  const state = { db: seed() };
  const act = (actor: string, command: Command, offline = false): void => {
    state.db = execute(state.db, actor, command, offline);
  };
  const admin = verifyDemoOtp(state.db, '9810000001', '123456', '9810000001');
  act(admin.id, {
    type: 'employee',
    value: {
      name: 'Ramesh Kumar',
      mobile: '9876543210',
      role: 'Site Engineer',
      admin: false,
      active: true,
      projects: ['PRJ-1', 'PRJ-4'],
      ...rolePreset('Site Engineer'),
      folders: ['Work orders', 'Approvals', 'Test reports'],
      categories: ['Architectural', 'Structural', 'Plumbing'],
    },
  });
  const employee = verifyDemoOtp(state.db, '9876543210', '123456', '9876543210');
  assert.equal(employee.id, 'EMP-005');
  assert.equal(state.db.projects.filter((p) => canAccessProject(employee, p.id)).length, 2);
  assert.throws(
    () =>
      requireEntryAccess(
        employee,
        state.db.entries.find((e) => e.category === 'Electrical')!,
        'view',
      ),
    /Access denied/,
  );
  assert.throws(
    () =>
      requireEntryAccess(
        employee,
        state.db.entries.find((e) => e.category === 'Agreements')!,
        'view',
      ),
    /Access denied/,
  );
  act(employee.id, {
    type: 'save',
    value: {
      ...emptyEntry('expense', 'PRJ-1'),
      title: 'Ramesh site transport',
      amount: 150000,
      vendor: 'Local transport',
    },
  });
  const expenseId = state.db.entries[0].id;
  act(employee.id, {
    type: 'save',
    value: {
      ...emptyEntry('dpr', 'PRJ-1'),
      title: 'East wing brickwork completed',
      fields: { tomorrow: 'Begin plastering', skilled: '4', unskilled: '10', weather: 'Clear' },
    },
  });
  act(employee.id, {
    type: 'save',
    value: {
      ...emptyEntry('indent', 'PRJ-1'),
      title: 'Cement for plastering',
      quantity: 50,
      rate: 38000,
      fields: { unit: 'bags', required: emptyEntry('indent', 'PRJ-1').date },
    },
  });
  act(
    employee.id,
    {
      type: 'save',
      value: {
        ...emptyEntry('expense', 'PRJ-1'),
        title: 'Offline fuel purchase',
        amount: 250000,
        vendor: 'Shiv Fuel',
      },
    },
    true,
  );
  assert.equal(state.db.queue.length, 1);
  const before = state.db.entries.length;
  act(employee.id, { type: 'sync', operationIds: state.db.queue.map((o) => o.id) });
  assert.equal(state.db.queue.length, 0);
  assert.equal(state.db.entries.length, before);
  act(admin.id, { type: 'approve', id: expenseId });
  assert.equal(state.db.entries.find((e) => e.id === expenseId)?.status, 'Approved');
  assert.equal(state.db.audit[0].actorId, admin.id);
  assert.equal(
    JSON.parse(JSON.stringify(state.db)).entries.find((e: { id: string }) => e.id === expenseId)
      .status,
    'Approved',
  );
});
test('demo authentication rejects incorrect OTP, no challenge, unknown and inactive employees', () => {
  const db = seed();
  assert.throws(() => verifyDemoOtp(db, '9810000001', '000000', '9810000001'));
  assert.throws(() => verifyDemoOtp(db, '9810000001', '123456'));
  assert.throws(() => registeredEmployee(db, '9999999999'));
  db.employees[1].active = false;
  assert.throws(() => registeredEmployee(db, '9810000002'));
});
test('real Zustand persist adapter restores session, records, language and queue without reseeding', async () => {
  const memory = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => memory.get(key) || null,
    setItem: async (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: async (key: string) => {
      memory.delete(key);
    },
  };
  const first = createAppStore(storage);
  await first.persist.rehydrate();
  const db = execute(
    first.getState().db,
    'EMP-002',
    {
      type: 'save',
      value: {
        ...emptyEntry('expense', 'PRJ-1'),
        title: 'Persistence acceptance record',
        amount: 10000,
        vendor: 'Demo vendor',
      },
    },
    true,
  );
  first.getState().set({ db, session: 'EMP-002', language: 'hi', demoOffline: true });
  const second = createAppStore(storage);
  await second.persist.rehydrate();
  assert.equal(second.getState().session, 'EMP-002');
  assert.equal(second.getState().language, 'hi');
  assert.equal(second.getState().demoOffline, true);
  assert.equal(second.getState().db.entries[0].title, 'Persistence acceptance record');
  assert.equal(second.getState().db.queue.length, 1);
});
test('impossible dates are rejected', () => {
  assert.equal(validDate('2026-02-31'), false);
  assert.equal(validDate('2026-12-19'), true);
});
