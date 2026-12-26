import { adminCache } from './resource-cache';
import { isAdmin } from '../domain/permissions';
import { useStore } from '../stores/store';
import { AccountError, accountRequest } from './account-api';
import { assertCurrentAccount, refreshAccount } from './accounts';
import { createAdminClient } from './admin-client';

export const adminService = createAdminClient(
  async <T>(path: string, method?: string, body?: unknown) => {
    try {
      return await accountRequest<T>(path, method, body);
    } catch (error) {
      if (error instanceof AccountError && (error.status === 401 || error.status === 403))
        await refreshAccount();
      throw error;
    }
  },
  () => {
    assertCurrentAccount();
    const s = useStore.getState();
    if (!isAdmin(s.db.employees.find((user) => user.id === s.session)))
      throw new Error('Administrator access required');
  },
  async () => {
    adminCache.invalidate();
    await refreshAccount();
  },
);
