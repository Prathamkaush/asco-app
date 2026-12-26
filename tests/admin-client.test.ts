import test from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../src/data/seed';
import { accountInput, ManagedUser } from '../src/domain/accounts';
import { createAdminClient } from '../src/services/admin-client';

const user: ManagedUser = {
  ...seed().employees[0],
  status: 'active',
  createdAt: '2026-12-22',
  updatedAt: '2026-12-22',
};
const input = accountInput(user);
test('account management denies every operation before transport when local account access is denied', async () => {
  let requests = 0;
  const service = createAdminClient(
    async <T>() => {
      requests++;
      return undefined as T;
    },
    () => {
      throw new Error('Administrator access required');
    },
    async () => {},
  );
  const operations = [
    () => service.users(),
    () => service.metadata(),
    () => service.createCatalogItem('modules', 'Safety checks'),
    () => service.createCatalogItem('folders', 'Certificates'),
    () => service.createCatalogItem('categories', 'Fire safety'),
    () => service.createRole('Invoice Clerk', input),
    () => service.updateRole('Invoice Clerk', input),
    () => service.audit(),
    () => service.create(input, 'chosen-password'),
    () => service.update(user.id, input),
    () => service.remove(user.id),
    () => service.restore(user.id),
    () => service.resetPassword(user.id, 'changed-password'),
  ];
  for (const operation of operations)
    await assert.rejects(operation, /Administrator access required/);
  assert.equal(requests, 0);
});
test('native management uses server mutations and refreshes account access only after success', async () => {
  const calls: { path: string; method?: string; body?: unknown }[] = [];
  let refreshes = 0;
  let fail = false;
  const service = createAdminClient(
    async <T>(path: string, method?: string, body?: unknown) => {
      calls.push({ path, method, body });
      if (fail) throw new Error('Server denied operation');
      return { user } as T;
    },
    () => {},
    async () => {
      refreshes++;
    },
  );
  await service.create(input, 'chosen-password');
  await service.update(user.id, { ...input, status: 'suspended' });
  await service.remove(user.id);
  await service.restore(user.id);
  await service.resetPassword(user.id, 'changed-password');
  assert.deepEqual(
    calls.map((c) => [c.path, c.method]),
    [
      ['/admin/users', 'POST'],
      [`/admin/users/${user.id}`, 'PATCH'],
      [`/admin/users/${user.id}`, 'DELETE'],
      [`/admin/users/${user.id}/restore`, 'POST'],
      [`/admin/users/${user.id}/password`, 'POST'],
    ],
  );
  assert.deepEqual(calls[0].body, { ...input, password: 'chosen-password' });
  assert.equal('password' in (calls[1].body as object), false);
  assert.deepEqual(calls[4].body, { password: 'changed-password' });
  assert.equal(refreshes, 5);
  fail = true;
  await assert.rejects(() => service.remove(user.id), /Server denied operation/);
  assert.equal(refreshes, 5);
});
test('editing a server profile omits authority and audit fields and does not mutate cached permissions', () => {
  const draft = accountInput(user);
  assert.deepEqual(Object.keys(draft).sort(), [
    'categories',
    'folders',
    'mobile',
    'name',
    'permissions',
    'projects',
    'role',
    'status',
  ]);
  draft.projects.push('not-a-server-site');
  draft.permissions.expense.splice(0);
  assert.notDeepEqual(draft.projects, user.projects);
  assert.notDeepEqual(draft.permissions.expense, user.permissions.expense);
});
