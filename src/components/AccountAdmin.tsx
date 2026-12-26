import { ListSkeleton } from './ListSkeleton';
import { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import { AccountInput, AccountMetadata } from '../domain/accounts';
import { Action, Module, Role } from '../domain/models';
import { useT } from '../locales/i18n';
import {
  Button,
  Checkbox,
  Choice,
  Field,
  Label,
  Txt,
  actionLabels,
  moduleLabels,
  styles,
  useFeedback,
} from './ui';
import { Text } from './Typography';

export function AdminLoadState({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: string;
  retry: () => void;
}) {
  return loading ? (
    <ListSkeleton />
  ) : error ? (
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="alert" style={styles.text}>
        {error}
      </Text>
      <Button secondary label="Retry" onPress={retry} />
    </View>
  ) : null;
}
export function AccountForm({
  value,
  onChange,
  metadata,
  ownAccount,
  creating,
  permissionsOnly = false,
}: {
  value: AccountInput;
  onChange: (input: AccountInput) => void;
  metadata: AccountMetadata;
  ownAccount: boolean;
  creating: boolean;
  permissionsOnly?: boolean;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState<Module>();
  const toggle = (values: string[], item: string) =>
    values.includes(item) ? values.filter((v) => v !== item) : [...values, item];
  function role(role: Role) {
    const preset = metadata.presets[role];
    onChange({
      ...value,
      role,
      permissions: Object.fromEntries(
        Object.entries(preset.permissions).map(([key, actions]) => [key, [...actions]]),
      ) as AccountInput['permissions'],
      folders: [...preset.folders],
      categories: [...preset.categories],
    });
  }
  function permission(module: Module, action: Action) {
    onChange({
      ...value,
      permissions: {
        ...value.permissions,
        [module]: toggle(value.permissions[module] || [], action) as Action[],
      },
    });
  }
  return (
    <View style={{ gap: 24 }}>
      {!permissionsOnly && (
        <>
          <Field
            label="Full name"
            value={value.name}
            maxLength={100}
            onChangeText={(name) => onChange({ ...value, name })}
            autoCapitalize="words"
          />
          <Field
            label="Mobile number"
            value={value.mobile}
            keyboardType="phone-pad"
            maxLength={10}
            onChangeText={(mobile) => onChange({ ...value, mobile: mobile.replace(/\D/g, '') })}
          />
          {ownAccount ? (
            <View style={{ gap: 8 }}>
              <Label text="Role" />
              <Txt>{t(value.role)}</Txt>
              <Txt muted>{t('You cannot suspend, delete or demote your own account.')}</Txt>
            </View>
          ) : (
            <Choice
              label="Role"
              values={metadata.roles}
              value={value.role}
              onChange={(v) => role(v as Role)}
            />
          )}
          {creating && (
            <Choice
              label="Account status"
              values={['Active', 'Suspended']}
              value={value.status === 'active' ? 'Active' : 'Suspended'}
              onChange={(v) =>
                onChange({ ...value, status: v === 'Active' ? 'active' : 'suspended' })
              }
            />
          )}
          <View style={{ gap: 8 }}>
            <Txt title>{t('Assigned sites')}</Txt>
            {value.role === 'Owner / Admin' && (
              <Txt muted>{t('Administrators have access to all sites.')}</Txt>
            )}
            {metadata.projects.map((project) => (
              <Checkbox
                key={project.id}
                label={project.name}
                checked={value.projects.includes(project.id)}
                onChange={() =>
                  onChange({ ...value, projects: toggle(value.projects, project.id) })
                }
              />
            ))}
          </View>
        </>
      )}
      <View style={{ gap: 8 }}>
        <Txt title>{t('Module permissions')}</Txt>
        <Txt muted>
          {t(
            'Roles fill a starting preset. Customize the actual permissions below. View is required to open a module.',
          )}
        </Txt>
        <View style={styles.list}>
          {(Object.keys(metadata.actions) as Module[]).map((module) => (
            <View key={module}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: expanded === module }}
                onPress={() => setExpanded(expanded === module ? undefined : module)}
                style={[styles.listRow, styles.row]}
              >
                <Text style={[styles.h2, styles.grow]}>
                  {t(
                    metadata.moduleDefinitions?.find((m) => m.key === module)?.name ||
                      moduleLabels[module] ||
                      module,
                  )}
                </Text>
                <Txt muted>
                  {(value.permissions[module] || []).length} {t('allowed')} ·{' '}
                  {expanded === module ? '−' : '+'}
                </Txt>
              </Pressable>
              {expanded === module && (
                <View style={{ paddingHorizontal: 16 }}>
                  {metadata.actions[module].map((action) => (
                    <Checkbox
                      key={action}
                      label={actionLabels[action]}
                      checked={(value.permissions[module] || []).includes(action)}
                      onChange={() => permission(module, action)}
                    />
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Txt title>{t('Document folders')}</Txt>
        {metadata.folders.map((folder) => (
          <Checkbox
            key={folder}
            label={folder}
            checked={value.folders.includes(folder)}
            onChange={() => onChange({ ...value, folders: toggle(value.folders, folder) })}
          />
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Txt title>{t('Drawing categories')}</Txt>
        {metadata.categories.map((category) => (
          <Checkbox
            key={category}
            label={category}
            checked={value.categories.includes(category)}
            onChange={() => onChange({ ...value, categories: toggle(value.categories, category) })}
          />
        ))}
      </View>
    </View>
  );
}
export function AccountPassword({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Field
        label="Password to give the account owner"
        value={value}
        onChangeText={onChange}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={72}
        autoComplete="new-password"
      />
      <Checkbox label="Show password" checked={visible} onChange={() => setVisible(!visible)} />
      <Label text="Use at least 10 characters. Existing passwords cannot be viewed again." />
    </View>
  );
}
export function CredentialHandover({
  mobile,
  password,
  done,
}: {
  mobile: string;
  password: string;
  done: () => void;
}) {
  const t = useT();
  const feedback = useFeedback();
  const message = `ASCO Sites\n${t('Mobile number')}: ${mobile}\n${t('Password')}: ${password}`;
  return (
    <View style={{ gap: 24 }}>
      <Txt title>{t('Account credentials')}</Txt>
      <Txt muted>
        {t(
          'Give these credentials privately to the account owner. They are shown only until you leave this screen.',
        )}
      </Txt>
      <View style={[styles.listRow, { gap: 16 }]}>
        <View>
          <Label text="Mobile number" />
          <Text selectable style={styles.text}>
            {mobile}
          </Text>
        </View>
        <View>
          <Label text="Password" />
          <Text selectable style={styles.text}>
            {password}
          </Text>
        </View>
      </View>
      <Button
        label={Platform.OS === 'web' ? 'Copy credentials' : 'Share credentials'}
        onPress={() =>
          void feedback.run(async () => {
            if (Platform.OS === 'web') {
              await navigator.clipboard.writeText(message);
              feedback.notify('Credentials copied');
            } else await Share.share({ message });
          })
        }
      />
      <Button secondary label="Done" onPress={done} />
    </View>
  );
}
