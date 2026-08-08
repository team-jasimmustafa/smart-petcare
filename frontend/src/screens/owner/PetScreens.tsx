import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, ConfirmModal, FormField, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { makeId } from '../../services';
import type { Pet, PetSex, PetSpecies } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';
import { capitalize, formatAge, formatDate, PetImage } from './OwnerTabs';

type DetailsProps = NativeStackScreenProps<OwnerStackParamList, 'PetDetails'>;
type AddProps = NativeStackScreenProps<OwnerStackParamList, 'AddPet'>;
type EditProps = NativeStackScreenProps<OwnerStackParamList, 'EditPet'>;
type HealthProps = NativeStackScreenProps<OwnerStackParamList, 'HealthRecords'>;
type DetailTab = 'overview' | 'health' | 'records' | 'history';

const detailTabs = [
  { label: 'Overview', value: 'overview' },
  { label: 'Health', value: 'health' },
  { label: 'Records', value: 'records' },
  { label: 'History', value: 'history' },
] as const;

export function PetDetailsScreen({ route, navigation }: DetailsProps) {
  const { user } = useAuth();
  const { data, isLoading, removePet } = useData();
  const [tab, setTab] = useState<DetailTab>('overview');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const pet = data?.pets.find((item) => item.id === route.params.petId && item.ownerId === user?.id);

  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading pet profile" /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" message="This profile may have been removed." icon="paw-outline" actionLabel="Back to My Pets" onAction={() => navigation.navigate('OwnerTabs', { screen: 'Pets' })} /></Screen>;

  const vaccinations = data?.vaccinations.filter((item) => item.petId === pet.id) ?? [];
  const reminders = data?.reminders.filter((item) => item.petId === pet.id) ?? [];
  const checks = data?.symptomChecks.filter((item) => item.petId === pet.id) ?? [];
  const tracking = data?.tracking.filter((item) => item.petId === pet.id) ?? [];

  const deletePet = async () => {
    setDeleting(true);
    try {
      await removePet(pet.id);
      setConfirmDelete(false);
      navigation.navigate('OwnerTabs', { screen: 'Pets' });
    } catch (error) {
      setConfirmDelete(false);
      setDeleteError(error instanceof Error ? error.message : 'This pet could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen safeTop={false} contentStyle={styles.detailContent}>
      <View style={styles.petHero}>
        <PetImage pet={pet} large />
        <Text style={styles.petName}>{pet.name}</Text>
        <Text style={styles.petSubtitle}>{pet.breed || capitalize(pet.species)} · {formatAge(pet.birthDate)}</Text>
        <View style={styles.heroActions}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('EditPet', { petId: pet.id })} style={styles.secondaryButton}>
            <Ionicons name="create-outline" size={19} color={colors.primary} /><Text style={styles.secondaryButtonText}>Edit</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setConfirmDelete(true)} style={[styles.secondaryButton, styles.deleteButton]}>
            <Ionicons name="trash-outline" size={19} color={colors.error} /><Text style={[styles.secondaryButtonText, { color: colors.error }]}>Delete</Text>
          </Pressable>
        </View>
      </View>
      <SegmentedControl options={detailTabs} value={tab} onChange={setTab} />
      {tab === 'overview' ? <Overview pet={pet} /> : null}
      {tab === 'health' ? <HealthSummary pet={pet} tracking={tracking} checks={checks} onOpen={() => navigation.navigate('HealthRecords', { petId: pet.id })} /> : null}
      {tab === 'records' ? (
        <View style={styles.tabBody}>
          <SectionTitle title="Vaccinations" action="See all" onPress={() => navigation.navigate('Vaccinations', { petId: pet.id })} />
          {vaccinations.length ? vaccinations.map((item) => (
            <Card key={item.id} style={styles.recordCard}>
              <View style={styles.recordIcon}><Ionicons name="shield-checkmark-outline" size={22} color={colors.success} /></View>
              <View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.vaccine}</Text><Text style={styles.cardMeta}>Given {formatDate(item.administeredAt)}{item.nextDueAt ? ` · Due ${formatDate(item.nextDueAt)}` : ''}</Text></View>
              <Badge label={capitalize(item.status)} tone={item.status === 'completed' ? 'success' : item.status === 'overdue' ? 'error' : 'warning'} />
            </Card>
          )) : <EmptyInline text="No vaccination records yet." />}
          <SectionTitle title="Reminders" action="See all" onPress={() => navigation.navigate('Reminders', { petId: pet.id })} />
          {reminders.slice(0, 3).map((item) => <Card key={item.id} style={styles.simpleCard}><Ionicons name="alarm-outline" size={21} color={colors.primary} /><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.cardMeta}>{formatDate(item.dueAt)}</Text></View></Card>)}
          {!reminders.length ? <EmptyInline text="No reminders added." /> : null}
        </View>
      ) : null}
      {tab === 'history' ? (
        <View style={styles.tabBody}>
          <SectionTitle title="Care history" />
          {[...tracking.map((item) => ({ id: item.id, title: `${capitalize(item.kind)} recorded`, value: `${item.value} ${item.unit}`, date: item.recordedAt })),
            ...checks.map((item) => ({ id: item.id, title: 'Symptom check', value: item.summary, date: item.createdAt }))]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((item) => <Card key={item.id} style={styles.historyCard}><View style={styles.timelineDot} /><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.cardMeta}>{item.value}</Text><Text style={styles.historyDate}>{formatDate(item.date)}</Text></View></Card>)}
          {!tracking.length && !checks.length ? <EmptyInline text="No care history recorded yet." /> : null}
        </View>
      ) : null}
      {deleteError ? <Text accessibilityRole="alert" style={styles.deleteError}>{deleteError}</Text> : null}
      <ConfirmModal visible={confirmDelete} destructive loading={deleting} title={`Delete ${pet.name}?`} message="Deletion is blocked when consultation or payment history exists. Otherwise, all pet-owned care, alert, notification and tracking data is removed." confirmLabel="Delete Pet" onCancel={() => setConfirmDelete(false)} onConfirm={() => void deletePet()} />
    </Screen>
  );
}

