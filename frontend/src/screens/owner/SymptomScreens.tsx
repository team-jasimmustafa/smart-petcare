import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { makeId } from '../../services';
import type { SymptomCheck, SymptomUrgency } from '../../types';
import { colors } from '../../theme';
import { capitalize, formatDate } from './OwnerTabs';
import { Choice, Disclaimer, healthStyles, LabeledInput, PetSelector } from './HealthUI';

type CheckerProps = NativeStackScreenProps<OwnerStackParamList, 'SymptomChecker'>;
type ResultProps = NativeStackScreenProps<OwnerStackParamList, 'SymptomResult'>;
const symptoms = ['Vomiting', 'Diarrhea', 'Low appetite', 'Lethargy', 'Coughing', 'Limping', 'Breathing trouble'];
const severityValues = ['mild', 'moderate', 'severe'] as const;
const durationValues = ['under 6 hours', '6–24 hours', '1–3 days', 'over 3 days'] as const;

export function SymptomCheckerScreen({ route, navigation }: CheckerProps) {
  const { user } = useAuth();
  const { data, isLoading, saveSymptomCheck } = useData();
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const [tab, setTab] = useState<'check' | 'history'>('check');
  const [petId, setPetId] = useState(
    pets.some((item) => item.id === route.params.petId) ? route.params.petId : pets[0]?.id,
  );
  const selectedPetId = petId ?? pets[0]?.id;
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState('');
  const [severity, setSeverity] = useState<typeof severityValues[number]>('mild');
  const [duration, setDuration] = useState<typeof durationValues[number]>('under 6 hours');
  const [submitted, setSubmitted] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const history = (data?.symptomChecks.filter((item) => item.petId === selectedPetId) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const validation = useMemo(() => selected.length || detail.trim().length >= 5 ? '' : 'Select a symptom or describe what you observed.', [detail, selected]);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading symptom checker" /></Screen>;
  if (!pets.length) return <Screen scroll={false} safeTop={false}><StateView title="Add a pet first" actionLabel="Add Pet" onAction={() => navigation.navigate('AddPet')} /></Screen>;

  const toggle = (value: string) => setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  const analyze = () => {
    setSubmitted(true); setError('');
    if (!pets.some((item) => item.id === selectedPetId) || validation) return;
    setAnalyzing(true);
    setTimeout(async () => {
      const urgency = determineUrgency(selected, detail, severity, duration);
      const check: SymptomCheck = {
        id: makeId('check'), petId: selectedPetId,
        answers: [...symptoms.map((symptom) => ({ symptom, present: selected.includes(symptom) })), { symptom: 'Severity', present: true, detail: severity }, { symptom: 'Duration', present: true, detail: duration }, { symptom: 'Owner notes', present: Boolean(detail.trim()), detail: detail.trim() }],
        summary: summaryFor(urgency), urgency, guidanceIds: urgency === 'emergency' ? ['fa_not_breathing', 'fa_choking'] : ['dc_wellness', 'dc_nutrition'], createdAt: new Date().toISOString(),
      };
      try { await saveSymptomCheck(check); navigation.navigate('SymptomResult', { checkId: check.id }); } catch { setError('The analysis could not be saved. Please try again.'); setAnalyzing(false); }
    }, 900);
  };
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Screen safeTop={false} contentStyle={healthStyles.content}><View><Text style={healthStyles.title}>Symptom Checker</Text><Text style={healthStyles.subtitle}>Offline guidance for deciding the next step.</Text></View><PetSelector pets={pets} value={selectedPetId} onChange={setPetId} /><SegmentedControl options={[{ label: 'New Check', value: 'check' }, { label: 'History', value: 'history' }]} value={tab} onChange={setTab} />{tab === 'check' ? <><Text style={healthStyles.sectionTitle}>What are you noticing?</Text><View style={healthStyles.chips}>{symptoms.map((item) => <Pressable key={item} accessibilityRole="checkbox" accessibilityState={{ checked: selected.includes(item) }} onPress={() => toggle(item)} style={[healthStyles.chip, selected.includes(item) && healthStyles.chipActive]}><Text style={[healthStyles.chipText, selected.includes(item) && healthStyles.chipTextActive]}>{item}</Text></Pressable>)}</View><LabeledInput label="Describe other signs" value={detail} onChangeText={setDetail} multiline placeholder="Changes in eating, movement, behavior…" error={submitted ? validation : undefined} /><Choice label="Severity" values={severityValues} value={severity} onChange={setSeverity} /><Choice label="Duration" values={durationValues} value={duration} onChange={setDuration} />{error ? <Text style={healthStyles.error}>{error}</Text> : null}<PrimaryButton title="Analyze Symptoms" loading={analyzing} onPress={analyze} /><Disclaimer emergency={selected.includes('Breathing trouble')} /></> : <>{history.length ? history.map((item) => <Card key={item.id} onPress={() => navigation.navigate('SymptomResult', { checkId: item.id })} style={healthStyles.cardGap}><View style={healthStyles.between}><Text style={healthStyles.cardTitle}>{formatDate(item.createdAt)}</Text><UrgencyBadge urgency={item.urgency} /></View><Text style={healthStyles.meta}>{item.summary}</Text></Card>) : <StateView title="No symptom history" message="Completed checks will be stored here." icon="pulse-outline" />}</>}</Screen></KeyboardAvoidingView>;
}

export function SymptomResultScreen({ route, navigation }: ResultProps) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const petIds = new Set(data?.pets.filter((item) => item.ownerId === user?.id).map((item) => item.id));
  const check = data?.symptomChecks.find((item) =>
    item.id === route.params.checkId && petIds.has(item.petId));
  const pet = data?.pets.find((item) => item.id === check?.petId && item.ownerId === user?.id);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading analysis" /></Screen>;
  if (!check || !pet) return <Screen scroll={false} safeTop={false}><StateView title="Analysis not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  const present = check.answers.filter((item) => item.present && !['Severity', 'Duration', 'Owner notes'].includes(item.symptom));
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View style={healthStyles.between}><View style={{ flex: 1 }}><Text style={healthStyles.title}>Analysis Result</Text><Text style={healthStyles.subtitle}>{pet.name} · {formatDate(check.createdAt)}</Text></View><UrgencyBadge urgency={check.urgency} /></View><Card style={healthStyles.cardGap}><Text style={healthStyles.cardTitle}>{check.summary}</Text><Text style={healthStyles.meta}>Reported: {present.map((item) => item.symptom).join(', ') || 'Owner-described signs'}</Text></Card><Text style={healthStyles.sectionTitle}>Recommendations</Text>{recommendations(check.urgency).map((item) => <View key={item} style={healthStyles.row}><Ionicons name="checkmark-circle" size={21} color={colors.primary} /><Text style={[healthStyles.meta, { flex: 1 }]}>{item}</Text></View>)}{check.urgency === 'emergency' || check.urgency === 'high' ? <PrimaryButton title={check.urgency === 'emergency' ? 'Find Emergency Vet' : 'Contact a Veterinarian'} onPress={() => navigation.navigate('VetDirectory')} /> : null}<PrimaryButton title="Start Another Check" onPress={() => navigation.navigate('SymptomChecker', { petId: pet.id })} /><Disclaimer emergency={check.urgency === 'emergency'} /></Screen>;
}

