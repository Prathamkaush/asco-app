import { useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import i18n from '../locales/i18n';
import { useStore } from '../stores/store';
import { FeedbackProvider } from '../components/ui';
import { refreshAccount } from '../services/accounts';
function Navigation() {
  const s = useStore();
  useEffect(() => {
    if (!s.hydrated) return;
    void refreshAccount();
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshAccount();
    }, 15000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshAccount({ blockInteraction: true });
      }
    });
    return () => {
      clearInterval(interval);
      listener.remove();
    };
  }, [s.hydrated]);
  useEffect(() => {
    void i18n.changeLanguage(s.language);
  }, [s.language]);
  useEffect(
    () =>
      NetInfo.addEventListener((state) =>
        useStore
          .getState()
          .set({ connected: state.isConnected !== false && state.isInternetReachable !== false }),
      ),
    [],
  );
  if (!s.hydrated || s.authStatus === 'checking')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#1954DB" />
      </View>
    );
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F6F7F9' } }} />
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <FeedbackProvider>
        <Navigation />
      </FeedbackProvider>
    </SafeAreaProvider>
  );
}
