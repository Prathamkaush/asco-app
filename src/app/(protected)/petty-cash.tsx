import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  Button,
  Card,
  Choice,
  Empty,
  Field,
  Screen,
  Txt,
  styles,
  useFeedback,
} from '../../components/ui';
import { useStore } from '../../stores/store';
import { useUser } from '../../hooks/access';
import { canAccessProject, canAccessModule } from '../../domain/permissions';
import { money, paise, pettyBalance } from '../../domain/engine';
import { service } from '../../services/local';
import { useT } from '../../locales/i18n';
export default function PettyCash() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const s = useStore();
  const user = useUser()!;
  const t = useT();
  const f = useFeedback();
  const [chosenEmployee, setEmployeeId] = useState(user.id);
  const [amount, setAmount] = useState('');
  if (!canAccessModule(user, projectId, 'expense'))
    return (
      <Screen title="Access denied">
        <Empty text="Access denied" />
      </Screen>
    );
  const employees = s.db.employees.filter(
    (e) => !e.deletedAt && e.active && canAccessProject(e, projectId),
  );
  const employeeId =
    user.admin && employees.some((e) => e.id === chosenEmployee) ? chosenEmployee : user.id;
  const allocated = s.db.allocations
    .filter((a) => a.projectId === projectId && a.employeeId === employeeId)
    .reduce((n, a) => n + a.amount, 0);
  const balance = pettyBalance(s.db, projectId, employeeId);
  const entries = s.db.entries.filter(
    (e) =>
      !e.deletedAt &&
      e.module === 'expense' &&
      e.projectId === projectId &&
      e.pettyEmployee === employeeId &&
      e.status !== 'Rejected',
  );
  return (
    <Screen title="Petty cash" subtitle={s.db.projects.find((p) => p.id === projectId)?.name}>
      {user.admin && (
        <Choice
          label="Employee"
          values={employees.map((e) => `${e.id} · ${e.name}`)}
          value={`${employeeId} · ${s.db.employees.find((e) => e.id === employeeId)?.name}`}
          onChange={(v) => setEmployeeId(v.split(' · ')[0])}
        />
      )}
      <Card>
        <Txt title>{s.db.employees.find((e) => e.id === employeeId)?.name}</Txt>
        {[
          ['Allocated', allocated],
          ['Used', allocated - balance],
          ['Balance', balance],
        ].map(([label, value]) => (
          <View key={String(label)} style={[styles.row, { justifyContent: 'space-between' }]}>
            <Txt>{t(String(label))}</Txt>
            <Txt title>{money(Number(value))}</Txt>
          </View>
        ))}
      </Card>
      {user.admin && (
        <Card>
          <Field
            label="Amount (₹)"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <Button
            label="Allocate funds"
            onPress={() =>
              void f.run(async () => {
                await service.dispatch({
                  type: 'allocate',
                  projectId,
                  employeeId,
                  amount: paise(amount),
                });
                setAmount('');
              }, 'Saved successfully')
            }
          />
        </Card>
      )}
      <Txt title>{t('Change history')}</Txt>
      {s.db.allocations
        .filter((a) => a.projectId === projectId && a.employeeId === employeeId)
        .map((a) => (
          <Card key={a.id}>
            <Txt title>+ {money(a.amount)}</Txt>
            <Txt muted>
              {t('Allocated')} · {new Date(a.date).toLocaleDateString('en-IN')}
            </Txt>
          </Card>
        ))}
      {entries.map((e) => (
        <Card key={e.id}>
          <Txt title>− {money(e.amount)}</Txt>
          <Txt>{e.title}</Txt>
          <Txt muted>
            {e.date} · {t(e.status)}
          </Txt>
        </Card>
      ))}
    </Screen>
  );
}
