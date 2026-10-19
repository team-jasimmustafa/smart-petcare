import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, ConfirmModal, DateTimeField, formatLocalDateTime, KeyboardScreen, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { makeId } from '../../services';
import type { Reminder, ReminderKind } from '../../types';
import { capitalize, formatDate } from './OwnerTabs';
import { Choice, healthStyles, LabeledInput, PetSelector, validDate } from './HealthUI';

type ListProps = NativeStackScreenProps<OwnerStackParamList, 'Reminders'>;
type DetailProps = NativeStackScreenProps<OwnerStackParamList, 'ReminderDetails'>;
type FormProps = NativeStackScreenProps<OwnerStackParamList, 'AddReminder'>;
type Filter = 'active' | 'completed' | 'all';
const kinds: ReminderKind[] = ['vaccination', 'medication', 'appointment', 'grooming', 'feeding', 'other'];
const repeats = ['none', 'daily', 'weekly', 'monthly', 'yearly'] as const;

export function RemindersScreen({ route, navigation }: ListProps) {
  const { user } = useAuth();
  const { data, isLoading, saveReminder } = useData();
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const [petId, setPetId] = useState(
    pets.some((item) => item.id === route.params.petId) ? route.params.petId : pets[0]?.id,
  );
  const selectedPetId = petId ?? pets[0]?.id;
  const [filter, setFilter] = useState<Filter>('active');
  const reminders = (data?.reminders.filter((item) => (!selectedPetId || item.petId === selectedPetId) && (filter === 'all' || (filter === 'completed' ? item.completedAt : !item.completedAt))) ?? []).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading reminders" /></Screen>;
  if (!pets.length) return <Screen scroll={false} safeTop={false}><StateView title="Add a pet first" actionLabel="Add Pet" onAction={() => navigation.navigate('AddPet')} /></Screen>;
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View style={healthStyles.between}><View><Text style={healthStyles.title}>Reminders</Text><Text style={healthStyles.subtitle}>Never miss important pet care.</Text></View></View><PetSelector pets={pets} value={selectedPetId} onChange={setPetId} /><SegmentedControl options={[{ label: 'Active', value: 'active' }, { label: 'Done', value: 'completed' }, { label: 'All', value: 'all' }]} value={filter} onChange={setFilter} />{reminders.length ? reminders.map((item) => <Card key={item.id} onPress={() => navigation.navigate('ReminderDetails', { reminderId: item.id })} style={healthStyles.cardGap}><View style={healthStyles.between}><Text style={healthStyles.cardTitle}>{item.title}</Text><Badge label={item.completedAt ? 'Done' : isOverdue(item) ? 'Overdue' : capitalize(item.kind)} tone={item.completedAt ? 'success' : isOverdue(item) ? 'error' : 'primary'} /></View><Text style={healthStyles.meta}>Due {formatDate(item.dueAt)}{item.repeat ? ` · Repeats ${item.repeat}` : ''}</Text>{!item.completedAt ? <Pressable accessibilityRole="button" onPress={() => void saveReminder({ ...item, completedAt: new Date().toISOString() })}><Text style={healthStyles.link}>Mark complete</Text></Pressable> : null}</Card>) : <StateView title={`No ${filter} reminders`} message="Create a reminder for medication, feeding, grooming and more." icon="alarm-outline" />}<PrimaryButton title="Add Reminder" onPress={() => navigation.navigate('AddReminder', { petId: selectedPetId })} /></Screen>;
}