function Overview({ pet }: { pet: Pet }) {
  const fields = [
    ['Species', capitalize(pet.species)],
    ['Sex', capitalize(pet.sex)],
    ['Birth date', pet.birthDate ? formatDate(pet.birthDate) : 'Not set'],
    ['Weight', pet.weightKg ? `${pet.weightKg} kg` : 'Not set'],
    ['Color', pet.color || 'Not set'],
    ['Microchip ID', pet.microchipId || 'Not set'],
  ];
  return (
    <View style={styles.tabBody}>
      <SectionTitle title="About" />
      <Card style={styles.infoCard}>
        {fields.map(([label, value], index) => <View key={label} style={[styles.infoRow, index < fields.length - 1 && styles.rowBorder]}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>)}
      </Card>
      {pet.notes ? <><SectionTitle title="Notes" /><Card><Text style={styles.notes}>{pet.notes}</Text></Card></> : null}
    </View>
  );
}

function HealthSummary({
  pet,
  tracking,
  checks,
  onOpen,
}: {
  pet: Pet;
  tracking: NonNullable<ReturnType<typeof useData>['data']>['tracking'];
  checks: NonNullable<ReturnType<typeof useData>['data']>['symptomChecks'];
  onOpen: () => void;
}) {
  const latestWeight = tracking.filter((item) => item.kind === 'weight').sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  return (
    <View style={styles.tabBody}>
      <SectionTitle title="Health snapshot" action="Full records" onPress={onOpen} />
      <View style={styles.statGrid}>
        <Card style={styles.statCard}><Ionicons name="scale-outline" size={24} color={colors.primary} /><Text style={styles.statValue}>{latestWeight ? `${latestWeight.value} ${latestWeight.unit}` : pet.weightKg ? `${pet.weightKg} kg` : '—'}</Text><Text style={styles.cardMeta}>Latest weight</Text></Card>
        <Card style={styles.statCard}><Ionicons name="heart-outline" size={24} color={colors.error} /><Text style={styles.statValue}>{checks.length}</Text><Text style={styles.cardMeta}>Symptom checks</Text></Card>
      </View>
      {checks[0] ? <Card style={styles.healthNote}><Badge label={capitalize(checks[0].urgency)} tone={checks[0].urgency === 'high' || checks[0].urgency === 'emergency' ? 'error' : 'info'} /><Text style={styles.cardTitle}>Latest symptom check</Text><Text style={styles.notes}>{checks[0].summary}</Text></Card> : <EmptyInline text="No symptom checks recorded." />}
    </View>
  );
}

export function AddPetScreen({ navigation }: AddProps) {
  return <PetForm mode="add" onDone={(id) => navigation.replace('PetDetails', { petId: id })} />;
}

export function EditPetScreen({ route, navigation }: EditProps) {
  const { user } = useAuth();
  const { data } = useData();
  const pet = data?.pets.find((item) => item.id === route.params.petId && item.ownerId === user?.id);
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  return <PetForm mode="edit" pet={pet} onDone={(id) => navigation.replace('PetDetails', { petId: id })} />;
}

