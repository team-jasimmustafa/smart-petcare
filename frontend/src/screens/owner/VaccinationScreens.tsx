import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, DateTimeField, formatLocalDate, KeyboardScreen, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { makeId } from '../../services';
import type { Vaccination } from '../../types';
import { colors } from '../../theme';
import { capitalize, formatDate } from './OwnerTabs';
import { healthStyles, LabeledInput, PetSelector, validDate } from './HealthUI';

type ListProps = NativeStackScreenProps<OwnerStackParamList, 'Vaccinations'>;
type DetailProps = NativeStackScreenProps<OwnerStackParamList, 'VaccinationDetails'>;
type FormProps = NativeStackScreenProps<OwnerStackParamList, 'AddVaccination'>;
type Tab = 'upcoming' | 'completed';

export function VaccinationsScreen({ route, navigation }: ListProps) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const [tab, setTab] = useState<Tab>('upcoming');
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const pet = pets.find((item) => item.id === route.params.petId);
  const records = data?.vaccinations.filter((item) => item.petId === pet?.id) ?? [];
  const shown = records.filter((item) => tab === 'completed' ? item.status === 'completed' : item.status !== 'completed').sort((a, b) => (a.nextDueAt ?? '').localeCompare(b.nextDueAt ?? ''));
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading vaccinations" /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  return (
    <Screen safeTop={false} contentStyle={healthStyles.content}>
      <View style={healthStyles.between}><View style={{ flex: 1 }}><Text style={healthStyles.title}>Vaccinations</Text><Text style={healthStyles.subtitle}>Records and due dates for {pet.name}</Text></View><Pressable accessibilityLabel="Add vaccination" onPress={() => navigation.navigate('AddVaccination', { petId: pet.id })}><Ionicons name="add-circle" size={38} color={colors.primary} /></Pressable></View>
      <PetSelector pets={pets} value={pet.id} onChange={(petId) => navigation.replace('Vaccinations', { petId })} />
      <SegmentedControl options={[{ label: 'Upcoming', value: 'upcoming' }, { label: 'Completed', value: 'completed' }]} value={tab} onChange={setTab} />
      <Text style={healthStyles.caption}>Showing all {shown.length} {tab} record{shown.length === 1 ? '' : 's'}</Text>
      {shown.length ? shown.map((item) => <Card key={item.id} onPress={() => navigation.navigate('VaccinationDetails', { vaccinationId: item.id, petId: pet.id })} style={healthStyles.cardGap}><View style={healthStyles.between}><Text style={healthStyles.cardTitle}>{item.vaccine}</Text><Badge label={capitalize(item.status)} tone={item.status === 'completed' ? 'success' : item.status === 'overdue' ? 'error' : 'warning'} /></View><Text style={healthStyles.meta}>{item.status === 'completed' ? `Administered ${formatDate(item.administeredAt)}` : `${item.status === 'overdue' ? 'Overdue' : 'Due'} ${item.nextDueAt ? formatDate(item.nextDueAt) : 'date not set'}`}</Text></Card>) : <StateView title={`No ${tab} vaccinations`} message={tab === 'upcoming' ? 'Add a due vaccine to start tracking.' : 'Completed records will appear here.'} icon="shield-checkmark-outline" />}
      <Card onPress={() => navigation.navigate('Reminders', { petId: pet.id })}><Text style={healthStyles.cardTitle}>Vaccination reminders</Text><Text style={healthStyles.meta}>Create alerts for booster due dates.</Text></Card>
      <Card onPress={() => navigation.navigate('Guidance')}><Text style={healthStyles.cardTitle}>Vaccination guidelines</Text><Text style={healthStyles.meta}>Read offline preparation and aftercare guidance.</Text></Card>
    </Screen>
  );
}

export function VaccinationDetailsScreen({ route, navigation }: DetailProps) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const petIds = new Set(data?.pets.filter((value) => value.ownerId === user?.id).map((value) => value.id));
  const item = data?.vaccinations.find((value) =>
    value.id === route.params.vaccinationId && petIds.has(value.petId));
  const pet = data?.pets.find((value) => value.id === item?.petId && value.ownerId === user?.id);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading vaccination" /></Screen>;
  if (!item || !pet) return <Screen scroll={false} safeTop={false}><StateView title="Vaccination not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  const details = [['Pet', pet.name], ['Status', capitalize(item.status)], ['Administered', formatDate(item.administeredAt)], ['Next due', item.nextDueAt ? formatDate(item.nextDueAt) : 'Not scheduled'], ['Veterinarian', item.veterinarian || 'Not recorded'], ['Clinic', item.clinic || 'Not recorded'], ['Batch number', item.batchNumber || 'Not recorded']];
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View style={healthStyles.between}><Text style={healthStyles.title}>{item.vaccine}</Text><Badge label={capitalize(item.status)} tone={item.status === 'completed' ? 'success' : item.status === 'overdue' ? 'error' : 'warning'} /></View><Card style={healthStyles.cardGap}>{details.map(([label, value]) => <View key={label}><View style={healthStyles.between}><Text style={healthStyles.meta}>{label}</Text><Text style={healthStyles.cardTitle}>{value}</Text></View><View style={healthStyles.divider} /></View>)}</Card><PrimaryButton title="Edit Vaccination" onPress={() => navigation.navigate('AddVaccination', { petId: pet.id, vaccinationId: item.id })} /></Screen>;
}

