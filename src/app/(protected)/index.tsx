import { ListSkeleton } from '../../components/ListSkeleton';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../components/Typography';
import { router } from 'expo-router';
import { ChevronRight, Plus, History, Trash2 } from 'lucide-react-native';
import {
  Badge,
  Button,
  Choice,
  Empty,
  Field,
  NavCard,
  Screen,
  colors,
  styles,
} from '../../components/ui';
import { useUser } from '../../hooks/access';
import { useStore } from '../../stores/store';
import { canAccessProject, isAdmin } from '../../domain/permissions';
import { useT } from '../../locales/i18n';
import { usePagination } from '../../hooks/pagination';
import { Pagination } from '../../components/Pagination';
import { ReviewRow } from '../../components/ReviewRow';
import { pendingReviews } from '../../domain/reviews';

export default function Home() {
  const user = useUser()!;
  const s = useStore();
  const t = useT();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Active');
  const admin = isAdmin(user);
  const available = s.db.projects.filter(
    (p) => canAccessProject(user, p.id) && (admin || p.status !== 'Archived'),
  );
  const projects = available.filter(
    (p) =>
      (!admin || status === 'All' || p.status === status) &&
      `${p.name} ${p.location}`.toLowerCase().includes(search.toLowerCase()),
  );
  const projectPage = usePagination(projects, JSON.stringify([search, status]));
  const pending = pendingReviews(s.db, user);
  const metrics = [
    { label: 'Active projects', value: available.filter((p) => p.status === 'Active').length },
    ...(admin
      ? [
          { label: 'Employees', value: s.db.employees.filter((e) => !e.deletedAt).length },
          { label: 'Pending approvals', value: pending.length },
        ]
      : [{ label: 'Assigned projects', value: available.length }]),
  ];
  return (
    <Screen
      title="ASCO Sites"
      subtitle={`${user.name} · ${t(user.role)}`}
      back={false}
      scrollRef={projectPage.scrollRef}
    >
      <View style={{ gap: 8, paddingTop: 8 }}>
        <Text style={styles.eyebrow}>{t('WORKSPACE OVERVIEW')}</Text>
        <Text style={[styles.h1, { fontSize: 32, lineHeight: 40 }]}>{t('Site operations')}</Text>
        <Text style={styles.muted}>
          {new Date().toLocaleDateString(s.language === 'hi' ? 'hi-IN' : 'en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.border,
          paddingVertical: 24,
        }}
      >
        {metrics.map((metric, i) => (
          <View
            key={metric.label}
            style={{
              flex: 1,
              paddingLeft: i ? 16 : 0,
              paddingRight: 8,
              borderLeftWidth: i ? 1 : 0,
              borderColor: colors.border,
              gap: 8,
            }}
          >
            <Text style={[styles.h1, { fontSize: 32 }]}>
              {String(metric.value).padStart(2, '0')}
            </Text>
            <Text style={[styles.muted, { fontSize: 12, lineHeight: 16 }]}>{t(metric.label)}</Text>
          </View>
        ))}
      </View>
      {admin && (
        <View style={{ gap: 8 }}>
          <View style={styles.section}>
            <Text style={styles.eyebrow}>{t('NEEDS REVIEW')}</Text>
            <View style={[styles.row, { flexWrap: 'wrap', justifyContent: 'flex-end' }]}>
              <Badge text={`${pending.length} ${t('Waiting')}`} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('View all reviews')}
                onPress={() => router.push('/reviews')}
                style={{
                  minHeight: 48,
                  minWidth: 72,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={[styles.text, { color: colors.blue, fontWeight: '600' }]}>
                  {t('View all')}
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.list}>
            {!s.workspaceReady && <ListSkeleton rows={2} />}
            {pending.slice(0, 5).map((entry) => (
              <ReviewRow key={entry.id} entry={entry} />
            ))}
            {s.workspaceReady && !pending.length && (
              <View style={{ padding: 16 }}>
                <Text style={styles.muted}>{t('No reviews waiting')}</Text>
              </View>
            )}
          </View>
        </View>
      )}
      <View style={styles.section}>
        <View style={{ gap: 4 }}>
          <Text style={styles.eyebrow}>{t('SITE REGISTER')}</Text>
          <Text style={styles.h2}>{t(admin ? 'All projects' : 'Your projects')}</Text>
        </View>
        {admin && (
          <Button
            label="Add project"
            icon={<Plus size={16} color="white" />}
            onPress={() => router.push('/projects/new')}
          />
        )}
      </View>
      <Field
        label="Search"
        placeholder={t('Project name')}
        value={search}
        onChangeText={setSearch}
      />
      {admin && (
        <Choice
          values={['All', 'Active', 'Completed', 'Archived']}
          value={status}
          onChange={setStatus}
        />
      )}
      {!s.workspaceReady ? (
        <ListSkeleton />
      ) : (
        <View style={styles.list} onLayout={projectPage.onListLayout}>
          {projectPage.items.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() => router.push(`/project/${p.id}`)}
              style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: colors.bg }]}
            >
              <View style={styles.row}>
                <Text style={[styles.muted, { width: 24, fontSize: 11 }]}>
                  {String(projectPage.start + i).padStart(2, '0')}
                </Text>
                <View style={styles.grow}>
                  <Text style={[styles.h2, { fontSize: 17 }]}>{p.name}</Text>
                  <Text style={styles.muted}>{p.location}</Text>
                </View>
                <ChevronRight size={18} color={colors.muted} />
              </View>
              <View style={[styles.row, { paddingLeft: 32, justifyContent: 'space-between' }]}>
                <Text style={[styles.muted, { fontSize: 11 }]}>{p.id}</Text>
                <Badge text={p.status} />
              </View>
            </Pressable>
          ))}
          {!projects.length && (
            <Empty
              text={available.length ? 'No projects match these filters.' : 'No projects assigned'}
            />
          )}
        </View>
      )}
      {s.workspaceReady && <Pagination {...projectPage} />}
      {admin && (
        <View style={{ gap: 8 }}>
          <Text style={styles.eyebrow}>{t('ADMINISTRATION')}</Text>
          <View style={styles.list}>
            <NavCard
              title="Change history"
              icon={<History size={18} color={colors.muted} />}
              onPress={() => router.push('/audit')}
            />
            <NavCard
              title="Deleted entries"
              icon={<Trash2 size={18} color={colors.muted} />}
              onPress={() => router.push('/deleted')}
            />
          </View>
        </View>
      )}
    </Screen>
  );
}