type FormState = {
  name: string; species: PetSpecies; breed: string; sex: PetSex; birthDate: string; weight: string; color: string; microchipId: string; notes: string;
};

function PetForm({ mode, pet, onDone }: { mode: 'add' | 'edit'; pet?: Pet; onDone: (id: string) => void }) {
  const { user } = useAuth();
  const { savePet } = useData();
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [photoMessage, setPhotoMessage] = useState('');
  const [photoUri, setPhotoUri] = useState<string | undefined>(
    typeof pet?.image === 'string' ? pet.image : undefined,
  );
  const [form, setForm] = useState<FormState>({
    name: pet?.name ?? '', species: pet?.species ?? 'dog', breed: pet?.breed ?? '', sex: pet?.sex ?? 'unknown',
    birthDate: pet?.birthDate ?? '', weight: pet?.weightKg?.toString() ?? '', color: pet?.color ?? '', microchipId: pet?.microchipId ?? '', notes: pet?.notes ?? '',
  });
  const errors = useMemo(() => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Pet name is required.';
    if (form.birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(form.birthDate)) next.birthDate = 'Use YYYY-MM-DD format.';
    if (form.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(form.birthDate) && Number.isNaN(new Date(form.birthDate).getTime())) next.birthDate = 'Enter a valid date.';
    const weight = Number(form.weight);
    if (form.weight && (!Number.isFinite(weight) || weight <= 0 || weight > 500)) next.weight = 'Enter a weight between 0 and 500 kg.';
    return next;
  }, [form]);
  const set = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const pickPhoto = async () => {
    setPhotoMessage('');
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoMessage('Photo access is required to choose a pet picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setPhotoUri(result.assets[0].uri);
      setPhotoMessage('Photo selected. Save the profile to keep it.');
    }
  };
  const save = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length || !user) return;
    setSaving(true);
    let image = photoUri ?? pet?.image;
    if (photoUri && photoUri !== pet?.image && !photoUri.startsWith(Paths.document.uri)) {
      try {
        image = persistPetPhoto(photoUri, pet?.id ?? makeId('pet-photo'));
      } catch {
        setPhotoMessage('The selected photo could not be copied into app storage. Choose it again or try another photo.');
        setSaving(false);
        return;
      }
    }
    const value: Pet = {
      id: pet?.id ?? makeId('pet'), ownerId: user.id, name: form.name.trim(), species: form.species, breed: form.breed.trim() || undefined,
      sex: form.sex, birthDate: form.birthDate || undefined, weightKg: form.weight ? Number(form.weight) : undefined, image,
      color: form.color.trim() || undefined, microchipId: form.microchipId.trim() || undefined, notes: form.notes.trim() || undefined,
    };
    try {
      await savePet(value);
      onDone(value.id);
    } finally {
      setSaving(false);
    }
  };
  const speciesOptions = (['dog', 'cat', 'bird', 'rabbit', 'other'] as PetSpecies[]);
  const sexOptions = (['male', 'female', 'unknown'] as PetSex[]);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen safeTop={false} contentStyle={styles.formContent}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose pet photo" onPress={() => void pickPhoto()} style={styles.photoPicker}>
          {photoUri || pet?.image ? <PetImage pet={{ ...(pet ?? { id: 'preview', ownerId: user?.id ?? '', name: form.name || 'Pet', species: form.species, sex: form.sex }), image: photoUri ?? pet?.image }} large /> : <View style={styles.photoPlaceholder}><Ionicons name="camera-outline" size={32} color={colors.primary} /></View>}
          <Text style={styles.photoAction}>{pet?.image ? 'Change pet photo' : 'Add pet photo'}</Text>
          <Text style={styles.photoHint}>Choose a square photo from your library</Text>
        </Pressable>
        {photoMessage ? <Text accessibilityRole="alert" style={styles.plannedMessage}>{photoMessage}</Text> : null}
        <FormField label="Pet name" required error={submitted ? errors.name : undefined}><TextInput accessibilityLabel="Pet name" value={form.name} onChangeText={(value) => set('name', value)} placeholder="e.g. Milo" style={[styles.input, submitted && errors.name && styles.inputError]} /></FormField>
        <ChoiceField label="Species" values={speciesOptions} selected={form.species} onSelect={(value) => setForm((current) => ({ ...current, species: value }))} />
        <FormField label="Breed"><TextInput accessibilityLabel="Breed" value={form.breed} onChangeText={(value) => set('breed', value)} placeholder="e.g. Golden Retriever" style={styles.input} /></FormField>
        <ChoiceField label="Sex" values={sexOptions} selected={form.sex} onSelect={(value) => setForm((current) => ({ ...current, sex: value }))} />
        <FormField label="Birth date" hint="Use YYYY-MM-DD" error={submitted ? errors.birthDate : undefined}><TextInput accessibilityLabel="Birth date" value={form.birthDate} onChangeText={(value) => set('birthDate', value)} placeholder="2022-05-12" maxLength={10} style={[styles.input, submitted && errors.birthDate && styles.inputError]} /></FormField>
        <FormField label="Weight (kg)" error={submitted ? errors.weight : undefined}><TextInput accessibilityLabel="Weight in kilograms" value={form.weight} onChangeText={(value) => set('weight', value)} placeholder="0.0" keyboardType="decimal-pad" style={[styles.input, submitted && errors.weight && styles.inputError]} /></FormField>
        <FormField label="Color"><TextInput accessibilityLabel="Pet color" value={form.color} onChangeText={(value) => set('color', value)} placeholder="e.g. Golden" style={styles.input} /></FormField>
        <FormField label="Microchip ID"><TextInput accessibilityLabel="Microchip ID" value={form.microchipId} onChangeText={(value) => set('microchipId', value)} autoCapitalize="characters" style={styles.input} /></FormField>
        <FormField label="Notes"><TextInput accessibilityLabel="Pet notes" value={form.notes} onChangeText={(value) => set('notes', value)} placeholder="Allergies, temperament, care notes…" multiline numberOfLines={4} textAlignVertical="top" style={[styles.input, styles.textArea]} /></FormField>
        <PrimaryButton title={mode === 'add' ? 'Save Pet' : 'Save Changes'} loading={saving} onPress={() => void save()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function persistPetPhoto(sourceUri: string, petId: string): string {
  const directory = new Directory(Paths.document, 'pet-photos');
  directory.create({ idempotent: true, intermediates: true });
  const source = new File(sourceUri);
  const destination = new File(directory, `${petId}-${Date.now()}${source.extension || '.jpg'}`);
  source.copy(destination);
  return destination.uri;
}

function ChoiceField<T extends string>({ label, values, selected, onSelect }: { label: string; values: T[]; selected: T; onSelect: (value: T) => void }) {
  return <FormField label={label} required><View style={styles.chips}>{values.map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: value === selected }} onPress={() => onSelect(value)} style={[styles.chip, value === selected && styles.chipSelected]}><Text style={[styles.chipText, value === selected && styles.chipTextSelected]}>{capitalize(value)}</Text></Pressable>)}</View></FormField>;
}

