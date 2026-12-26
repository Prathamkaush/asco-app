import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { adminCache } from '../services/resource-cache';
import { useStore } from '../stores/store';
export function useAdminData<T>(load: () => Promise<T>, pollMs: number, resource: string) {
  const session = useStore((s) => s.session);
  const key = `${session || 'guest'}:${resource}`;
  const [state, setState] = useState<{ key: string; data?: T; error: string; refreshing: boolean }>(
    () => ({ key, data: adminCache.peek<T>(key), error: '', refreshing: false }),
  );
  const refresh = useRef<(() => void) | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      let active = true,
        request = 0;
      const fetchData = (force = false) => {
        const current = ++request;
        setState((s) => ({
          key,
          data: s.key === key ? s.data : adminCache.peek<T>(key),
          error: '',
          refreshing: true,
        }));
        void adminCache
          .read(key, load, force)
          .then((data) => {
            if (active && current === request)
              setState({ key, data, error: '', refreshing: false });
          })
          .catch((e: unknown) => {
            if (active && current === request)
              setState((s) => ({
                ...s,
                error: e instanceof Error ? e.message : 'Could not load accounts',
                refreshing: false,
              }));
          });
      };
      fetchData();
      refresh.current = () => fetchData(true);
      const timer = pollMs ? setInterval(() => fetchData(true), pollMs) : undefined;
      return () => {
        active = false;
        refresh.current = undefined;
        if (timer) clearInterval(timer);
      };
    }, [key, load, pollMs]),
  );
  const data = state.key === key ? state.data : adminCache.peek<T>(key);
  return {
    data,
    error: state.key === key ? state.error : '',
    loading: data === undefined && (state.key !== key || !state.error || state.refreshing),
    refreshing: state.refreshing,
    reload: () => refresh.current?.(),
  };
}
