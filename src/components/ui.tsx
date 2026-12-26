import React, { createContext, useContext, useState, ReactNode, useRef, useEffect } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Text } from './Typography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  HardHat,
  Home,
  Settings,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react-native';
import { useStore } from '../stores/store';
import { isAdmin } from '../domain/permissions';
import { useT } from '../locales/i18n';

export const colors = {
  blue: '#1954DB',
  navy: '#111827',
  bg: '#F6F7F9',
  muted: '#6B7280',
  border: '#E5E7EB',
  green: '#15803D',
  amber: '#D97706',
  red: '#DC2626',
};
export const moduleLabels: Record<string, string> = {
  expense: 'Expense',
  dpr: 'DPR',
  indent: 'Indent',
  documents: 'Documents',
  drawings: 'Drawings',
};
export const actionLabels = {
  view: 'View',
  add: 'Add',
  edit: 'Edit same day',
  delete: 'Delete',
  approve: 'Approve',
  export: 'Export CSV',
  share: 'Share / Download',
  upload: 'Upload',
  receive: 'Mark received',
};
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  container: { width: '100%', maxWidth: 880, alignSelf: 'center', flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  h1: { fontSize: 28, lineHeight: 36, fontWeight: '600', letterSpacing: -0.8, color: colors.navy },
  h2: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.navy },
  text: { fontSize: 15, lineHeight: 24, color: colors.navy },
  muted: { fontSize: 13, lineHeight: 24, color: colors.muted },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  button: {
    minHeight: 48,
    borderRadius: 6,
    backgroundColor: colors.blue,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  buttonText: {
    color: 'white',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  secondary: { backgroundColor: 'white', borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.navy },
  input: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.navy,
  },
  label: { fontSize: 13, fontWeight: '500', color: colors.muted, lineHeight: 24 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'white',
    minHeight: 48,
    justifyContent: 'center',
  },
  selected: { backgroundColor: '#EEF3FE', borderColor: '#B8CAF4' },
  icon: {
    height: 48,
    width: 48,
    backgroundColor: colors.bg,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hero: { paddingVertical: 24, borderBottomWidth: 1, borderColor: colors.border, gap: 8 },
  heroTitle: {
    color: colors.navy,
    fontWeight: '600',
    fontSize: 36,
    lineHeight: 48,
    letterSpacing: -1,
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.2,
    fontWeight: '600',
    color: colors.muted,
  },
  list: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  listRow: {
    backgroundColor: '#FFFFFF',
    minHeight: 72,
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
  },
});
export function Txt({
  children,
  muted = false,
  title = false,
}: {
  children: ReactNode;
  muted?: boolean;
  title?: boolean;
}) {
  return <Text style={title ? styles.h2 : muted ? styles.muted : styles.text}>{children}</Text>;
}
export function Label({ text }: { text: string }) {
  const t = useT();
  return <Text style={styles.label}>{t(text)}</Text>;
}
const Surface = createContext(false);
export function Card({
  children,
  onPress,
  flat = false,
}: {
  children: ReactNode;
  onPress?: () => void;
  flat?: boolean;
}) {
  const nested = useContext(Surface);
  const surface = flat
    ? styles.listRow
    : nested
      ? { borderTopWidth: 1, borderColor: colors.border, paddingVertical: 16, gap: 8 }
      : styles.card;
  const content = <Surface.Provider value>{children}</Surface.Provider>;
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        surface,
        { minHeight: 48 },
        pressed && { backgroundColor: colors.bg },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={surface}>{content}</View>
  );
}
export function Button({
  label,
  onPress,
  secondary = false,
  danger = false,
  busy = false,
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  danger?: boolean;
  busy?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const t = useT();
  return (
    <Pressable
      disabled={busy || disabled}
      accessibilityState={{ disabled: busy || disabled, busy }}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        danger && { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
        { opacity: busy || disabled || pressed ? 0.65 : 1 },
      ]}
    >
      {busy ? <ActivityIndicator color={secondary ? colors.blue : 'white'} /> : icon}
      <Text
        style={[
          styles.buttonText,
          secondary && styles.secondaryText,
          danger && { color: colors.red },
        ]}
      >
        {t(label)}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const t = useT();
  return (
    <View style={{ gap: 8 }}>
      <Label text={label} />
      <TextInput
        accessibilityLabel={t(label)}
        placeholderTextColor="#9CA3AF"
        {...props}
        style={[
          styles.input,
          { fontVariant: ['tabular-nums'] },
          props.multiline && { minHeight: 105, textAlignVertical: 'top' },
          props.style,
        ]}
      />
      {error && <Text style={{ color: colors.red, lineHeight: 22 }}>{t(error)}</Text>}
    </View>
  );
}
export function Choice({
  label,
  values,
  value,
  onChange,
}: {
  label?: string;
  values: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useT();
  return (
    <View style={{ gap: 8 }}>
      {label && <Label text={label} />}
      <View style={styles.wrap}>
        {values.map((v) => (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityState={{ checked: v === value }}
            onPress={() => onChange(v)}
            style={[styles.chip, v === value && styles.selected]}
          >
            <Text style={[styles.text, v === value && { color: colors.blue, fontWeight: '700' }]}>
              {t(v)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={t(label)}
      accessibilityState={{ checked }}
      onPress={onChange}
      style={[
        styles.row,
        {
          minHeight: 48,
          borderBottomWidth: 1,
          borderColor: colors.border,
          paddingVertical: 12,
          paddingHorizontal: 8,
          flexGrow: 1,
          flexBasis: '45%',
          backgroundColor: 'transparent',
        },
      ]}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 4,
          backgroundColor: checked ? colors.blue : colors.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Check size={17} color="white" /> : <X size={15} color="#9CA3AF" />}
      </View>
      <Text style={[styles.text, { flex: 1, fontSize: 14 }]}>{t(label)}</Text>
    </Pressable>
  );
}
export function Badge({ text }: { text: string }) {
  const t = useT();
  const success = ['Approved', 'Active', 'Received', 'Good for Construction'].includes(text);
  const error = ['Rejected', 'Inactive', 'Archived'].includes(text);
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: success ? '#EDF3EE' : error ? '#F8EEEE' : '#F3F0E8',
        borderRadius: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      <Text
        style={{
          color: colors.navy,
          fontSize: 12,
          lineHeight: 19,
          fontWeight: '500',
        }}
      >
        {t(text)}
      </Text>
    </View>
  );
}
export function Empty({ text = 'No records found' }: { text?: string }) {
  const t = useT();
  return (
    <View style={{ alignItems: 'center', gap: 8, padding: 32 }}>
      <HardHat size={32} color="#AAB4C5" />
      <Text style={styles.h2}>{t(text)}</Text>
      <Text style={[styles.muted, { textAlign: 'center' }]}>
        {t('Try changing filters or add your first entry.')}
      </Text>
    </View>
  );
}
export function NavCard({
  title,
  subtitle,
  onPress,
  icon,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  icon?: ReactNode;
}) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: colors.bg }]}
    >
      <View style={styles.row}>
        {icon && <View style={{ width: 32, alignItems: 'flex-start' }}>{icon}</View>}
        <View style={styles.grow}>
          <Text style={styles.h2}>{t(title)}</Text>
          {subtitle && <Text style={styles.muted}>{subtitle}</Text>}
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>
    </Pressable>
  );
}
export function Screen({
  title,
  subtitle,
  children,
  back = true,
  footer = true,
  scrollRef,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  back?: boolean;
  footer?: boolean;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}) {
  const t = useT();
  const s = useStore();
  const user = s.db.employees.find((e) => e.id === s.session);
  const offline = s.demoOffline || !s.connected;
  const pathname = usePathname();
  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Back')}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={{
                minHeight: 48,
                minWidth: 48,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowLeft size={22} color={colors.navy} />
            </Pressable>
          )}
          <View style={styles.grow}>
            <Text style={[styles.h2, { fontSize: 19 }]}>{t(title)}</Text>
            {subtitle && (
              <Text numberOfLines={2} style={styles.muted}>
                {t(subtitle)}
              </Text>
            )}
          </View>
          <View style={[styles.row, { gap: 4 }]}>
            {offline ? (
              <WifiOff size={14} color={colors.muted} />
            ) : (
              <Wifi size={14} color={colors.muted} />
            )}
            <Text style={{ fontSize: 11, color: colors.muted }}>
              {t(offline ? 'Offline' : 'Online')}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change language"
            onPress={() => s.set({ language: s.language === 'en' ? 'hi' : 'en' })}
            style={{
              minWidth: 48,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 6,
            }}
          >
            <Text style={{ fontWeight: '700', color: colors.blue }}>
              {s.language === 'en' ? 'हिं' : 'EN'}
            </Text>
          </Pressable>
        </View>
        {offline && (
          <View style={{ backgroundColor: '#EEF3FE', padding: 16 }}>
            <Text style={{ color: colors.navy, fontSize: 12, lineHeight: 24 }}>
              {t('A server connection is required to save changes.')}
            </Text>
          </View>
        )}
        {s.storageError && (
          <Text style={{ color: colors.red, padding: 12 }}>{t(s.storageError)}</Text>
        )}
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: 32 }}
        >
          {children}
        </ScrollView>
        {footer && (
          <View
            style={{
              backgroundColor: 'white',
              flexDirection: 'row',
              borderTopWidth: 1,
              borderColor: colors.border,
              paddingTop: 8,
            }}
          >
            {[
              { title: 'Home', icon: Home, href: '/' },
              ...(isAdmin(user) ? [{ title: 'Team', icon: Users, href: '/employees' }] : []),
              { title: 'Settings', icon: Settings, href: '/settings' },
            ].map((item) => (
              <Pressable
                key={item.title}
                accessibilityRole="button"
                onPress={() => router.navigate(item.href as '/')}
                style={{
                  flex: 1,
                  minHeight: 56,
                  alignItems: 'center',
                  paddingVertical: 8,
                  gap: 4,
                  borderTopWidth: 2,
                  borderTopColor:
                    pathname === item.href ||
                    (item.href === '/employees' && pathname.startsWith('/employees'))
                      ? colors.blue
                      : 'transparent',
                }}
              >
                <item.icon
                  size={20}
                  color={
                    pathname === item.href ||
                    (item.href === '/employees' && pathname.startsWith('/employees'))
                      ? colors.blue
                      : colors.muted
                  }
                />
                <Text style={{ fontSize: 11, lineHeight: 18, color: colors.muted }}>
                  {t(item.title)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
type Ask = {
  title: string;
  confirmLabel?: string;
  message?: string;
  reason?: string;
  resolve: (value: string | undefined) => void;
};
const Feedback = createContext<{
  notify: (message: string) => void;
  run: (fn: () => unknown | Promise<unknown>, success?: string) => Promise<boolean>;
  ask: (
    title: string,
    message?: string,
    reason?: string,
    confirmLabel?: string,
  ) => Promise<string | undefined>;
}>(null!);
export const useFeedback = () => useContext(Feedback);
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [toast, setToast] = useState('');
  const [ask, setAsk] = useState<Ask>();
  const [reason, setReason] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = (message: string) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3800);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const finish = (value?: string) => {
    ask?.resolve(value);
    setAsk(undefined);
    setReason('');
  };
  return (
    <Feedback.Provider
      value={{
        notify,
        run: async (fn, success) => {
          try {
            await fn();
            if (success) notify(success);
            return true;
          } catch (e) {
            notify(e instanceof Error ? e.message : String(e));
            return false;
          }
        },
        ask: (title, message, inputReason, confirmLabel) =>
          new Promise((resolve) => {
            setReason('');
            setAsk({ title, message, reason: inputReason, confirmLabel, resolve });
          }),
      }}
    >
      {children}
      {!!toast && (
        <Pressable
          onPress={() => setToast('')}
          style={{
            position: 'absolute',
            bottom: 80,
            left: 16,
            right: 16,
            maxWidth: 750,
            alignSelf: 'center',
            padding: 16,
            backgroundColor: colors.navy,
            borderRadius: 8,
          }}
        >
          <Text style={{ color: 'white', fontSize: 14, lineHeight: 23 }}>{t(toast)}</Text>
        </Pressable>
      )}
      <Modal transparent visible={!!ask} animationType="fade" onRequestClose={() => finish()}>
        <View
          style={{
            flex: 1,
            backgroundColor: '#00000066',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <View style={[styles.card, { width: '100%', maxWidth: 480, gap: 24 }]}>
            <Text style={styles.h2}>{t(ask?.title || '')}</Text>
            {ask?.message && <Txt muted>{t(ask.message)}</Txt>}
            {ask?.reason && (
              <Field label={ask.reason} value={reason} onChangeText={setReason} multiline />
            )}
            <Button
              label={
                ask?.confirmLabel ||
                (ask?.title === 'Reset all demo data?'
                  ? 'Reset'
                  : ask?.title === 'Delete entry?'
                    ? 'Delete'
                    : ask?.title === 'Reject'
                      ? 'Reject'
                      : 'Save')
              }
              onPress={() => finish(ask?.reason ? reason : 'yes')}
            />
            <Button secondary label="Cancel" onPress={() => finish()} />
          </View>
        </View>
      </Modal>
    </Feedback.Provider>
  );
}