export function HealthRecordsScreen({ route, navigation }: HealthProps) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const pet = data?.pets.find((item) => item.id === route.params.petId && item.ownerId === user?.id);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading health records" /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  const vaccinations = data?.vaccinations.filter((item) => item.petId === pet.id) ?? [];
  const reminders = data?.reminders.filter((item) => item.petId === pet.id && !item.completedAt) ?? [];
  const checks = data?.symptomChecks.filter((item) => item.petId === pet.id) ?? [];
  return (
    <Screen safeTop={false} contentStyle={styles.healthContent}>
      <View style={styles.healthHeader}><PetImage pet={pet} /><View><Text style={styles.petName}>{pet.name}'s Health</Text><Text style={styles.petSubtitle}>Records and care summaries</Text></View></View>
      <SummaryCard title="Vaccinations" count={vaccinations.length} subtitle={`${vaccinations.filter((item) => item.status !== 'completed').length} due or overdue`} icon="shield-checkmark-outline" color={colors.success} onPress={() => navigation.navigate('Vaccinations', { petId: pet.id })} />
      <SummaryCard title="Reminders" count={reminders.length} subtitle="Active care reminders" icon="alarm-outline" color={colors.warning} onPress={() => navigation.navigate('Reminders', { petId: pet.id })} />
      <SummaryCard title="Symptom checks" count={checks.length} subtitle={checks[0]?.summary ?? 'No checks recorded'} icon="pulse-outline" color={colors.error} onPress={() => navigation.navigate('SymptomChecker', { petId: pet.id })} />
      <SectionTitle title="Recent activity" />
      {checks.slice(0, 2).map((item) => <Card key={item.id} style={styles.activityCard}><Badge label={capitalize(item.urgency)} tone={item.urgency === 'emergency' || item.urgency === 'high' ? 'error' : 'info'} /><View style={{ flex: 1 }}><Text style={styles.cardTitle}>Symptom check</Text><Text style={styles.cardMeta}>{item.summary}</Text><Text style={styles.historyDate}>{formatDate(item.createdAt)}</Text></View></Card>)}
      {vaccinations.slice(0, 2).map((item) => <Card key={item.id} style={styles.activityCard}><View style={styles.timelineDot} /><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{item.vaccine} vaccination</Text><Text style={styles.cardMeta}>{capitalize(item.status)}</Text><Text style={styles.historyDate}>{formatDate(item.administeredAt)}</Text></View></Card>)}
    </Screen>
  );
}

