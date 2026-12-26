import { useCatalog } from '../../../../hooks/catalog';
import { Pressable, View } from 'react-native';
import { Text } from '../../../../components/Typography';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Banknote,
  ClipboardList,
  FolderOpen,
  Ruler,
  ChevronRight,
  Package,
} from 'lucide-react-native';
import {
  Badge,
  Button,
  Empty,
  Screen,
  actionLabels,
  colors,
  styles,
} from '../../../../components/ui';
import { useUser } from '../../../../hooks/access';
import { useStore } from '../../../../stores/store';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canAccessModule,
  canAccessProject,
  isAdmin,
} from '../../../../domain/permissions';
import { money, totals } from '../../../../domain/engine';
import { useT } from '../../../../locales/i18n';
const icons: Record<string, typeof FolderOpen> = {
  expense: Banknote,
  dpr: ClipboardList,
  indent: Package,
  documents: FolderOpen,
  drawings: Ruler,
};
export default function ProjectDashboard() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const s = useStore();
  const { modules, folders, moduleLabels } = useCatalog();
  const user = useUser()!;
  const t = useT();
  const project = s.db.projects.find((p) => p.id === projectId);
  if (!project || !canAccessProject(user, projectId))
    return (
      <Screen title="Access denied">
        <Empty text="Access denied" />
      </Screen>
    );
  const entries = s.db.entries.filter((e) => e.projectId === projectId && !e.deletedAt);
  return (
    <Screen title={project.name} subtitle={project.location}>
      <View style={{ gap: 16, paddingTop: 8 }}>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text style={styles.eyebrow}>
            {project.id} / {t('PROJECT WORKSPACE')}
          </Text>
          <Badge text={project.status} />
        </View>
        <Text style={styles.h1}>{project.name}</Text>
        <Text style={styles.muted}>{project.description}</Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          paddingVertical: 16,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.border,
        }}
      >
        <View style={styles.grow}>
          <Text style={styles.label}>{t('Start date')}</Text>
          <Text style={styles.text}>{project.start}</Text>
        </View>
        <View style={styles.grow}>
          <Text style={styles.label}>{t('Completion date')}</Text>
          <Text style={styles.text}>{project.end}</Text>
        </View>
      </View>
      <Text style={styles.eyebrow}>{t('PROJECT MODULES')}</Text>
      <View style={styles.list}>
        {modules
          .filter((m) => canAccessModule(user, projectId, m))
          .map((m) => {
            const Icon = icons[m] || ClipboardList;
            const count = entries.filter(
              (e) =>
                e.module === m &&
                (m !== 'drawings' || canAccessDrawingCategory(user, projectId, e.category)),
            ).length;
            const stat =
              m === 'expense'
                ? money(totals(entries).total)
                : m === 'documents'
                  ? `${folders.filter((f) => canAccessDocumentFolder(user, projectId, f)).length} ${t('folders')}`
                  : m === 'indent'
                    ? `${entries.filter((e) => e.module === 'indent' && !['Received', 'Rejected'].includes(e.status)).length} ${t('open')}`
                    : `${count} ${t(m === 'dpr' ? 'reports' : m === 'drawings' ? 'drawings' : 'records')}`;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                onPress={() => router.push(`/project/${projectId}/${m}` as '/')}
                style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: colors.bg }]}
              >
                <View style={[styles.row, { gap: 16 }]}>
                  <Icon size={22} color={colors.muted} />
                  <View style={styles.grow}>
                    <Text style={styles.h2}>{t(moduleLabels[m])}</Text>
                  </View>
                  <Text style={[styles.text, { fontWeight: '600' }]}>{stat}</Text>
                  <ChevronRight size={16} color={colors.muted} />
                </View>
                <Text style={[styles.muted, { paddingLeft: 38, fontSize: 12 }]}>
                  {isAdmin(user)
                    ? t('Full access')
                    : (user.permissions[m] || [])
                        .filter((a) => a !== 'view')
                        .map((a) => t(actionLabels[a]))
                        .join(' · ') || t('View')}
                </Text>
              </Pressable>
            );
          })}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={styles.eyebrow}>{t('SITE TEAM')}</Text>
        <Text style={styles.text}>
          {s.db.employees
            .filter((e) => !e.deletedAt && e.projects.includes(projectId))
            .map((e) => e.name)
            .join(', ') || '—'}
        </Text>
      </View>
      {canAccessModule(user, projectId, 'expense') && (
        <Button
          secondary
          label="Petty cash"
          onPress={() => router.push({ pathname: '/petty-cash', params: { projectId } })}
        />
      )}
      {isAdmin(user) && (
        <Button label="Edit project" onPress={() => router.push(`/projects/${projectId}`)} />
      )}
    </Screen>
  );
}
