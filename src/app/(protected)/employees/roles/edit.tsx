import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { AdminOnly } from '../../../../hooks/access';
import { useAdminData } from '../../../../hooks/admin-data';
import { adminService } from '../../../../services/admin';
import { AccountInput, AccountMetadata } from '../../../../domain/accounts';
import { AccountForm, AdminLoadState } from '../../../../components/AccountAdmin';
import { Button, Choice, Field, Screen, Txt, useFeedback } from '../../../../components/ui';
import { useT } from '../../../../locales/i18n';
export default function Role() {
  return (
    <AdminOnly>
      <LoadRole />
    </AdminOnly>
  );
}
function LoadRole() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const { data, loading, error, reload } = useAdminData(adminService.metadata, 0, 'metadata');
  if (!data)
    return (
      <Screen title="Roles and permissions">
        <AdminLoadState loading={loading} error={error} retry={reload} />
      </Screen>
    );
  if (name && !(data.customRoles || []).includes(name))
    return (
      <Screen title="Roles and permissions">
        <Txt>Built-in roles cannot be changed</Txt>
      </Screen>
    );
  return <RoleEditor key={name || 'create'} metadata={data} existing={name} />;
}
function RoleEditor({ metadata, existing }: { metadata: AccountMetadata; existing?: string }) {
  const t = useT();
  const f = useFeedback();
  const [name, setName] = useState(existing || '');
  const [template, setTemplate] = useState(existing || 'Site Engineer');
  const [value, setValue] = useState<AccountInput>(() => ({
    name: '',
    mobile: '',
    role: template,
    projects: [],
    status: 'active',
    ...metadata.presets[template],
  }));
  const [busy, setBusy] = useState(false);
  return (
    <Screen title={existing ? 'Edit role' : 'Create role'}>
      <Field
        label="Role name"
        value={name}
        onChangeText={setName}
        maxLength={60}
        editable={!existing}
      />
      {!existing && (
        <Choice
          label="Start from preset"
          values={metadata.roles}
          value={template}
          onChange={(v) => {
            setTemplate(v);
            setValue({ ...value, ...metadata.presets[v] });
          }}
        />
      )}
      <Txt muted>
        {t(
          'Updating a role preset does not overwrite existing users’ individual permissions. Select the role again in a user account to apply its latest preset.',
        )}
      </Txt>
      <AccountForm
        value={value}
        onChange={setValue}
        metadata={metadata}
        ownAccount={false}
        creating={false}
        permissionsOnly
      />
      <Button
        label={existing ? 'Save changes' : 'Create role'}
        busy={busy}
        onPress={() => {
          if (busy) return;
          setBusy(true);
          void f
            .run(
              async () => {
                if (name.trim().length < 2)
                  throw new Error('Enter a role name with at least 2 characters');
                const preset = {
                  permissions: value.permissions,
                  folders: value.folders,
                  categories: value.categories,
                };
                if (existing) await adminService.updateRole(existing, preset);
                else await adminService.createRole(name.trim(), preset);
                router.replace('/employees/roles');
              },
              existing ? 'Role updated' : 'Role created',
            )
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
