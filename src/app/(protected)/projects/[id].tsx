import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Button,
  Card,
  Checkbox,
  Choice,
  Field,
  Screen,
  styles,
  useFeedback,
} from '../../../components/ui';
import { AdminOnly } from '../../../hooks/access';
import { useStore } from '../../../stores/store';
import { Project } from '../../../domain/models';
import { kolkataDay } from '../../../domain/permissions';
import { service } from '../../../services/local';
export default function ProjectForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStore();
  const f = useFeedback();
  const existing = s.db.projects.find((p) => p.id === id);
  const [value, setValue] = useState<Omit<Project, 'id'>>(
    existing || {
      name: '',
      location: '',
      description: '',
      start: kolkataDay(),
      end: `${new Date().getFullYear() + 1}-12-31`,
      status: 'Active',
    },
  );
  const [assigned, setAssigned] = useState(
    s.db.employees.filter((e) => existing && e.projects.includes(existing.id)).map((e) => e.id),
  );
  return (
    <AdminOnly>
      <Screen title={existing ? 'Edit project' : 'Add project'}>
        <Card>
          {(
            [
              ['name', 'Project name'],
              ['location', 'Location'],
              ['description', 'Description'],
              ['start', 'Start date'],
              ['end', 'Completion date'],
            ] as const
          ).map(([key, label]) => (
            <Field
              key={key}
              label={label}
              value={value[key]}
              onChangeText={(v) => setValue({ ...value, [key]: v })}
              placeholder={key === 'start' || key === 'end' ? 'YYYY-MM-DD' : ''}
              multiline={key === 'description'}
            />
          ))}
          <Choice
            label="Status"
            values={['Active', 'Completed', 'Archived']}
            value={value.status}
            onChange={(v) => setValue({ ...value, status: v as Project['status'] })}
          />
        </Card>
        <Card>
          <View style={styles.wrap}>
            {s.db.employees
              .filter((e) => !e.deletedAt)
              .map((e) => (
                <Checkbox
                  key={e.id}
                  label={e.name}
                  checked={assigned.includes(e.id)}
                  onChange={() =>
                    setAssigned(
                      assigned.includes(e.id)
                        ? assigned.filter((x) => x !== e.id)
                        : [...assigned, e.id],
                    )
                  }
                />
              ))}
          </View>
        </Card>
        <Button
          label="Save"
          onPress={() => {
            void f.run(async () => {
              if (value.status === 'Archived' && (await f.ask('Archived', 'Save')) === undefined)
                return;
              await service.dispatch({ type: 'project', id: existing?.id, value, assigned });
              router.back();
              f.notify('Saved successfully');
            });
          }}
        />
      </Screen>
    </AdminOnly>
  );
}
