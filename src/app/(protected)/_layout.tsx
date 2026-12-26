import { Redirect, Stack, router } from 'expo-router';
import { Button, Screen, Txt } from '../../components/ui';
import { refreshAccount, logoutAccount } from '../../services/accounts';
import { useT } from '../../locales/i18n';
import { useStore } from '../../stores/store';
import { validAccount } from '../../domain/permissions';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
export default function ProtectedLayout() {
  const s = useStore();
  const user = s.db.employees.find((e) => e.id === s.session);
  const t = useT();
  const blocked = s.authStatus === 'locked' || s.verificationPending;
  useEffect(() => {
    if (!blocked) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [blocked]);
  if (!s.session || !validAccount(user) || s.authStatus === 'guest')
    return <Redirect href="/login" />;
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{ flex: 1 }}
        pointerEvents={blocked ? 'none' : 'auto'}
        accessibilityElementsHidden={blocked}
        importantForAccessibility={blocked ? 'no-hide-descendants' : 'auto'}
      >
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      {blocked && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#F6F7F9' }]}>
          {s.verificationPending ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <ActivityIndicator color="#1954DB" size="large" />
              <Txt>{t('Verifying account…')}</Txt>
            </View>
          ) : (
            <Screen title="Account verification" footer={false} back={false}>
              <Txt>
                {t(
                  'Connect to the account server to continue. Your login is retained; you do not need to enter your password again.',
                )}
              </Txt>
              <Txt muted>{t(s.authMessage || '')}</Txt>
              <Button label="Retry verification" onPress={() => void refreshAccount()} />
              <Button
                secondary
                label="Switch account"
                onPress={() => void logoutAccount().then(() => router.replace('/login'))}
              />
            </Screen>
          )}
        </View>
      )}
    </View>
  );
}
