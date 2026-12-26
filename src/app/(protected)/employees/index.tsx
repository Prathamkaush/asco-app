import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { AdminOnly } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { Badge, Button, Card, Choice, Field, Screen, Txt, styles } from '../../../components/ui';
import { AdminLoadState } from '../../../components/AccountAdmin';
import { useT } from '../../../locales/i18n';
import { Pagination } from '../../../components/Pagination';
import { usePagination } from '../../../hooks/pagination';

export default function Employees() {
  return (
    <AdminOnly>
      <Directory />
    </AdminOnly>
  );
}
function Directory() {
  const t = useT();
  const {
    data: users,
    loading,
    refreshing,
    error,
    reload,
  } = useAdminData(adminService.users, 15000, 'users');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Active');
  const visible = users?.filter(
    (user) =>
      (filter === 'All' || user.status === filter.toLowerCase()) &&
      `${user.name} ${user.mobile} ${user.id} ${user.role}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const userPage = usePagination(visible || [], JSON.stringify([search, filter]));
  return (
    <Screen
      title="Users and rights"
      subtitle="Manage accounts, roles and access"
      scrollRef={userPage.scrollRef}
    >
      <Button label="Create user" onPress={() => router.push('/employees/new')} />
      <Button secondary label="Refresh" busy={refreshing} onPress={reload} />
      <AdminLoadState loading={loading} error={error} retry={reload} />
      {users && (
        <>
          <Txt muted>
            {users.length} {t('Total accounts')} ·{' '}
            {users.filter((u) => u.status === 'active').length} {t('Active')} ·{' '}
            {users.filter((u) => u.status === 'suspended').length} {t('Suspended')}
          </Txt>
          <Field
            label="Search users"
            placeholder={t('Search name, mobile or employee ID')}
            value={search}
            onChangeText={setSearch}
          />
          <Choice
            values={['Active', 'Suspended', 'Deleted', 'All']}
            value={filter}
            onChange={setFilter}
          />
          <View style={styles.list} onLayout={userPage.onListLayout}>
            {userPage.items.map((user) => (
              <Card flat key={user.id} onPress={() => router.push(`/employees/${user.id}`)}>
                <View style={styles.row}>
                  <View style={styles.grow}>
                    <Txt title>{user.name}</Txt>
                    <Txt muted>
                      {user.id} · {user.mobile}
                    </Txt>
                  </View>
                  <Badge
                    text={
                      user.status === 'active'
                        ? 'Active'
                        : user.status === 'suspended'
                          ? 'Suspended'
                          : 'Deleted'
                    }
                  />
                </View>
                <Txt muted>
                  {t(user.role)} ·{' '}
                  {user.admin ? t('All sites') : `${user.projects.length} ${t('Assigned sites')}`}
                </Txt>
              </Card>
            ))}
            {!visible?.length && (
              <View style={{ padding: 24 }}>
                <Txt muted>{t('No accounts match these filters.')}</Txt>
              </View>
            )}
          </View>
          <Pagination {...userPage} />
          <Txt muted>
            {t(
              'Suspension, deletion and password reset revoke existing sessions. Connected apps check access every 15 seconds.',
            )}
          </Txt>
        </>
      )}
    </Screen>
  );
}
