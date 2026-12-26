import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AdminOnly } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { AdminLoadState } from '../../../components/AccountAdmin';
import { Button, Field, Screen, Txt, styles, useFeedback } from '../../../components/ui';
import { usePagination } from '../../../hooks/pagination';
import { Pagination } from '../../../components/Pagination';
import { useT } from '../../../locales/i18n';
export default function CatalogScreen() {
  return (
    <AdminOnly>
      <CatalogEditor />
    </AdminOnly>
  );
}
function CatalogEditor() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const valid = kind === 'folders' || kind === 'categories';
  const { data, loading, error, reload } = useAdminData(adminService.metadata, 0, 'metadata');
  const [name, setName] = useState(''),
    [search, setSearch] = useState(''),
    [busy, setBusy] = useState(false);
  const f = useFeedback(),
    t = useT();
  const rows = (kind === 'folders' ? data?.folders : data?.categories) || [];
  const page = usePagination(
    rows.filter((n) => n.toLowerCase().includes(search.trim().toLowerCase())),
    search,
  );
  if (!valid)
    return (
      <Screen title="Settings">
        <Txt>Page not found</Txt>
      </Screen>
    );
  return (
    <Screen
      title={kind === 'folders' ? 'Document types' : 'Drawing categories'}
      scrollRef={page.scrollRef}
    >
      <Txt muted>
        {t(
          'New items become available in upload forms and account permissions. Existing user access stays unchanged.',
        )}
      </Txt>
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} />
      <Button
        label={kind === 'folders' ? 'Add document type' : 'Add drawing category'}
        busy={busy}
        onPress={() => {
          if (busy) return;
          setBusy(true);
          void f
            .run(async () => {
              await adminService.createCatalogItem(kind, name);
              setName('');
              reload();
            }, 'Added successfully')
            .finally(() => setBusy(false));
        }}
      />
      <AdminLoadState loading={loading} error={error} retry={reload} />
      {data && (
        <>
          <Field label="Search" value={search} onChangeText={setSearch} />
          <View style={styles.list} onLayout={page.onListLayout}>
            {page.items.map((n) => (
              <View key={n} style={styles.listRow}>
                <Txt title>{n}</Txt>
              </View>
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
