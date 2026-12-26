import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, Pressable } from 'react-native';
import { Text } from '../components/Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import { ArrowRight, Eye, EyeOff } from 'lucide-react-native';
import { Button, Field, colors, styles, useFeedback } from '../components/ui';
import { useStore } from '../stores/store';
import { service } from '../services/local';
import { useT } from '../locales/i18n';
export default function Login() {
  const s = useStore();
  const t = useT();
  const f = useFeedback();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  if (s.authStatus === 'authenticated') return <Redirect href="/" />;
  const login = async () => {
    setBusy(true);
    await f.run(async () => {
      if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit mobile');
      if (!password) throw new Error('Enter your password');
      await service.login(mobile, password);
      setPassword('');
      if (useStore.getState().authStatus === 'authenticated') router.replace('/');
    });
    setBusy(false);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, padding: 24, paddingVertical: 48 }}
        >
          <View style={{ width: '100%', maxWidth: 448, alignSelf: 'center', gap: 32 }}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <View style={[styles.row, { gap: 12 }]}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 6,
                    backgroundColor: colors.blue,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: 'white', fontSize: 20, fontWeight: '600' }}>A</Text>
                </View>
                <Text style={styles.h2}>ASCO / Sites</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => s.set({ language: s.language === 'en' ? 'hi' : 'en' })}
                style={{
                  minHeight: 48,
                  minWidth: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={styles.text}>{s.language === 'en' ? 'हिन्दी' : 'English'}</Text>
              </Pressable>
            </View>
            <View style={{ gap: 16, paddingTop: 24 }}>
              <Text style={styles.eyebrow}>{t('CONSTRUCTION WORKSPACE')}</Text>
              <Text style={[styles.h1, { fontSize: 36, lineHeight: 44 }]}>
                {t('Your work, in order.')}
              </Text>
              <Text style={styles.muted}>
                {t('Sign in with the mobile number and password provided by your administrator.')}
              </Text>
            </View>
            {s.authMessage && (
              <Text accessibilityRole="alert" style={{ color: colors.red, lineHeight: 24 }}>
                {t(s.authMessage)}
              </Text>
            )}
            <View style={{ gap: 24 }}>
              <Field
                label="Mobile number"
                value={mobile}
                onChangeText={(v) => setMobile(v.replace(/\D/g, ''))}
                keyboardType="phone-pad"
                autoComplete="username"
                maxLength={10}
                placeholder="9810000001"
              />
              <View style={{ gap: 8 }}>
                <Field
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!visible}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  onSubmitEditing={() => void login()}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(visible ? 'Hide password' : 'Show password')}
                  onPress={() => setVisible(!visible)}
                  style={[styles.row, { minHeight: 48 }]}
                >
                  {visible ? (
                    <EyeOff size={18} color={colors.muted} />
                  ) : (
                    <Eye size={18} color={colors.muted} />
                  )}
                  <Text style={styles.muted}>{t(visible ? 'Hide password' : 'Show password')}</Text>
                </Pressable>
              </View>
              <Button
                label="Sign in"
                busy={busy}
                icon={<ArrowRight size={18} color="white" />}
                onPress={() => void login()}
              />
            </View>
            <Text style={styles.muted}>
              {t(
                'You stay signed in across app restarts. Your administrator can suspend or delete your account to stop access.',
              )}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