export function VaccinationFormScreen({ route, navigation }: FormProps) {
  const { user } = useAuth();
  const { data, saveVaccination } = useData();
  const pet = data?.pets.find((item) => item.id === route.params.petId && item.ownerId === user?.id);
  const existing = data?.vaccinations.find((item) =>
    item.id === route.params.vaccinationId && item.petId === pet?.id);
  const [form, setForm] = useState({
    vaccine: existing?.vaccine ?? '',
    administeredAt: existing?.administeredAt
      ? (/^\d{4}-\d{2}-\d{2}$/.test(existing.administeredAt)
          ? existing.administeredAt
          : formatLocalDate(new Date(existing.administeredAt)))
      : '',
    nextDueAt: existing?.nextDueAt
      ? (/^\d{4}-\d{2}-\d{2}$/.test(existing.nextDueAt)
          ? existing.nextDueAt
          : formatLocalDate(new Date(existing.nextDueAt)))
      : '',
    veterinarian: existing?.veterinarian ?? '',
    clinic: existing?.clinic ?? '',
    batchNumber: existing?.batchNumber ?? '',
    status: existing?.status ?? 'due' as Vaccination['status'],
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const errors = useMemo(() => ({ vaccine: form.vaccine.trim() ? '' : 'Vaccine name is required.', administeredAt: validDate(form.administeredAt) ? '' : 'Use a valid YYYY-MM-DD date.', nextDueAt: form.nextDueAt && !validDate(form.nextDueAt) ? 'Use a valid YYYY-MM-DD date.' : '' }), [form]);
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    setSubmitted(true); setSaveError('');
    if (Object.values(errors).some(Boolean) || !pet) return;
    setSaving(true);
    const value: Vaccination = { id: existing?.id ?? makeId('vax'), petId: pet.id, vaccine: form.vaccine.trim(), administeredAt: form.administeredAt, nextDueAt: form.nextDueAt || undefined, veterinarian: form.veterinarian.trim() || undefined, clinic: form.clinic.trim() || undefined, batchNumber: form.batchNumber.trim() || undefined, status: form.status };
    try {
      const saved = await saveVaccination(value);
      navigation.replace('VaccinationDetails', { vaccinationId: saved.id, petId: saved.petId });
    } catch {
      setSaveError('Could not save this record. Try again.');
    } finally {
      setSaving(false);
    }
  };
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  return (
    <KeyboardScreen offset={72} contentContainerStyle={healthStyles.content}>
        <Text style={healthStyles.title}>{existing ? 'Edit' : 'Add'} Vaccination</Text>
        <LabeledInput label="Vaccine name" value={form.vaccine} onChangeText={(v) => set('vaccine', v)} error={submitted ? errors.vaccine : undefined} />
        <DateTimeField
          label="Administered date"
          mode="date"
          value={form.administeredAt}
          onChange={(v) => set('administeredAt', v)}
          error={submitted ? errors.administeredAt : undefined}
          maximumDate={new Date()}
        />
        <DateTimeField
          label="Next due date"
          mode="date"
          value={form.nextDueAt}
          onChange={(v) => set('nextDueAt', v)}
          error={submitted ? errors.nextDueAt : undefined}
        />
        <View style={healthStyles.chips}>
          {(['due', 'overdue', 'completed'] as Vaccination['status'][]).map((status) => (
            <Pressable
              key={status}
              onPress={() => setForm((c) => ({ ...c, status }))}
              style={[healthStyles.chip, form.status === status && healthStyles.chipActive]}
            >
              <Text style={[healthStyles.chipText, form.status === status && healthStyles.chipTextActive]}>
                {capitalize(status)}
              </Text>
            </Pressable>
          ))}
        </View>
        <LabeledInput label="Veterinarian" value={form.veterinarian} onChangeText={(v) => set('veterinarian', v)} />
        <LabeledInput label="Clinic" value={form.clinic} onChangeText={(v) => set('clinic', v)} />
        <LabeledInput label="Batch number" value={form.batchNumber} onChangeText={(v) => set('batchNumber', v)} />
        {saveError ? <Text style={healthStyles.error}>{saveError}</Text> : null}
        <PrimaryButton title="Save Vaccination" loading={saving} onPress={() => void save()} />
    </KeyboardScreen>
  );
}