export function ReminderDetailsScreen({ route, navigation }: DetailProps) {
  const { user } = useAuth();
  const { data, isLoading, saveReminder, removeReminder } = useData();
  const petIds = new Set(data?.pets.filter((value) => value.ownerId === user?.id).map((value) => value.id));
  const item = data?.reminders.find((value) =>
    value.id === route.params.reminderId && petIds.has(value.petId));
  const pet = data?.pets.find((value) => value.id === item?.petId && value.ownerId === user?.id);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading reminder" /></Screen>;
  if (!item || !pet) return <Screen scroll={false} safeTop={false}><StateView title="Reminder not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  const remove = async () => { setDeleting(true); try { await removeReminder(item.id); navigation.goBack(); } finally { setDeleting(false); } };
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View style={healthStyles.between}><Text style={healthStyles.title}>{item.title}</Text><Badge label={item.completedAt ? 'Completed' : isOverdue(item) ? 'Overdue' : 'Active'} tone={item.completedAt ? 'success' : isOverdue(item) ? 'error' : 'primary'} /></View><Card style={healthStyles.cardGap}><Text style={healthStyles.meta}>Pet</Text><Text style={healthStyles.cardTitle}>{pet.name}</Text><View style={healthStyles.divider} /><Text style={healthStyles.meta}>Type</Text><Text style={healthStyles.cardTitle}>{capitalize(item.kind)}</Text><View style={healthStyles.divider} /><Text style={healthStyles.meta}>Due</Text><Text style={healthStyles.cardTitle}>{formatDate(item.dueAt)}</Text><View style={healthStyles.divider} /><Text style={healthStyles.meta}>Repeat</Text><Text style={healthStyles.cardTitle}>{item.repeat ? capitalize(item.repeat) : 'Does not repeat'}</Text>{item.notes ? <><View style={healthStyles.divider} /><Text style={healthStyles.meta}>{item.notes}</Text></> : null}</Card>{!item.completedAt ? <PrimaryButton title="Mark Complete" onPress={() => void saveReminder({ ...item, completedAt: new Date().toISOString() })} /> : null}<PrimaryButton title="Edit Reminder" onPress={() => navigation.navigate('AddReminder', { petId: pet.id, reminderId: item.id })} /><Pressable onPress={() => setConfirming(true)}><Text style={[healthStyles.link, { textAlign: 'center' }]}>Delete reminder</Text></Pressable><ConfirmModal visible={confirming} destructive loading={deleting} title="Delete reminder?" message="This action cannot be undone." confirmLabel="Delete" onCancel={() => setConfirming(false)} onConfirm={() => void remove()} /></Screen>;
}

export function ReminderFormScreen({ route, navigation }: FormProps) {
  const { user } = useAuth();
  const { data, saveReminder } = useData();
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const petIds = new Set(pets.map((item) => item.id));
  const existing = data?.reminders.find((item) =>
    item.id === route.params.reminderId && petIds.has(item.petId));
  const [form, setForm] = useState({
    petId: existing?.petId ?? (petIds.has(route.params.petId ?? '') ? route.params.petId : pets[0]?.id) ?? '',
    kind: existing?.kind ?? 'other' as ReminderKind,
    title: existing?.title ?? '',
    dueAt: existing?.dueAt ? formatLocalDateTime(new Date(existing.dueAt)) : '',
    repeat: existing?.repeat ?? 'none' as typeof repeats[number],
    notes: existing?.notes ?? '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const errors = useMemo(() => ({ title: form.title.trim().length >= 3 ? '' : 'Enter at least 3 characters.', dueAt: validDate(form.dueAt) ? '' : 'Use YYYY-MM-DD or YYYY-MM-DDTHH:mm.', petId: petIds.has(form.petId) ? '' : 'Choose one of your pets.' }), [form, petIds]);
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    setSubmitted(true); setMessage('');
    if (Object.values(errors).some(Boolean)) return;
    setSaving(true);
    const value: Reminder = { id: existing?.id ?? makeId('reminder'), petId: form.petId, kind: form.kind, title: form.title.trim(), dueAt: new Date(form.dueAt).toISOString(), repeat: form.repeat === 'none' ? undefined : form.repeat, completedAt: existing?.completedAt, notes: form.notes.trim() || undefined };
    try {
      const saved = await saveReminder(value);
      setMessage('Reminder saved.');
      navigation.replace('ReminderDetails', { reminderId: saved.id });
    } catch {
      setMessage('Could not save the reminder.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <KeyboardScreen offset={72} contentContainerStyle={healthStyles.content}>
        <Text style={healthStyles.title}>{existing ? 'Edit' : 'Add'} Reminder</Text>
        <PetSelector pets={pets} value={form.petId} onChange={(value) => set('petId', value)} />
        {submitted && errors.petId ? <Text style={healthStyles.error}>{errors.petId}</Text> : null}
        <Choice label="Reminder type" values={kinds} value={form.kind} onChange={(kind) => setForm((c) => ({ ...c, kind }))} />
        <LabeledInput label="Title" value={form.title} onChangeText={(v) => set('title', v)} error={submitted ? errors.title : undefined} />
        <DateTimeField
          label="Due date and time"
          mode="datetime"
          value={form.dueAt}
          onChange={(v) => set('dueAt', v)}
          error={submitted ? errors.dueAt : undefined}
        />
        <Choice label="Repeat" values={repeats} value={form.repeat} onChange={(repeat) => setForm((c) => ({ ...c, repeat }))} />
        <LabeledInput label="Notes" value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
        {message ? <Text accessibilityRole="alert" style={message.startsWith('Could') ? healthStyles.error : healthStyles.success}>{message}</Text> : null}
        <PrimaryButton title="Save Reminder" loading={saving} onPress={() => void save()} />
    </KeyboardScreen>
  );
}

function isOverdue(item: Reminder) {
  return !item.completedAt && new Date(item.dueAt).getTime() < Date.now();
}
