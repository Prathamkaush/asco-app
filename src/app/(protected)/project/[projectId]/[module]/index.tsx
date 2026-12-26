import { useCatalog } from '../../../../../hooks/catalog';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../../../../../components/Typography';
import { router, useLocalSearchParams } from 'expo-router';
import { FileText, Folder } from 'lucide-react-native';
import {
  Badge,
  Button,
  Card,
  Choice,
  Empty,
  Field,
  NavCard,
  Screen,
  Txt,
  colors,
  styles,
  useFeedback,
} from '../../../../../components/ui';
import { Module } from '../../../../../domain/models';
import { useStore } from '../../../../../stores/store';
import { useUser } from '../../../../../hooks/access';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canAccessModule,
  canPerformAction,
} from '../../../../../domain/permissions';
import { money, pettyBalance, totals } from '../../../../../domain/engine';
import { entryAmount, exportExpenses } from '../../../../../services/files';
import { useT } from '../../../../../locales/i18n';
export default function ModuleList() {
  const params = useLocalSearchParams<{ projectId: string; module: Module }>();
  const projectId = params.projectId,
    m = params.module;
  const s = useStore();
  const { modules, folders, categories, moduleLabels } = useCatalog();
  const user = useUser()!;
  const t = useT();
  const feedback = useFeedback();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [category, setCategory] = useState('All');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const project = s.db.projects.find((p) => p.id === projectId);
  if (!modules.includes(m) || !project || !canAccessModule(user, projectId, m))
    return (
      <Screen title="Access denied">
        <Empty text="Access denied" />
      </Screen>
    );
  const entries = s.db.entries.filter(
    (e) =>
      !e.deletedAt &&
      e.projectId === projectId &&
      e.module === m &&
      (m !== 'documents' || canAccessDocumentFolder(user, projectId, e.category)) &&
      (m !== 'drawings' || canAccessDrawingCategory(user, projectId, e.category)),
  );
  const visible = entries.filter(
    (e) =>
      `${e.title} ${e.vendor} ${e.number}`.toLowerCase().includes(search.toLowerCase()) &&
      (status === 'All' || e.status === status) &&
      (category === 'All' || e.category === category) &&
      (!from || e.date >= from) &&
      (!to || e.date <= to),
  );
  const month = entries.filter(
    (e) =>
      e.date.slice(0, 7) ===
      new Date()
        .toLocaleDateString('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
        })
        .slice(0, 7),
  );
  const sum = totals(month);
  const catValues =
    m === 'documents'
      ? folders.filter((x) => canAccessDocumentFolder(user, projectId, x))
      : m === 'drawings'
        ? categories.filter((x) => canAccessDrawingCategory(user, projectId, x))
        : [
            'Material',
            'Labour',
            'Transport',
            'Equipment',
            'Fuel',
            'Site expenses',
            'Miscellaneous',
          ];
  const addLabel =
    (
      {
        expense: 'Add expense',
        dpr: 'New DPR',
        indent: 'Raise indent',
        documents: 'Upload document',
        drawings: 'Upload drawing',
      } as Record<string, string>
    )[m] || 'Add record';
  const newAction = m === 'documents' || m === 'drawings' ? 'upload' : 'add';
  return (
    <Screen title={moduleLabels[m]} subtitle={`${project.name} · ${project.location}`}>
      {m === 'expense' && (
        <>
          <View style={styles.hero}>
            <Text style={styles.eyebrow}>
              {t('Spent this month')} ·{' '}
              {new Date().toLocaleDateString(s.language === 'hi' ? 'hi-IN' : 'en-IN', {
                month: 'long',
              })}
            </Text>
            <Text style={styles.heroTitle}>{money(sum.total)}</Text>
            <View style={[styles.row, { marginTop: 8 }]}>
              <View style={styles.grow}>
                <Text style={styles.label}>{t('Approved amount')}</Text>
                <Text style={styles.h2}>{money(sum.approved)}</Text>
              </View>
              <View style={styles.grow}>
                <Text style={styles.label}>{t('Waiting amount')}</Text>
                <Text style={styles.h2}>{money(sum.waiting)}</Text>
              </View>
            </View>
          </View>
          <NavCard
            title="Petty cash"
            subtitle={`${money(pettyBalance(s.db, projectId, user.admin ? 'EMP-002' : user.id))} ${t('Balance')}`}
            onPress={() => router.push({ pathname: '/petty-cash', params: { projectId } })}
          />
        </>
      )}
      <View style={styles.wrap}>
        {canPerformAction(user, projectId, m, newAction) && project.status !== 'Archived' && (
          <View style={styles.grow}>
            <Button
              label={addLabel}
              onPress={() => router.push(`/project/${projectId}/${m}/new` as '/')}
            />
          </View>
        )}
        {m === 'expense' && canPerformAction(user, projectId, m, 'export') && (
          <Button
            secondary
            label="Export CSV"
            onPress={() => void feedback.run(() => exportExpenses(projectId, visible))}
          />
        )}
      </View>
      {m === 'documents' && category === 'All' && (
        <View style={styles.list}>
          {catValues.map((folder) => (
            <Card flat key={folder} onPress={() => setCategory(folder)}>
              <View style={styles.row}>
                <Folder size={24} color={colors.blue} />
                <View style={styles.grow}>
                  <Txt title>{t(folder)}</Txt>
                </View>
                <Txt muted>
                  {entries.filter((e) => e.category === folder).length} {t('files')}
                </Txt>
              </View>
            </Card>
          ))}
        </View>
      )}
      <View style={{ gap: 16 }}>
        <Field label="Search" value={search} onChangeText={setSearch} />
        <Button
          secondary
          label={showFilters ? 'Hide filters' : 'Filters'}
          onPress={() => setShowFilters(!showFilters)}
        />
        {showFilters && (
          <View
            style={{ gap: 16, paddingVertical: 16, borderTopWidth: 1, borderColor: colors.border }}
          >
            {m !== 'dpr' && m !== 'indent' && (
              <Choice
                label={m === 'documents' ? 'Folder' : 'Category'}
                values={['All', ...catValues]}
                value={category}
                onChange={setCategory}
              />
            )}
            {['expense', 'dpr', 'indent'].includes(m) && (
              <Choice
                label="Status"
                values={
                  m === 'indent'
                    ? [
                        'All',
                        'Waiting',
                        'Approved',
                        'Ordered',
                        'Partially received',
                        'Received',
                        'Rejected',
                      ]
                    : ['All', 'Waiting', 'Approved', 'Rejected']
                }
                value={status}
                onChange={setStatus}
              />
            )}
            <View style={[styles.row, { alignItems: 'flex-start' }]}>
              <View style={styles.grow}>
                <Field
                  label="From date"
                  value={from}
                  onChangeText={setFrom}
                  placeholder="YYYY-MM-DD"
                />
              </View>
              <View style={styles.grow}>
                <Field label="To date" value={to} onChangeText={setTo} placeholder="YYYY-MM-DD" />
              </View>
            </View>
            {!!(search || from || to || category !== 'All' || status !== 'All') && (
              <Button
                secondary
                label="Clear filters"
                onPress={() => {
                  setSearch('');
                  setFrom('');
                  setTo('');
                  setCategory('All');
                  setStatus('All');
                }}
              />
            )}
          </View>
        )}
      </View>
      <View style={styles.section}>
        <Text style={styles.eyebrow}>{t('Records')}</Text>
        <Text style={styles.muted}>{String(visible.length).padStart(2, '0')}</Text>
      </View>
      <View style={styles.list}>
        {visible.map((e) => (
          <Card
            flat
            key={e.id}
            onPress={() => router.push(`/project/${projectId}/${m}/${e.id}` as '/')}
          >
            <View style={[styles.row, { alignItems: 'flex-start' }]}>
              {(m === 'documents' || m === 'drawings') && (
                <View style={styles.icon}>
                  <FileText color={colors.blue} size={21} />
                </View>
              )}
              <View style={styles.grow}>
                <Txt title>
                  {e.number ? `${e.number} · ` : ''}
                  {e.title}
                </Txt>
              </View>
              {!!entryAmount(e) && (
                <Text style={[styles.h2, { fontSize: 16 }]}>{entryAmount(e)}</Text>
              )}
            </View>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Txt muted>
                {e.date} · {s.db.employees.find((x) => x.id === e.createdBy)?.name}
              </Txt>
              <Badge text={e.status} />
            </View>
            {m === 'expense' && (
              <Txt muted>
                {t(e.payment)} · {e.vendor} · {t(e.category)}
              </Txt>
            )}
            {m === 'dpr' && (
              <>
                <Txt muted>
                  {t('Skilled labour')}: {e.fields.skilled} · {t('Unskilled labour')}:{' '}
                  {e.fields.unskilled}
                </Txt>
                <Txt muted>
                  {t('Issues / delays')}: {e.fields.issues || '—'}
                </Txt>
              </>
            )}
            {m === 'indent' && (
              <>
                <Txt muted>
                  {t('Required date')}: {e.fields.required} · {t(e.fields.priority)}
                </Txt>
                <View style={styles.row}>
                  {['Raised', 'Approved', 'Order', 'Received'].map((label, i) => {
                    const step = [
                      'Waiting',
                      'Approved',
                      'Ordered',
                      'Partially received',
                      'Received',
                    ].indexOf(e.status);
                    return (
                      <View key={label} style={styles.grow}>
                        <View
                          style={{
                            height: 2,
                            borderRadius: 4,
                            backgroundColor:
                              i <= (step === 4 ? 3 : step === 3 ? 2 : step)
                                ? colors.blue
                                : colors.border,
                            marginBottom: 5,
                          }}
                        />
                        <Text style={{ fontSize: 10, color: colors.muted }}>{t(label)}</Text>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
            {m === 'drawings' && (
              <>
                <Txt muted>
                  {t(e.category)} · R{e.revision} · {e.attachment?.name || 'PDF'}
                </Txt>
                {e.gfc && <Badge text="Good for Construction" />}
              </>
            )}
          </Card>
        ))}
        {!visible.length && <Empty />}
      </View>
    </Screen>
  );
}
