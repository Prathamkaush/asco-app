import { useCatalog } from '../hooks/catalog';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowUpRight } from 'lucide-react-native';
import { Entry } from '../domain/models';
import { money } from '../domain/engine';
import { useStore } from '../stores/store';
import { useT } from '../locales/i18n';
import { Text } from './Typography';
import { colors, styles } from './ui';

export function ReviewRow({ entry, detail = false }: { entry: Entry; detail?: boolean }) {
  const db = useStore((s) => s.db);
  const t = useT();
  const { moduleLabels } = useCatalog();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('Review')}: ${entry.title}`}
      onPress={() =>
        router.push({
          pathname: '/project/[projectId]/[module]/[id]',
          params: { projectId: entry.projectId, module: entry.module, id: entry.id },
        })
      }
      style={({ pressed }) => [
        styles.listRow,
        styles.row,
        pressed && { backgroundColor: colors.bg },
      ]}
    >
      <View style={{ width: 3, height: 32, backgroundColor: colors.blue }} />
      <View style={[styles.grow, { paddingLeft: 8 }]}>
        <Text numberOfLines={detail ? 2 : 1} style={styles.h2}>
          {entry.title}
        </Text>
        <Text style={styles.muted}>
          {db.projects.find((p) => p.id === entry.projectId)?.name || entry.projectId} /{' '}
          {t(moduleLabels[entry.module])}
        </Text>
        {detail && (
          <>
            <Text style={styles.muted}>
              {db.employees.find((e) => e.id === entry.createdBy)?.name || entry.createdBy} ·{' '}
              {entry.date}
            </Text>
            {entry.module === 'expense' && <Text style={styles.text}>{money(entry.amount)}</Text>}
            {entry.module === 'indent' && (
              <Text style={styles.text}>
                {entry.quantity} {entry.fields.unit}
              </Text>
            )}
          </>
        )}
      </View>
      <ArrowUpRight size={18} color={colors.muted} />
    </Pressable>
  );
}
