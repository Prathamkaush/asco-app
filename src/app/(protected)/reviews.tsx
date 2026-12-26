import { ListSkeleton } from '../../components/ListSkeleton';
import { useCatalog } from '../../hooks/catalog';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AdminOnly, useUser } from '../../hooks/access';
import { usePagination } from '../../hooks/pagination';
import { Pagination } from '../../components/Pagination';
import { ReviewRow } from '../../components/ReviewRow';
import { Badge, Button, Choice, Field, Screen, Txt, colors, styles } from '../../components/ui';
import { Text } from '../../components/Typography';
import { useStore } from '../../stores/store';
import { useT } from '../../locales/i18n';
import {
  filterReviews,
  initialReviewFilters,
  pendingReviews,
  ReviewFilters,
  reviewFilterError,
} from '../../domain/reviews';

export default function Reviews() {
  return (
    <AdminOnly>
      <ReviewQueue />
    </AdminOnly>
  );
}
function ReviewQueue() {
  const db = useStore((s) => s.db);
  const ready = useStore((s) => s.workspaceReady);
  const { moduleDefinitions, moduleLabels } = useCatalog();
  const reviewModules = moduleDefinitions
    .filter((m) => m.actions.includes('approve'))
    .map((m) => m.key);
  const user = useUser();
  const t = useT();
  const [filters, setFilters] = useState<ReviewFilters>(initialReviewFilters);
  const [expanded, setExpanded] = useState(false);
  const change = (patch: Partial<ReviewFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));
  const pending = pendingReviews(db, user);
  const rows = filterReviews(db, user, filters);
  const result = usePagination(rows, JSON.stringify(filters));
  const error = reviewFilterError(filters);
  const projectOptions = db.projects.map((project) => ({
    id: project.id,
    label: `${project.id} · ${project.name}`,
  }));
  const creators = [...new Set(pending.map((entry) => entry.createdBy))];
  const employeeOptions = creators.map((id) => ({
    id,
    label: `${id} · ${db.employees.find((e) => e.id === id)?.name || id}`,
  }));
  const activeFilters = [
    filters.projectId !== 'all',
    filters.module !== 'all',
    filters.employeeId !== 'all',
    !!filters.from,
    !!filters.to,
  ].filter(Boolean).length;
  return (
    <Screen
      title="Pending reviews"
      subtitle="Open a record to approve or reject it"
      scrollRef={result.scrollRef}
    >
      <View style={styles.section}>
        <Txt title>{t('NEEDS REVIEW')}</Txt>
        <Badge text={`${pending.length} ${t('Waiting')}`} />
      </View>
      <Field
        label="Search reviews"
        placeholder={t('Title, ID, vendor, project or employee')}
        value={filters.search}
        onChangeText={(search) => change({ search })}
      />
      <View style={[styles.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Button
          secondary
          label={expanded ? 'Hide filters' : 'Filters'}
          onPress={() => setExpanded(!expanded)}
        />
        {!!activeFilters && <Badge text={`${activeFilters} ${t('Active filters')}`} />}
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilters(initialReviewFilters)}
          style={{ minHeight: 48, minWidth: 80, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={[styles.text, { color: colors.blue }]}>{t('Reset filters')}</Text>
        </Pressable>
      </View>
      {expanded && (
        <View
          style={{
            gap: 24,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: colors.border,
            paddingVertical: 16,
          }}
        >
          <Choice
            label="Project"
            values={['All', ...projectOptions.map((p) => p.label)]}
            value={projectOptions.find((p) => p.id === filters.projectId)?.label || 'All'}
            onChange={(label) =>
              change({ projectId: projectOptions.find((p) => p.label === label)?.id || 'all' })
            }
          />
          <Choice
            label="Record type"
            values={['All', ...reviewModules.map((module) => moduleLabels[module])]}
            value={filters.module === 'all' ? 'All' : moduleLabels[filters.module]}
            onChange={(label) =>
              change({
                module: reviewModules.find((module) => moduleLabels[module] === label) || 'all',
              })
            }
          />
          <Choice
            label="Submitted by"
            values={['All', ...employeeOptions.map((e) => e.label)]}
            value={employeeOptions.find((e) => e.id === filters.employeeId)?.label || 'All'}
            onChange={(label) =>
              change({ employeeId: employeeOptions.find((e) => e.label === label)?.id || 'all' })
            }
          />
          <Field
            label="Record date from"
            placeholder="YYYY-MM-DD"
            value={filters.from}
            onChangeText={(from) => change({ from })}
            autoCapitalize="none"
          />
          <Field
            label="Record date to"
            placeholder="YYYY-MM-DD"
            value={filters.to}
            onChangeText={(to) => change({ to })}
            autoCapitalize="none"
          />
        </View>
      )}
      <Choice
        label="Sort by submission"
        values={['Newest first', 'Oldest first']}
        value={filters.order === 'newest' ? 'Newest first' : 'Oldest first'}
        onChange={(order) => change({ order: order === 'Newest first' ? 'newest' : 'oldest' })}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ color: colors.red, lineHeight: 24 }}>
          {t(error)}
        </Text>
      )}
      {!ready ? (
        <ListSkeleton />
      ) : (
        <View style={styles.list} onLayout={result.onListLayout}>
          {result.items.map((entry) => (
            <ReviewRow key={entry.id} entry={entry} detail />
          ))}
          {!result.total && !error && (
            <View style={{ padding: 24 }}>
              <Txt muted>
                {t(pending.length ? 'No reviews match these filters.' : 'No reviews waiting')}
              </Txt>
            </View>
          )}
        </View>
      )}
      {ready && <Pagination {...result} />}
    </Screen>
  );
}
