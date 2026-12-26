import { View } from 'react-native';
import { router } from 'expo-router';
import { AdminOnly } from '../../../../hooks/access';
import { useAdminData } from '../../../../hooks/admin-data';
import { adminService } from '../../../../services/admin';
import { AdminLoadState } from '../../../../components/AccountAdmin';
import { Badge, Button, Card, Screen, Txt, styles } from '../../../../components/ui';
import { useT } from '../../../../locales/i18n';
export default function Roles() {
  return (
    <AdminOnly>
      <RoleList />
    </AdminOnly>
  );
}
function RoleList() {
  const t = useT();
  const { data, loading, error, reload } = useAdminData(adminService.metadata, 0, 'metadata');
  return (
    <Screen title="Roles and permissions">
      <Button label="Create role" onPress={() => router.push('/employees/roles/edit')} />
      <Txt muted>
        {t(
          'Roles are starting presets. Individual user permissions remain in control. Custom roles do not grant administrator access.',
        )}
      </Txt>
      <AdminLoadState loading={loading} error={error} retry={reload} />
      {data && (
        <View style={styles.list}>
          {data.roles.map((name) => {
            const custom = (data.customRoles || []).includes(name);
            return (
              <Card
                flat
                key={name}
                onPress={
                  custom
                    ? () => router.push({ pathname: '/employees/roles/edit', params: { name } })
                    : undefined
                }
              >
                <View style={styles.row}>
                  <View style={styles.grow}>
                    <Txt title>{t(name)}</Txt>
                    <Txt muted>
                      {Object.values(data.presets[name].permissions).reduce(
                        (n, a) => n + a.length,
                        0,
                      )}{' '}
                      {t('allowed')}
                    </Txt>
                  </View>
                  <Badge text={custom ? 'Custom role' : 'Built-in role'} />
                </View>
                {custom && <Txt muted>{t('Tap to edit preset')}</Txt>}
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