function SummaryCard({ title, count, subtitle, icon, color, onPress }: { title: string; count: number; subtitle: string; icon: keyof typeof Ionicons.glyphMap; color: string; onPress: () => void }) {
  return <Card onPress={onPress} style={styles.summaryCard}><View style={[styles.summaryIcon, { backgroundColor: `${color}18` }]}><Ionicons name={icon} size={26} color={color} /></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>{title}</Text><Text numberOfLines={2} style={styles.cardMeta}>{subtitle}</Text></View><Text style={[styles.summaryCount, { color }]}>{count}</Text><Ionicons name="chevron-forward" size={20} color={colors.textMuted} /></Card>;
}

function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return <View style={styles.sectionRow}><Text style={styles.sectionTitle}>{title}</Text>{action && onPress ? <Pressable onPress={onPress}><Text style={styles.link}>{action}</Text></Pressable> : null}</View>;
}
const EmptyInline = ({ text }: { text: string }) => <View style={styles.emptyInline}><Ionicons name="file-tray-outline" size={23} color={colors.textMuted} /><Text style={styles.cardMeta}>{text}</Text></View>;

const styles = StyleSheet.create({
  detailContent: { padding: spacing.screen, paddingBottom: spacing.xxxl, backgroundColor: '#FBFAFF' },
  petHero: { alignItems: 'center', paddingBottom: spacing.xl }, petName: { ...typography.h1, color: colors.text, marginTop: spacing.md },
  petSubtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  heroActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  secondaryButton: { minHeight: 42, paddingHorizontal: spacing.lg, borderRadius: radii.round, borderWidth: 1, borderColor: colors.primaryMuted, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.white },
  secondaryButtonText: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary }, deleteButton: { borderColor: colors.errorSoft },
  deleteError: { ...typography.bodySmall, color: colors.error, textAlign: 'center', marginTop: spacing.lg },
  tabBody: { marginTop: spacing.md }, sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.md },
  sectionTitle: { ...typography.h2, fontSize: 18, color: colors.text }, link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary },
  infoCard: { paddingVertical: 0 }, infoRow: { minHeight: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, infoLabel: { ...typography.bodySmall, color: colors.textSecondary },
  infoValue: { ...typography.bodySmall, fontFamily: 'Poppins_500Medium', color: colors.text, textAlign: 'right' }, notes: { ...typography.body, color: colors.textSecondary, lineHeight: 23 },
  recordCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md, padding: spacing.md },
  recordIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.successSoft },
  simpleCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md, padding: spacing.md },
  cardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text }, cardMeta: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  historyCard: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md }, timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary, marginTop: 5 },
  historyDate: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm }, emptyInline: { padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  statGrid: { flexDirection: 'row', gap: spacing.md }, statCard: { flex: 1 }, statValue: { ...typography.h2, color: colors.text, marginTop: spacing.md },
  healthNote: { marginTop: spacing.md, gap: spacing.sm },
  formContent: { padding: spacing.screen, paddingBottom: 48, gap: spacing.xl, backgroundColor: '#FBFAFF' },
  photoPicker: { alignItems: 'center' }, photoPlaceholder: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  photoAction: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.primary, marginTop: spacing.sm }, photoHint: { ...typography.caption, color: colors.textMuted },
  plannedMessage: { ...typography.bodySmall, color: colors.info, textAlign: 'center', padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.infoSoft },
  input: { minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.white, ...typography.body, color: colors.text },
  inputError: { borderColor: colors.error }, textArea: { minHeight: 108, paddingTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { minHeight: 42, paddingHorizontal: spacing.lg, borderRadius: radii.round, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary }, chipText: { ...typography.bodySmall, color: colors.textSecondary }, chipTextSelected: { color: colors.white, fontFamily: 'Poppins_600SemiBold' },
  healthContent: { padding: spacing.screen, paddingBottom: spacing.xxxl, backgroundColor: '#FBFAFF' }, healthHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.xl },
  summaryCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }, summaryIcon: { width: 50, height: 50, borderRadius: radii.lg, alignItems: 'center', justifyContent: 'center' },
  summaryCount: { ...typography.h1 }, activityCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', marginBottom: spacing.md },
});
