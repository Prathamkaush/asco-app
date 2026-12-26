import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AdminOnly } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { AdminLoadState } from '../../../components/AccountAdmin';
import { Action } from '../../../domain/models';
import { accountInput, ManagedUser } from '../../../domain/accounts';
import { ModuleDefinition } from '../../../domain/catalog';
import {
  Button,
  Checkbox,
  Field,
  Card,
  Screen,
  Txt,
  styles,
  actionLabels,
  useFeedback,
} from '../../../components/ui';
import { Pagination } from '../../../components/Pagination';
import { usePagination } from '../../../hooks/pagination';
import { useT } from '../../../locales/i18n';
export default function Permissions() {
  return (
    <AdminOnly>
      <UserPermissions />
    </AdminOnly>
  );
}
function UserPermissions() {
  const { module } = useLocalSearchParams<{ module: string }>();
  const metadata = useAdminData(adminService.metadata, 0, 'metadata');
  const users = useAdminData(adminService.users, 15000, 'users');
  const [search, setSearch] = useState(''),
    [selected, setSelected] = useState<string>();
  const definition = metadata.data?.moduleDefinitions?.find((m) => m.key === module);
  const user = users.data?.find((u) => u.id === selected);
  const page = usePagination(
    (users.data || []).filter(
      (u) =>
        u.status !== 'deleted' &&
        `${u.name} ${u.id} ${u.mobile}`.toLowerCase().includes(search.toLowerCase()),
    ),
    search,
  );
  return (
    <Screen title="Module permissions" subtitle={definition?.name} scrollRef={page.scrollRef}>
      <AdminLoadState
        loading={metadata.loading || users.loading}
        error={metadata.error || users.error}
        retry={() => {
          metadata.reload();
          users.reload();
        }}
      />
      {definition && !user && (
        <>
          <Field label="Search users" value={search} onChangeText={setSearch} />
          <View style={styles.list} onLayout={page.onListLayout}>
            {page.items.map((u) => (
              <Card flat key={u.id} onPress={() => setSelected(u.id)}>
                <Txt title>{u.name}</Txt>
                <Txt muted>
                  {u.id} ? {u.role}
                </Txt>
              </Card>
            ))}
            {!page.total && (
              <View style={styles.listRow}>
                <Txt muted>No matches</Txt>
              </View>
            )}
          </View>
          <Pagination {...page} />
        </>
      )}
      {definition && user && (
        <PermissionEditor
          key={`${user.id}:${module}`}
          definition={definition}
          user={user}
          done={() => {
            users.reload();
            setSelected(undefined);
          }}
        />
      )}
    </Screen>
  );
}
function PermissionEditor({
  definition,
  user,
  done,
}: {
  definition: ModuleDefinition;
  user: ManagedUser;
  done: () => void;
}) {
  const [value, setValue] = useState<Action[]>(user.permissions[definition.key] || []),
    [busy, setBusy] = useState(false);
  const f = useFeedback(),
    t = useT();
  return (
    <View style={{ gap: 16 }}>
      <Txt title>{user.name}</Txt>
      <Txt muted>
        {user.id} · {t(user.role)}
      </Txt>
      {user.admin ? (
        <Txt muted>
          {t(
            'Administrators have full access. Change the role in the user account to restrict access.',
          )}
        </Txt>
      ) : (
        <>
          <Txt muted>{t('View is required to open this module. Site assignments also apply.')}</Txt>
          {definition.actions.map((a) => (
            <Checkbox
              key={a}
              label={actionLabels[a]}
              checked={value.includes(a)}
              onChange={() =>
                setValue((previous) =>
                  a === 'view'
                    ? previous.includes(a)
                      ? []
                      : ['view', ...previous]
                    : previous.includes(a)
                      ? previous.filter((x) => x !== a)
                      : [...new Set<Action>(['view', ...previous, a])],
                )
              }
            />
          ))}
          <Button
            label="Save permissions"
            busy={busy}
            onPress={() => {
              if (busy) return;
              setBusy(true);
              void f
                .run(async () => {
                  const latest = (await adminService.users()).find((u) => u.id === user.id);
                  if (!latest || latest.status === 'deleted') throw new Error('Account not found');
                  if (latest.admin) throw new Error('Administrators have full access');
                  await adminService.update(user.id, {
                    ...accountInput(latest),
                    permissions: { ...latest.permissions, [definition.key]: value },
                  });
                  done();
                }, 'Permissions saved')
                .finally(() => setBusy(false));
            }}
          />
        </>
      )}
      <Button
        secondary
        label="Open user account"
        onPress={() => router.push(`/employees/${user.id}`)}
      />
      <Button secondary label="Choose another user" disabled={busy} onPress={done} />
    </View>
  );
}
