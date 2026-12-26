import { View } from 'react-native';
import { isAdmin } from '../../domain/permissions';
import { router } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  Choice,
  NavCard,
  Screen,
  Txt,
  styles,
  useFeedback,
} from '../../components/ui';
import { useStore } from '../../stores/store';
import { useUser } from '../../hooks/access';
import { service } from '../../services/local';
import { useT } from '../../locales/i18n';
export default function Settings() {
  const s = useStore();
  const user = useUser()!;
  const t = useT();
  const f = useFeedback();
  return (
    <Screen title="Settings">
      <Card>
        <Txt title>{user.name}</Txt>
        <Txt muted>
          {t(user.role)} · {user.id}
        </Txt>
        <Txt>{user.mobile}</Txt>
        <Badge text="Active" />
      </Card>
      {isAdmin(user) && (
        <View style={{ gap: 8 }}>
          <Txt title>{t('Administration')}</Txt>
          <View style={styles.list}>
            <NavCard
              title="Roles and permissions"
              subtitle="Manage role presets"
              onPress={() => router.push('/employees/roles')}
            />
            <NavCard
              title="Account history"
              subtitle="Review account changes"
              onPress={() => router.push('/employees/history')}
            />
            <NavCard
              title="Pending reviews"
              subtitle="Filter and review submissions"
              onPress={() => router.push('/reviews')}
            />
            <NavCard
              title="Add site"
              subtitle="Create a project and assign its team"
              onPress={() => router.push('/projects/new')}
            />
            <NavCard
              title="Module permissions"
              subtitle="Manage access and create modules"
              onPress={() => router.push('/configuration/modules')}
            />
            <NavCard
              title="Drawing categories"
              subtitle="Add drawing categories"
              onPress={() => router.push('/configuration/categories')}
            />
            <NavCard
              title="Document types"
              subtitle="Add document types and folders"
              onPress={() => router.push('/configuration/folders')}
            />
          </View>
        </View>
      )}
      <Card>
        <Choice
          label="Language"
          values={['English', 'हिन्दी']}
          value={s.language === 'en' ? 'English' : 'हिन्दी'}
          onChange={(v) => s.set({ language: v === 'English' ? 'en' : 'hi' })}
        />
      </Card>
      <Card>
        <Txt title>{t('Workspace connection')}</Txt>
        <Txt muted>
          {t(
            'Site records and files are saved on the server. Connect to view current data and make changes.',
          )}
        </Txt>
        <Button
          secondary
          label="Refresh workspace"
          busy={s.syncStatus === 'syncing'}
          onPress={() => void f.run(() => service.sync(), 'Workspace refreshed')}
        />
      </Card>
      <Button
        label="Log out"
        onPress={() =>
          void f.run(async () => {
            await service.logout();
            router.replace('/login');
          })
        }
      />
    </Screen>
  );
}
