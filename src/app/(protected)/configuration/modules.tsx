import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AdminOnly } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { AdminLoadState } from '../../../components/AccountAdmin';
import {
  Badge,
  Button,
  Card,
  Field,
  Screen,
  Txt,
  styles,
  useFeedback,
} from '../../../components/ui';
import { usePagination } from '../../../hooks/pagination';
import { Pagination } from '../../../components/Pagination';
import { useT } from '../../../locales/i18n';
export default function Modules() {
  return (
    <AdminOnly>
      <ModuleSettings />
    </AdminOnly>
  );
}
function ModuleSettings() {
  const { data, loading, error, reload } = useAdminData(adminService.metadata, 0, 'metadata');
  const [creating, setCreating] = useState(false),
    [name, setName] = useState(''),
    [description, setDescription] = useState(''),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState('');
  const f = useFeedback(),
    t = useT();
  const page = usePagination(
    (data?.moduleDefinitions || []).filter((m) =>
      m.name.toLowerCase().includes(search.trim().toLowerCase()),
    ),
    search,
  );
  return (
    <Screen
      title="Module permissions"
      subtitle="Manage access and create modules"
      scrollRef={page.scrollRef}
    >
      {!creating ? (
        <Button label="Create module" onPress={() => setCreating(true)} />
      ) : (
        <>
          <Txt title>Create module</Txt>
          <Txt muted>
            {t(
              'New modules use a shared register: title, date, description, attachment and approval. Assign access after creating the module.',
            )}
          </Txt>
          <Field label="Module name" value={name} onChangeText={setName} maxLength={80} />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            multiline
          />
          <Button
            label="Create module"
            busy={busy}
            onPress={() => {
              if (busy) return;
              setBusy(true);
              void f
                .run(async () => {
                  await adminService.createCatalogItem('modules', name, description);
                  setCreating(false);
                  setName('');
                  setDescription('');
                  reload();
                }, 'Module created')
                .finally(() => setBusy(false));
            }}
          />
          <Button secondary label="Cancel" onPress={() => setCreating(false)} disabled={busy} />
        </>
      )}
      <Txt muted>
        {t(
          'Choose a module to edit individual user permissions. Use Roles and permissions in Settings to edit presets.',
        )}
      </Txt>
      <AdminLoadState loading={loading} error={error} retry={reload} />
      {data && (
        <>
          <Field label="Search modules" value={search} onChangeText={setSearch} />
          <View style={styles.list} onLayout={page.onListLayout}>
            {page.items.map((m) => (
              <Card
                flat
                key={m.key}
                onPress={() =>
                  router.push({ pathname: '/configuration/permissions', params: { module: m.key } })
                }
              >
                <View style={styles.row}>
                  <View style={styles.grow}>
                    <Txt title>{t(m.name)}</Txt>
                    <Txt muted>{m.description || t('Manage user permissions')}</Txt>
                  </View>
                  <Badge text={m.custom ? 'Custom module' : 'Built-in module'} />
                </View>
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
    </Screen>
  );
}
