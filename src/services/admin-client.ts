import {
  AccountAudit,
  AccountInput,
  AccountMetadata,
  ManagedUser,
  RolePresetInput,
} from '../domain/accounts';

type Request = <T>(path: string, method?: string, body?: unknown) => Promise<T>;
// The transport and guard are injected so the server boundary can be tested without a device.
export function createAdminClient(
  request: Request,
  authorize: () => void,
  changed: () => Promise<void>,
) {
  async function read<T>(path: string) {
    authorize();
    return request<T>(path);
  }
  async function write<T>(path: string, method: string, body?: unknown) {
    authorize();
    const result = await request<T>(path, method, body);
    await changed();
    return result;
  }
  const path = (id: string) => `/admin/users/${encodeURIComponent(id)}`;
  return {
    createCatalogItem: (
      kind: 'modules' | 'folders' | 'categories',
      name: string,
      description = '',
    ) => write(`/admin/catalog/${kind}`, 'POST', { name, description }),
    users: async () => (await read<{ users: ManagedUser[] }>('/admin/users')).users,
    metadata: () => read<AccountMetadata>('/admin/metadata'),
    createRole: (name: string, preset: RolePresetInput) =>
      write('/admin/roles', 'POST', { name, ...preset }),
    updateRole: (name: string, preset: RolePresetInput) =>
      write(`/admin/roles/${encodeURIComponent(name)}`, 'PATCH', preset),
    audit: async () => (await read<{ entries: AccountAudit[] }>('/admin/audit')).entries,
    create: async (input: AccountInput, password: string) =>
      (await write<{ user: ManagedUser }>('/admin/users', 'POST', { ...input, password })).user,
    update: async (id: string, input: AccountInput) =>
      (await write<{ user: ManagedUser }>(path(id), 'PATCH', input)).user,
    remove: (id: string) => write<void>(path(id), 'DELETE'),
    restore: async (id: string) =>
      (await write<{ user: ManagedUser }>(`${path(id)}/restore`, 'POST')).user,
    resetPassword: (id: string, password: string) =>
      write<void>(`${path(id)}/password`, 'POST', { password }),
  };
}