function determineUrgency(selected: string[], detail: string, severity: string, duration: string): SymptomUrgency {
  const text = `${selected.join(' ')} ${detail}`.toLowerCase();
  if (text.includes('breathing') || text.includes('seizure') || text.includes('collapse') || text.includes('heavy bleeding')) return 'emergency';
  if (severity === 'severe' || duration === 'over 3 days' || (selected.includes('Vomiting') && selected.includes('Lethargy'))) return 'high';
  if (severity === 'moderate' || duration === '1–3 days' || selected.length >= 3) return 'medium';
  return 'low';
}
function summaryFor(urgency: SymptomUrgency) {
  return ({ low: 'Monitor closely and provide normal food, rest, and fresh water.', medium: 'Arrange veterinary advice within 24 hours if signs continue.', high: 'Contact a veterinarian promptly for an assessment.', emergency: 'Seek emergency veterinary care now.' } as const)[urgency];
}
function recommendations(urgency: SymptomUrgency) {
  if (urgency === 'emergency') return ['Call the nearest emergency veterinary service before travel.', 'Keep your pet calm and follow the clinic’s transport instructions.'];
  if (urgency === 'high') return ['Contact your veterinarian today.', 'Record changes and avoid giving human medication.'];
  return ['Provide fresh water and a quiet place to rest.', 'Note appetite, toileting, and behavior changes.', urgency === 'medium' ? 'Seek veterinary advice if symptoms persist or worsen.' : 'Repeat the check if symptoms change.'];
}
function UrgencyBadge({ urgency }: { urgency: SymptomUrgency }) {
  return <Badge label={capitalize(urgency)} tone={urgency === 'emergency' || urgency === 'high' ? 'error' : urgency === 'medium' ? 'warning' : 'success'} />;
}
