import { View } from 'react-native';
import { AdminOnly } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { AdminLoadState } from '../../../components/AccountAdmin';
import { Button, Card, Screen, Txt, styles } from '../../../components/ui';
import { useT } from '../../../locales/i18n';

export default function History() {
  return (
    <AdminOnly>
      <AccountHistory />
    </AdminOnly>
  );
}
function AccountHistory() {
  const t = useT();
  const { data, loading, refreshing, error, reload } = useAdminData(
    adminService.audit,
    15000,
    'audit',
  );
  return (
    <Screen title="Account history" subtitle="Latest 200 account events">
      <Button secondary label="Refresh" busy={refreshing} onPress={reload} />
      <AdminLoadState loading={loading} error={error} retry={reload} />
      {data && (
        <View style={styles.list}>
          {data.map((event) => (
            <Card flat key={event.id}>
              <Txt title>{event.action}</Txt>
              <Txt>
                {event.actor_name} · {event.entity_id}
              </Txt>
              <Txt muted>
                {new Date(event.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}{' '}
                IST
              </Txt>
            </Card>
          ))}
          {!data.length && (
            <View style={{ padding: 24 }}>
              <Txt muted>{t('No account events yet.')}</Txt>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}
