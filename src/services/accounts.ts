import { WorkspaceCatalog, defaultCatalog } from '../domain/catalog';
import { adminCache } from './resource-cache';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Database, Employee } from '../domain/models';
import { useStore } from '../stores/store';
import { canUseAccountSession } from '../domain/session';
import { AccountError, AccountResponse, accountRequest, saveToken } from './account-api';
let generation = 0;
let verification: Promise<void> | undefined;
function applyAccount(result: AccountResponse, database: Database, catalog: WorkspaceCatalog) {
  const s = useStore.getState();
  const employees = [...database.employees.filter((e) => e.id !== result.user.id), result.user];
  s.set({
    db: { ...database, employees },
    catalog,
    workspaceReady: true,
    workspaceLoading: false,
    session: result.user.id,
    authStatus: 'authenticated',
    authMessage: undefined,
    verifiedAt: Date.now(),
    demoOffline: false,
  });
}
export async function refreshAccount(options: { blockInteraction?: boolean } = {}) {
  if (options.blockInteraction && useStore.getState().session)
    useStore.getState().set({ verificationPending: true });
  if (verification) return verification;
  const version = generation;
  verification = (async () => {
    if ((await AsyncStorage.getItem('asco.auth.signedout')) === 'yes') {
      if (version === generation)
        useStore.getState().set({ authStatus: 'guest', session: undefined });
      return;
    }
    try {
      const result = await accountRequest<AccountResponse>('/auth/me');
      if (version !== generation) return;
      const current = useStore.getState();
      // Archive legacy data before displaying the first server-authorized workspace.
      if (!(await AsyncStorage.getItem('asco.workspace.migrated.v1'))) {
        await AsyncStorage.setItem('asco.workspace.legacy.v1', JSON.stringify(current.db));
        await AsyncStorage.setItem('asco.workspace.migrated.v1', 'yes');
      }
      if (version !== generation) return;
      const oldUser = current.db.employees.find((u) => u.id === current.session);
      if (current.session !== result.user.id || oldUser?.admin !== result.user.admin)
        adminCache.clear();
      if (!current.workspaceReady || current.session !== result.user.id) {
        current.set({
          db: {
            employees: [result.user],
            projects: result.projects,
            entries: [],
            audit: [],
            allocations: [],
            queue: [],
            processed: [],
            employeeSequence: 0,
          },
          catalog: defaultCatalog,
          session: result.user.id,
          authStatus: 'authenticated',
          verifiedAt: Date.now(),
          workspaceReady: false,
          workspaceLoading: true,
        });
      }
      const workspace = await accountRequest<{ database: Database; catalog?: WorkspaceCatalog }>(
        '/workspace',
      );
      if (version === generation)
        applyAccount(result, workspace.database, workspace.catalog || defaultCatalog);
    } catch (error) {
      if (version !== generation) return;
      const s = useStore.getState();
      if (error instanceof AccountError && (error.status === 401 || error.status === 403)) {
        adminCache.clear();
        await saveToken();
        s.set({
          session: undefined,
          authStatus: 'guest',
          authMessage: s.session ? error.message : undefined,
          verifiedAt: 0,
        });
      } else {
        s.set({
          authStatus: s.session ? 'locked' : 'guest',
          authMessage: error instanceof Error ? error.message : 'Cannot verify account',
          verifiedAt: 0,
        });
      }
    }
  })().finally(() => {
    if (version === generation) {
      verification = undefined;
      useStore.getState().set({ verificationPending: false, workspaceLoading: false });
    }
  });
  return verification;
}
export async function loginAccount(mobile: string, password: string) {
  adminCache.clear();
  generation++;
  verification = undefined;
  useStore.getState().set({ verificationPending: false });
  const result = await accountRequest<{ user: Employee; token?: string }>('/auth/login', 'POST', {
    mobile,
    password,
    client: Platform.OS === 'web' ? 'app-web' : 'native',
  });
  await saveToken(result.token);
  await AsyncStorage.removeItem('asco.auth.signedout');
  useStore.getState().set({
    session: result.user.id,
    db: {
      ...useStore.getState().db,
      employees: [
        ...useStore.getState().db.employees.filter((e) => e.id !== result.user.id),
        result.user,
      ],
    },
    authStatus: 'checking',
    workspaceReady: false,
  });
  verification = undefined;
  await refreshAccount();
}
export async function logoutAccount() {
  adminCache.clear();
  generation++;
  verification = undefined;
  await AsyncStorage.setItem('asco.auth.signedout', 'yes');
  useStore.getState().set({
    session: undefined,
    authStatus: 'guest',
    verifiedAt: 0,
    authMessage: undefined,
    verificationPending: false,
  });
  try {
    await accountRequest('/auth/logout', 'POST');
  } catch {
    /* The local sign-out flag also prevents cookie sign-in when offline. */
  } finally {
    await saveToken();
  }
}
export function assertCurrentAccount() {
  const s = useStore.getState();
  if (!canUseAccountSession(s))
    throw new Error('Reconnect to verify your account before continuing.');
}
