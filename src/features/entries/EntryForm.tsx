import { useCatalog } from '../../hooks/catalog';
import { useState } from 'react';
import { View } from 'react-native';
import { AttachmentImage } from '../../components/AttachmentImage';
import { Text } from '../../components/Typography';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Card,
  Checkbox,
  Choice,
  Field,
  Screen,
  Txt,
  colors,
  styles,
  useFeedback,
} from '../../components/ui';
import { Attachment, Entry, EntryInput, Module } from '../../domain/models';
import { emptyEntry } from '../../data/seed';
import { useStore } from '../../stores/store';
import { useUser } from '../../hooks/access';
import {
  canAccessDocumentFolder,
  canAccessDrawingCategory,
  canPerformAction,
} from '../../domain/permissions';
import { money, paise } from '../../domain/engine';
import { service } from '../../services/local';
import { chooseFile, choosePhoto, takePhoto } from '../../services/files';
import { useT } from '../../locales/i18n';
const schema = z.object({
  title: z.string().trim().min(3, 'Enter at least 3 characters'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD for dates'),
});
const dprFields = [
  ['tomorrow', 'Work planned for tomorrow'],
  ['skilled', 'Skilled labour'],
  ['unskilled', 'Unskilled labour'],
  ['equipment', 'Equipment used'],
  ['consumed', 'Material consumed'],
  ['issues', 'Issues / delays'],
  ['remarks', 'Remarks'],
] as const;
export function EntryForm({
  projectId,
  module: m,
  existing,
}: {
  projectId: string;
  module: Module;
  existing?: Entry;
}) {
  const s = useStore();
  const { folders, categories, moduleLabels } = useCatalog();
  const user = useUser()!;
  const t = useT();
  const f = useFeedback();
  const allowed =
    m === 'documents'
      ? folders.filter((x) => canAccessDocumentFolder(user, projectId, x))
      : categories.filter((x) => canAccessDrawingCategory(user, projectId, x));
  const [value, setValue] = useState<EntryInput>(() => {
    const fields: Record<string, string> = {};
    if (m === 'dpr') Object.assign(fields, { weather: 'Clear', skilled: '0', unskilled: '0' });
    if (m === 'indent')
      Object.assign(fields, {
        priority: 'Normal',
        unit: 'bags',
        required: emptyEntry(m, projectId).date,
      });
    return (
      existing || {
        ...emptyEntry(m, projectId),
        category: m === 'documents' || m === 'drawings' ? allowed[0] || '' : 'Material',
        fields,
      }
    );
  });
  const [amount, setAmount] = useState(existing?.amount ? String(existing.amount / 100) : '');
  const [rate, setRate] = useState(existing?.rate ? String(existing.rate / 100) : '');
  const [quantity, setQuantity] = useState(existing?.quantity ? String(existing.quantity) : '');
  const [busy, setBusy] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { title: existing?.title || '', date: existing?.date || value.date },
  });
  const field = (key: string, text: string) =>
    setValue((v) => ({ ...v, fields: { ...v.fields, [key]: text } }));
  const setAttachment = async () => {
    const a = await chooseFile();
    if (a) setValue((v) => ({ ...v, attachment: a }));
  };
  const addPhoto = async () => {
    const a = await choosePhoto();
    if (a) setValue((v) => ({ ...v, photos: [...v.photos, a] }));
  };
  const capture = async () => {
    const photo = await takePhoto();
    if (photo)
      setValue((v) =>
        m === 'dpr' || m === 'indent'
          ? { ...v, photos: [...v.photos, photo] }
          : { ...v, attachment: photo },
      );
  };
  const permitted = canPerformAction(
    user,
    projectId,
    m,
    existing ? 'edit' : m === 'documents' || m === 'drawings' ? 'upload' : 'add',
  );
  const save = handleSubmit(async (v) => {
    setBusy(true);
    await f.run(async () => {
      await service.dispatch({
        type: 'save',
        id: existing?.id,
        value: {
          ...value,
          ...v,
          amount: m === 'expense' ? paise(amount) : value.amount,
          rate: m === 'indent' ? paise(rate) : value.rate,
          quantity: m === 'indent' ? Number(quantity) : value.quantity,
        },
      });
      router.back();
    }, 'Saved successfully');
    setBusy(false);
  });
  if (!permitted)
    return (
      <Screen title="Access denied">
        <Txt>{t('Access denied')}</Txt>
      </Screen>
    );
  return (
    <Screen
      title={
        existing
          ? 'Edit'
          : (
              {
                expense: 'Add expense',
                dpr: 'New DPR',
                indent: 'Raise indent',
                documents: 'Upload document',
                drawings: 'Upload drawing',
              } as Record<string, string>
            )[m] || 'Add record'
      }
      subtitle={`${s.db.projects.find((p) => p.id === projectId)?.name} · ${t(moduleLabels[m])}`}
    >
      <Card>
        <Controller
          control={control}
          name="date"
          render={({ field: f }) => (
            <Field
              label="Date"
              value={f.value}
              onChangeText={f.onChange}
              placeholder="YYYY-MM-DD"
              error={errors.date?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="title"
          render={({ field: f }) => (
            <Field
              label={
                m === 'dpr' ? 'Work completed today' : m === 'indent' ? 'Material name' : 'Title'
              }
              value={f.value}
              onChangeText={f.onChange}
              multiline={m === 'dpr'}
              error={errors.title?.message}
            />
          )}
        />
        <Field
          label="Description"
          value={value.description}
          onChangeText={(description) => setValue((v) => ({ ...v, description }))}
          multiline
        />
        {m === 'expense' && (
          <>
            <Field
              label="Amount (₹)"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
            <Choice
              label="Category"
              values={[
                'Material',
                'Labour',
                'Transport',
                'Equipment',
                'Fuel',
                'Site expenses',
                'Miscellaneous',
              ]}
              value={value.category}
              onChange={(category) => setValue((v) => ({ ...v, category }))}
            />
            <Choice
              label="Payment method"
              values={['Cash', 'UPI', 'Bank transfer', 'Cheque']}
              value={value.payment}
              onChange={(payment) => setValue((v) => ({ ...v, payment }))}
            />
            <Field
              label="Vendor / payee"
              value={value.vendor}
              onChangeText={(vendor) => setValue((v) => ({ ...v, vendor }))}
            />
            <Checkbox
              label="Funded from petty cash"
              checked={!!value.pettyEmployee}
              onChange={() =>
                setValue((v) => ({ ...v, pettyEmployee: v.pettyEmployee ? undefined : user.id }))
              }
            />
            {user.admin && value.pettyEmployee && (
              <Choice
                label="Employee"
                values={s.db.employees
                  .filter((e) => !e.deletedAt && e.active && e.projects.includes(projectId))
                  .map((e) => e.id)}
                value={value.pettyEmployee}
                onChange={(pettyEmployee) => setValue((v) => ({ ...v, pettyEmployee }))}
              />
            )}
          </>
        )}
        {m === 'dpr' && (
          <>
            <Choice
              label="Weather"
              values={['Clear', 'Cloudy', 'Rain', 'Hot']}
              value={value.fields.weather || 'Clear'}
              onChange={(v) => field('weather', v)}
            />
            {dprFields.map(([key, label]) => (
              <Field
                key={key}
                label={label}
                value={value.fields[key] || ''}
                onChangeText={(v) => field(key, v)}
                keyboardType={key === 'skilled' || key === 'unskilled' ? 'number-pad' : 'default'}
                multiline={!['skilled', 'unskilled'].includes(key)}
              />
            ))}
          </>
        )}
        {m === 'indent' && (
          <>
            <Field
              label="Specification"
              value={value.fields.specification || ''}
              onChangeText={(v) => field('specification', v)}
            />
            <View style={styles.row}>
              <View style={styles.grow}>
                <Field
                  label="Quantity"
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.grow}>
                <Field
                  label="Unit"
                  value={value.fields.unit || ''}
                  onChangeText={(v) => field('unit', v)}
                />
              </View>
            </View>
            <Field
              label="Estimated rate (₹)"
              value={rate}
              onChangeText={setRate}
              keyboardType="decimal-pad"
            />
            <Txt title>
              {t('Estimated total')}:{' '}
              {money(Math.round((Number(rate) || 0) * (Number(quantity) || 0) * 100))}
            </Txt>
            <Field
              label="Required date"
              value={value.fields.required || ''}
              onChangeText={(v) => field('required', v)}
              placeholder="YYYY-MM-DD"
            />
            <Field
              label="Vendor / payee"
              value={value.vendor}
              onChangeText={(vendor) => setValue((v) => ({ ...v, vendor }))}
            />
            <Choice
              label="Priority"
              values={['Normal', 'High', 'Urgent']}
              value={value.fields.priority || 'Normal'}
              onChange={(v) => field('priority', v)}
            />
          </>
        )}
        {(m === 'documents' || m === 'drawings') && (
          <>
            <Choice
              label={m === 'documents' ? 'Folder' : 'Category'}
              values={allowed}
              value={value.category}
              onChange={(category) => setValue((v) => ({ ...v, category }))}
            />
            {m === 'drawings' && (
              <>
                <Field
                  label="Drawing number"
                  value={value.number}
                  onChangeText={(number) => setValue((v) => ({ ...v, number }))}
                />
                <Checkbox
                  label="Good for Construction"
                  checked={value.gfc}
                  onChange={() => setValue((v) => ({ ...v, gfc: !v.gfc }))}
                />
              </>
            )}
          </>
        )}
        {m !== 'dpr' && m !== 'indent' && (
          <>
            <Button secondary label="Choose file" onPress={() => void f.run(setAttachment)} />
            {(m === 'expense' || m === 'documents') && (
              <Button secondary label="Take invoice photo" onPress={() => void f.run(capture)} />
            )}
            {value.attachment && (
              <Txt muted>
                {value.attachment.name} · {Math.round(value.attachment.size / 1024)} KB
              </Txt>
            )}
          </>
        )}
        {(m === 'dpr' || m === 'indent') && (
          <>
            <Txt title>{t('Site photographs')}</Txt>
            <Button secondary label="Attach photo" onPress={() => void f.run(addPhoto)} />
            <Button secondary label="Take photo" onPress={() => void f.run(capture)} />
            {value.photos.map((p: Attachment, i) => (
              <View key={p.uri} style={{ gap: 6 }}>
                <AttachmentImage attachment={p} style={{ height: 150, borderRadius: 6 }} />
                <Button
                  secondary
                  label="Delete"
                  onPress={() =>
                    setValue((v) => ({ ...v, photos: v.photos.filter((_, index) => index !== i) }))
                  }
                />
              </View>
            ))}
          </>
        )}
        <Text style={{ color: colors.muted, lineHeight: 22 }}>
          {t('Changes are saved to the shared workspace. A server connection is required.')}
        </Text>
      </Card>
      <Button label="Save" busy={busy} onPress={() => void save()} />
    </Screen>
  );
}
