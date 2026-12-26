import { useState } from 'react';
import { View } from 'react-native';
import { Card, Choice, Empty, Field, Screen, Txt, styles } from '../../components/ui';
import { AdminOnly } from '../../hooks/access';
import { useStore } from '../../stores/store';
import { useT } from '../../locales/i18n';
import { kolkataDay } from '../../domain/permissions';
export default function Audit() {
  const s = useStore();
  const t = useT();
  const [employee, setEmployee] = useState('All');
  const [project, setProject] = useState('All');
  const [action, setAction] = useState('All');
  const [date, setDate] = useState('');
  const logs = s.db.audit.filter(
    (a) =>
      (employee === 'All' || a.actorId === employee) &&
      (project === 'All' || a.projectId === project) &&
      (action === 'All' || a.action === action) &&
      (!date || kolkataDay(a.timestamp) === date),
  );
  return (
    <AdminOnly>
      <Screen title="Change history">
        <Card>
          <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
          <Choice
            label="Employee"
            values={['All', ...s.db.employees.map((e) => e.id)]}
            value={employee}
            onChange={setEmployee}
          />
          <Choice
            label="Project"
            values={['All', ...s.db.projects.map((p) => p.name)]}
            value={
              project === 'All' ? 'All' : s.db.projects.find((p) => p.id === project)?.name || 'All'
            }
            onChange={(v) => setProject(s.db.projects.find((p) => p.name === v)?.id || 'All')}
          />
          <Choice
            label="Action"
            values={['All', ...new Set(s.db.audit.map((a) => a.action))]}
            value={action}
            onChange={setAction}
          />
        </Card>
        {logs.map((a) => (
          <Card key={a.id}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Txt title>{t(a.action)}</Txt>
              <Txt muted>{a.actorName}</Txt>
            </View>
            <Txt>{a.description}</Txt>
            <Txt muted>
              {new Date(a.timestamp).toLocaleString(s.language === 'hi' ? 'hi-IN' : 'en-IN', {
                timeZone: 'Asia/Kolkata',
              })}
            </Txt>
            {a.projectId && (
              <Txt muted>{s.db.projects.find((p) => p.id === a.projectId)?.name}</Txt>
            )}
          </Card>
        ))}
        {!logs.length && <Empty />}
      </Screen>
    </AdminOnly>
  );
}
