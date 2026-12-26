import { useStore } from '../stores/store';
import { SiteService } from './contracts';
import { assertCurrentAccount, loginAccount, logoutAccount, refreshAccount } from './accounts';
import { dispatchWorkspace } from './workspace';

// Existing construction screens retain this service boundary; all writes now go to the API.
export const service: SiteService = {
  getUser: () => {
    const s = useStore.getState();
    return s.authStatus === 'authenticated'
      ? s.db.employees.find((e) => e.id === s.session)
      : undefined;
  },
  getDatabase: () => useStore.getState().db,
  login: loginAccount,
  logout: logoutAccount,
  dispatch: dispatchWorkspace,
  sync: async () => {
    assertCurrentAccount();
    useStore.getState().set({ syncStatus: 'syncing' });
    await refreshAccount();
    if (useStore.getState().authStatus !== 'authenticated')
      throw new Error('Connect to the server before making changes.');
    useStore.getState().set({ syncStatus: 'done' });
    return 0;
  },
};
