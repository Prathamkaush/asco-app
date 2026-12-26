import { useCatalog } from '../../hooks/catalog';
import { useState } from 'react';
import { Button, Card, Choice, Empty, Screen, Txt, useFeedback } from '../../components/ui';
import { AdminOnly } from '../../hooks/access';
import { useStore } from '../../stores/store';
import { service } from '../../services/local';
import { adminService } from '../../services/admin';
import { useT } from '../../locales/i18n';
export default function Deleted() {
  const s = useStore();
  const { moduleLabels } = useCatalog();
  const t = useT();
  const f = useFeedback();
  const [group, setGroup] = useState('All');
  const deleted = [
    ...s.db.employees
      .filter((e) => e.deletedAt)
      .map((e) => ({
        id: e.id,
        title: e.name,
        entity: 'employee' as const,
        group: 'Employees',
        date: e.deletedAt,
        reason: e.deletionReason,
      })),
    ...s.db.entries
      .filter((e) => e.deletedAt)
      .map((e) => ({
        id: e.id,
        title: e.title,
        entity: 'entry' as const,
        group: moduleLabels[e.module] || e.module,
        date: e.deletedAt,
        reason: e.deletionReason,
      })),
  ].filter((e) => group === 'All' || e.group === group);
  return (
    <AdminOnly>
      <Screen title="Deleted entries">
        <Choice
          values={['All', 'Employees', ...Object.values(moduleLabels)]}
          value={group}
          onChange={setGroup}
        />
        {deleted.map((e) => (
          <Card key={e.id}>
            <Txt muted>
              {t(e.group)} · {e.id}
            </Txt>
            <Txt title>{e.title}</Txt>
            <Txt muted>{e.date ? new Date(e.date).toLocaleString('en-IN') : ''}</Txt>
            {e.reason && <Txt muted>{e.reason}</Txt>}
            <Button
              secondary
              label="Restore"
              onPress={() =>
                void f.run(async () => {
                  if (e.entity === 'employee') await adminService.restore(e.id);
                  else await service.dispatch({ type: 'restore', entity: 'entry', id: e.id });
                }, 'Entry restored')
              }
            />
          </Card>
        ))}
        {!deleted.length && <Empty />}
      </Screen>
    </AdminOnly>
  );
}
