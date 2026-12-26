import { useCatalog } from '../../../../../hooks/catalog';
import { useState } from 'react';
import { View } from 'react-native';
import { AttachmentImage } from '../../../../../components/AttachmentImage';
import { Text } from '../../../../../components/Typography';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Empty,
  Field,
  Screen,
  Txt,
  styles,
  useFeedback,
} from '../../../../../components/ui';
import { EntryForm } from '../../../../../features/entries/EntryForm';
import { Module } from '../../../../../domain/models';
import { useStore } from '../../../../../stores/store';
import { useUser } from '../../../../../hooks/access';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canAccessModule,
  canPerformAction,
  sameDay,
} from '../../../../../domain/permissions';
import { money, paise } from '../../../../../domain/engine';
import { service } from '../../../../../services/local';
import {
  chooseFile,
  choosePhoto,
  exportDpr,
  openAttachment,
  openEntryFile,
} from '../../../../../services/files';
import { useT } from '../../../../../locales/i18n';
const fieldLabels: Record<string, string> = {
  tomorrow: 'Work planned for tomorrow',
  skilled: 'Skilled labour',
  unskilled: 'Unskilled labour',
  weather: 'Weather',
  equipment: 'Equipment used',
  consumed: 'Material consumed',
  issues: 'Issues / delays',
  remarks: 'Remarks',
  specification: 'Specification',
  required: 'Required date',
  priority: 'Priority',
  unit: 'Unit',
};
export default function EntryDetail() {
  const {
    projectId,
    module: m,
    id,
    edit,
  } = useLocalSearchParams<{ projectId: string; module: Module; id: string; edit?: string }>();
  const s = useStore();
  const { modules, moduleLabels } = useCatalog();
  const user = useUser()!;
  const t = useT();
  const f = useFeedback();
  const [quantity, setQuantity] = useState('');
  const [amount, setAmount] = useState('');
  const [vendor, setVendor] = useState('');
  const [gfc, setGfc] = useState(false);
  if (!modules.includes(m) || !canAccessModule(user, projectId, m))
    return (
      <Screen title="Access denied">
        <Empty text="Access denied" />
      </Screen>
    );
  if (id === 'new') return <EntryForm projectId={projectId} module={m} />;
  const e = s.db.entries.find(
    (x) => x.id === id && x.module === m && x.projectId === projectId && !x.deletedAt,
  );
  if (
    !e ||
    (m === 'documents' && !canAccessDocumentFolder(user, projectId, e.category)) ||
    (m === 'drawings' && !canAccessDrawingCategory(user, projectId, e.category))
  )
    return (
      <Screen title="Access denied">
        <Empty text="Access denied" />
      </Screen>
    );
  if (edit === '1') return <EntryForm projectId={projectId} module={m} existing={e} />;
  const can = (a: Parameters<typeof canPerformAction>[3]) =>
    canPerformAction(user, projectId, m, a);
  const dispatch = (c: Parameters<typeof service.dispatch>[0]) =>
    void f.run(() => service.dispatch(c), 'Saved successfully');
  const review = (reject = false) => {
    if (reject)
      void f.ask('Reject', undefined, 'Rejection reason').then((reason) => {
        if (reason !== undefined) dispatch({ type: 'approve', id, reject: reason });
      });
    else dispatch({ type: 'approve', id });
  };
  return (
    <Screen title={moduleLabels[m]} subtitle={s.db.projects.find((p) => p.id === projectId)?.name}>
      <Card>
        <Txt muted>
          {e.id} · {e.date}
        </Txt>
        <Text style={styles.h1}>
          {e.number ? `${e.number} · ` : ''}
          {e.title}
        </Text>
        <Badge text={e.status} />
        {m === 'expense' && (
          <>
            <Text style={styles.h1}>{money(e.amount)}</Text>
            <Txt>
              {t(e.category)} · {t(e.payment)}
            </Txt>
            <Txt muted>{e.vendor}</Txt>
            {e.pettyEmployee && (
              <Txt muted>
                {t('Petty cash')}: {s.db.employees.find((x) => x.id === e.pettyEmployee)?.name}
              </Txt>
            )}
          </>
        )}
        {!!e.description && <Txt>{e.description}</Txt>}
        {Object.entries(e.fields)
          .filter(([k]) => k !== 'sample')
          .map(([k, v]) => (
            <View key={k} style={{ gap: 3 }}>
              <Txt muted>{t(fieldLabels[k] || k)}</Txt>
              <Txt>{(['weather', 'priority'].includes(k) ? t(v) : v) || '—'}</Txt>
            </View>
          ))}
        {m === 'indent' && (
          <>
            <Txt title>
              {e.quantity} {e.fields.unit} · {money(Math.round(e.quantity * e.rate))}
            </Txt>
            <Txt muted>
              {t('Received quantity')}: {e.received} / {e.quantity}
            </Txt>
            <Txt muted>
              {t('Vendor / payee')}: {e.vendor || '—'}
            </Txt>
          </>
        )}
        {m === 'drawings' && (
          <>
            <Txt title>
              R{e.revision} · {t(e.category)}
            </Txt>
            {e.gfc && <Badge text="Good for Construction" />}
            {e.fields.sample === 'true' && (
              <Txt muted>{t('Sample drawing • not for construction')}</Txt>
            )}
          </>
        )}
        {e.rejectionReason && (
          <Txt>
            {t('Rejection reason')}: {e.rejectionReason}
          </Txt>
        )}
        <Txt muted>
          {s.db.employees.find((x) => x.id === e.createdBy)?.name} ·{' '}
          {new Date(e.createdAt).toLocaleString(s.language === 'hi' ? 'hi-IN' : 'en-IN', {
            timeZone: 'Asia/Kolkata',
          })}
        </Txt>
        {e.approvedBy && (
          <Txt muted>
            {t(e.status)} · {s.db.employees.find((x) => x.id === e.approvedBy)?.name}
          </Txt>
        )}
      </Card>
      {e.status === 'Waiting' && can('approve') && (
        <View style={styles.row}>
          <View style={styles.grow}>
            <Button label="Approve" onPress={() => review()} />
          </View>
          <View style={styles.grow}>
            <Button secondary label="Reject" onPress={() => review(true)} />
          </View>
        </View>
      )}
      {m === 'indent' && (
        <>
          {e.status === 'Approved' && user.admin && (
            <Card>
              <Field
                label="Vendor / payee"
                value={vendor}
                onChangeText={setVendor}
                placeholder={e.vendor}
              />
              <Button
                label="Record order"
                onPress={() => dispatch({ type: 'order', id, vendor: vendor || e.vendor })}
              />
            </Card>
          )}
          {['Ordered', 'Partially received'].includes(e.status) && can('receive') && (
            <Card>
              <Field
                label="Received quantity"
                keyboardType="decimal-pad"
                value={quantity}
                onChangeText={setQuantity}
                placeholder={`${e.quantity - e.received}`}
              />
              <Button
                label="Record receipt"
                onPress={() => {
                  void f.run(async () => {
                    const q = Number(quantity);
                    if (!(q > 0 && q <= e.quantity - e.received))
                      throw new Error(
                        'Quantity must be positive and cannot exceed outstanding quantity',
                      );
                    const photo = await choosePhoto();
                    await service.dispatch({ type: 'receive', id, quantity: q, attachment: photo });
                    setQuantity('');
                  }, 'Saved successfully');
                }}
              />
            </Card>
          )}
          {e.status === 'Received' && !e.linkedExpenseId && user.admin && (
            <Card>
              <Field
                label="Actual purchase amount (₹)"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={setAmount}
              />
              <Button
                label="Generate linked expense"
                onPress={() =>
                  void f.run(
                    () => service.dispatch({ type: 'purchase', id, amount: paise(amount) }),
                    'Saved successfully',
                  )
                }
              />
            </Card>
          )}
          {e.linkedExpenseId && canPerformAction(user, projectId, 'expense', 'view') && (
            <Button
              secondary
              label="Linked expense"
              onPress={() => router.push(`/project/${projectId}/expense/${e.linkedExpenseId}`)}
            />
          )}
        </>
      )}
      {m.startsWith('custom-') && e.attachment && (
        <>
          <Button secondary label="Open file" onPress={() => void f.run(() => openEntryFile(id))} />
          {can('share') && (
            <Button
              secondary
              label="Share / Download"
              onPress={() => void f.run(() => openEntryFile(id, true))}
            />
          )}
        </>
      )}
      {m === 'dpr' && can('share') && (
        <Button
          secondary={e.status === 'Waiting' && can('approve')}
          label="Share / Download"
          onPress={() => void f.run(() => exportDpr(id))}
        />
      )}
      {(m === 'documents' || m === 'drawings') && (
        <>
          <Button
            secondary={m === 'drawings' && can('upload')}
            label="Open file"
            onPress={() => void f.run(() => openEntryFile(id))}
          />
          {can('share') && (
            <Button
              secondary
              label="Share / Download"
              onPress={() => void f.run(() => openEntryFile(id, true))}
            />
          )}
          {m === 'drawings' && (
            <>
              <Card>
                <Txt title>{t('Revision history')}</Txt>
                {e.revisions.map((r) => (
                  <Button
                    key={r.revision}
                    label={`R${r.revision} · ${t('Open file')}`}
                    secondary
                    onPress={() => void f.run(() => openEntryFile(id, false, r.revision))}
                  />
                ))}
                {!e.revisions.length && <Txt muted>—</Txt>}
              </Card>
              {can('upload') && (
                <Card>
                  <Checkbox
                    label="Good for Construction"
                    checked={gfc}
                    onChange={() => setGfc(!gfc)}
                  />
                  <Button
                    label="New revision"
                    onPress={() =>
                      void f.run(async () => {
                        const attachment = await chooseFile();
                        if (attachment) {
                          await service.dispatch({ type: 'revision', id, attachment, gfc });
                          f.notify('Saved successfully');
                        }
                      })
                    }
                  />
                </Card>
              )}
            </>
          )}
        </>
      )}
      {e.attachment && m !== 'documents' && m !== 'drawings' && (
        <Button
          secondary
          label="Open file"
          onPress={() => void f.run(() => openAttachment(e.attachment!))}
        />
      )}
      {e.photos.map((p, index) => (
        <Card key={`${p.uri}-${index}`}>
          <AttachmentImage attachment={p} style={{ width: '100%', height: 220, borderRadius: 6 }} />
          <Txt muted>{p.name}</Txt>
        </Card>
      ))}
      {can('edit') && sameDay(e.createdAt) && e.status === 'Waiting' && !e.linkedIndentId && (
        <Button
          secondary
          label="Edit"
          onPress={() =>
            router.push({
              pathname: '/project/[projectId]/[module]/[id]',
              params: { projectId, module: m, id, edit: '1' },
            })
          }
        />
      )}
      {can('delete') && (
        <Button
          danger
          label="Delete"
          onPress={() => {
            void f
              .ask(
                'Delete entry?',
                'You can restore this entry from Deleted entries.',
                'Deletion reason',
              )
              .then((reason) => {
                if (reason !== undefined)
                  void f.run(async () => {
                    await service.dispatch({ type: 'delete', entity: 'entry', id, reason });
                    router.back();
                  }, 'Entry deleted');
              });
          }}
        />
      )}
    </Screen>
  );
}
