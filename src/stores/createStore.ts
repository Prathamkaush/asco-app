import { create, StoreApi, UseBoundStore } from 'zustand';
import { createJSONStorage, persist, StateStorage } from 'zustand/middleware';
import { WorkspaceCatalog, defaultCatalog } from '../domain/catalog';
import { Database } from '../domain/models';
import { seed } from '../data/seed';
export type State = {
  db: Database;
  catalog: WorkspaceCatalog;
  workspaceReady: boolean;
  workspaceLoading: boolean;
  session?: string;
  authStatus: 'checking' | 'authenticated' | 'locked' | 'guest';
  authMessage?: string;
  verifiedAt: number;
  verificationPending: boolean;
  language: 'en' | 'hi';
  demoOffline: boolean;
  connected: boolean;
  hydrated: boolean;
  storageError?: string;
  syncStatus: 'idle' | 'syncing' | 'done' | 'error';
  set: (patch: Partial<State>) => void;
};
type AppStore = UseBoundStore<StoreApi<State>> & {
  persist: { rehydrate: () => Promise<void> | void; hasHydrated: () => boolean };
};
export function createAppStore(storage: StateStorage): AppStore {
  const useAppStore: AppStore = create<State>()(
    persist(
      (set) => ({
        db: seed(),
        catalog: defaultCatalog,
        workspaceReady: false,
        workspaceLoading: false,
        authStatus: 'checking',
        verifiedAt: 0,
        verificationPending: false,
        language: 'en',
        demoOffline: false,
        connected: true,
        hydrated: false,
        syncStatus: 'idle',
        set: (patch) => set(patch),
      }),
      {
        name: 'asco-sites-v1',
        version: 1,
        storage: createJSONStorage(() => ({
          getItem: (key) => storage.getItem(key),
          setItem: async (key, value) => {
            try {
              await storage.setItem(key, value);
            } catch {
              if (!useAppStore.getState().storageError) {
                useAppStore.setState({
                  storageError:
                    'Local storage is full or unavailable. Changes may not survive restart.',
                });
              }
            }
          },
          removeItem: (key) => storage.removeItem(key),
        })),
        partialize: (s) => ({
          db: s.db,
          session: s.session,
          language: s.language,
          demoOffline: s.demoOffline,
        }),
        onRehydrateStorage: () => (s, error) => {
          if (s) s.set({ hydrated: true });
          else
            queueMicrotask(() =>
              useAppStore.setState({
                hydrated: true,
                storageError: String(error || 'Storage unavailable'),
              }),
            );
        },
      },
    ),
  );
  return useAppStore;
}
