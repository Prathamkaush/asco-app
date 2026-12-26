import { ReactNode } from 'react';
import { useStore } from '../stores/store';
import { isAdmin } from '../domain/permissions';
import { Button, Empty, Screen } from '../components/ui';
import { router } from 'expo-router';
export function useUser() {
  const s = useStore();
  return s.db.employees.find((e) => e.id === s.session);
}
export function AdminOnly({ children }: { children: ReactNode }) {
  const user = useUser();
  return isAdmin(user) ? (
    children
  ) : (
    <Screen title="Access denied">
      <Empty text="Access denied" />
      <Button label="Home" onPress={() => router.replace('/')} />
    </Screen>
  );
}
