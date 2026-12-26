import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AdminOnly, useUser } from '../../../hooks/access';
import { useAdminData } from '../../../hooks/admin-data';
import { adminService } from '../../../services/admin';
import { AccountInput, AccountMetadata, ManagedUser, accountInput } from '../../../domain/accounts';
import {
  AccountForm,
  AccountPassword,
  AdminLoadState,
  CredentialHandover,
} from '../../../components/AccountAdmin';
import { Badge, Button, Screen, Txt, useFeedback } from '../../../components/ui';
import { useT } from '../../../locales/i18n';

export default function Account() {
  return (
    <AdminOnly>
      <AccountDetails />
    </AdminOnly>
  );
}
function AccountDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const creating = id === 'new';
  const load = useCallback(async () => {
    const [metadata, users] = await Promise.all([adminService.metadata(), adminService.users()]);
    const user = users.find((u) => u.id === id);
    if (!creating && !user) throw new Error('Account not found');
    return { metadata, user };
  }, [id, creating]);
  const { data, error, loading, reload } = useAdminData(load, 0, `account:${id}`);
  if (!data)
    return (
      <Screen title="Account details">
        <AdminLoadState loading={loading} error={error} retry={reload} />
      </Screen>
    );
  return (
    <AccountEditor
      key={`${id}:${data.user?.updatedAt || 'new'}`}
      id={id}
      data={data}
      reload={reload}
    />
  );
}
function AccountEditor({
  id,
  data,
  reload,
}: {
  id: string;
  data: { metadata: AccountMetadata; user?: ManagedUser };
  reload: () => void;
}) {
  const creating = id === 'new';
  const me = useUser();
  const t = useT();
  const feedback = useFeedback();
  const loading = false;
  const error = '';
  const [draft, setDraft] = useState<AccountInput>(() =>
    data.user
      ? accountInput(data.user)
      : {
          name: '',
          mobile: '',
          role: 'Site Engineer',
          projects: [],
          status: 'active',
          ...data.metadata.presets['Site Engineer'],
        },
  );
  const [password, setPassword] = useState('');
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [handover, setHandover] = useState<{ mobile: string; password: string }>();
  useFocusEffect(
    useCallback(
      () => () => {
        setPassword('');
        setHandover(undefined);
      },
      [],
    ),
  );
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    await feedback.run(work);
    setBusy(false);
  }
  async function save() {
    if (!draft) return;
    const input = { ...draft, name: draft.name.trim() };
    if (input.name.length < 2) throw new Error('Enter a full name with at least 2 characters');
    if (!/^[6-9]\d{9}$/.test(input.mobile)) throw new Error('Enter a valid 10-digit mobile');
    if (creating) {
      if (password.length < 10) throw new Error('Use at least 10 characters');
      await adminService.create(input, password);
      setHandover({ mobile: input.mobile, password });
      setPassword('');
    } else {
      await adminService.update(id, input);
      feedback.notify('Account updated');
      router.replace('/employees');
    }
  }
  const user = data?.user;
  const ownAccount = !!user && user.id === me?.id;
  async function status() {
    if (!user) return;
    const activating = user.status === 'suspended';
    if (
      await feedback.ask(
        activating ? 'Activate account?' : 'Suspend account?',
        activating
          ? 'The account owner can sign in again. Revoked sessions stay invalid.'
          : 'All sessions for this user will be revoked.',
        undefined,
        activating ? 'Activate account' : 'Suspend account',
      )
    ) {
      await adminService.update(user.id, {
        ...accountInput(user),
        status: activating ? 'active' : 'suspended',
      });
      reload();
    }
  }
  return (
    <Screen title={creating ? 'Create user' : 'Account details'} footer={!handover}>
      {handover ? (
        <CredentialHandover
          {...handover}
          done={() => {
            setHandover(undefined);
            router.replace('/employees');
          }}
        />
      ) : (
        <>
          <AdminLoadState loading={loading} error={error} retry={reload} />
          {data && draft && (
            <>
              {user && (
                <View style={{ gap: 8 }}>
                  <Txt title>{user.name}</Txt>
                  <Txt muted>
                    {user.id} · {user.mobile}
                  </Txt>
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
              )}
              {user?.status === 'deleted' ? (
                <>
                  <Txt muted>
                    {t(
                      'Restore keeps the employee ID and leaves the account suspended. Old sessions stay revoked.',
                    )}
                  </Txt>
                  <Button
                    label="Restore account"
                    busy={busy}
                    onPress={() =>
                      void run(async () => {
                        if (
                          await feedback.ask(
                            'Restore account?',
                            'The restored account will be suspended until activated.',
                            undefined,
                            'Restore account',
                          )
                        ) {
                          await adminService.restore(id);
                          reload();
                        }
                      })
                    }
                  />
                </>
              ) : reset ? (
                <>
                  <Txt title>{t('Reset password')}</Txt>
                  <Txt muted>
                    {t(
                      'Resetting the password revokes all sessions, including this device if this is your account.',
                    )}
                  </Txt>
                  <AccountPassword value={password} onChange={setPassword} />
                  <Button
                    label="Reset password"
                    busy={busy}
                    onPress={() =>
                      void run(async () => {
                        if (password.length < 10) throw new Error('Use at least 10 characters');
                        if (
                          await feedback.ask(
                            'Reset password?',
                            'All sessions for this user will be revoked.',
                            undefined,
                            'Reset password',
                          )
                        ) {
                          await adminService.resetPassword(id, password);
                          setHandover({ mobile: user?.mobile || draft.mobile, password });
                          setPassword('');
                          setReset(false);
                        }
                      })
                    }
                  />
                  <Button
                    secondary
                    label="Cancel"
                    busy={busy}
                    onPress={() => {
                      setReset(false);
                      setPassword('');
                    }}
                  />
                </>
              ) : (
                <>
                  <AccountForm
                    value={draft}
                    onChange={setDraft}
                    metadata={data.metadata}
                    ownAccount={ownAccount}
                    creating={creating}
                  />
                  {creating && <AccountPassword value={password} onChange={setPassword} />}
                  <Button
                    label={creating ? 'Create user' : 'Save changes'}
                    busy={busy}
                    onPress={() => void run(save)}
                  />
                  {user && (
                    <View style={{ gap: 16 }}>
                      <Button
                        secondary
                        label="Reset password"
                        busy={busy}
                        onPress={() => {
                          setPassword('');
                          setReset(true);
                        }}
                      />
                      {!ownAccount && (
                        <>
                          <Button
                            secondary
                            label={
                              user.status === 'active' ? 'Suspend account' : 'Activate account'
                            }
                            busy={busy}
                            onPress={() => void run(status)}
                          />
                          <Button
                            secondary
                            danger
                            label="Delete account"
                            busy={busy}
                            onPress={() =>
                              void run(async () => {
                                if (
                                  await feedback.ask(
                                    'Delete account?',
                                    'The account will be deleted and all its sessions revoked. You can restore it later.',
                                    undefined,
                                    'Delete account',
                                  )
                                ) {
                                  await adminService.remove(id);
                                  router.replace('/employees');
                                }
                              })
                            }
                          />
                        </>
                      )}
                    </View>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
