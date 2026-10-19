import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, PrimaryButton, ProgressBar, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { makeId } from '../../services';
import type { DietPlan, Pet } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';
import { formatAge, formatDate } from './OwnerTabs';
import { Disclaimer, healthStyles, LabeledInput, PetSelector } from './HealthUI';

type PlanProps = NativeStackScreenProps<OwnerStackParamList, 'DietPlan'>;
type RequestProps = NativeStackScreenProps<OwnerStackParamList, 'DietRequest'>;
type DetailsProps = NativeStackScreenProps<OwnerStackParamList, 'DietDetails'>;
type DietTab = 'overview' | 'schedule' | 'history';

const tabs = [
  { label: 'Overview', value: 'overview' },
  { label: 'Schedule', value: 'schedule' },
  { label: 'History', value: 'history' },
] as const;

export function DietPlanScreen({ route, navigation }: PlanProps) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const [tab, setTab] = useState<DietTab>('overview');
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const pet = pets.find((item) => item.id === route.params.petId);
  const plans = (data?.dietPlans.filter((item) => item.petId === pet?.id) ?? []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = plans.find((item) => item.active) ?? plans[0];

  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading diet tracker" /></Screen>;
  if (error && !data) return <Screen scroll={false} safeTop={false}><StateView title="Could not load diet data" message={error} actionLabel="Try Again" onAction={() => void reload()} /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Pet not found" message="Choose an existing pet to manage diet plans." actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;

  const consumedCalories = active ? Math.round(active.dailyCalories! * 0.62) : 0;
  const consumedWater = active ? Math.round(active.waterMl! * 0.48) : 0;
  return (
    <Screen safeTop={false} contentStyle={healthStyles.content}>
      <View><Text style={healthStyles.title}>Diet Tracker</Text><Text style={healthStyles.subtitle}>Nutrition and hydration for {pet.name}</Text></View>
      <PetSelector pets={pets} value={pet.id} onChange={(petId) => navigation.replace('DietPlan', { petId })} />
      <SegmentedControl options={tabs} value={tab} onChange={setTab} />
      {tab === 'overview' ? (
        <>
          {active ? (
            <>
              <Card style={styles.planHero} onPress={() => navigation.navigate('DietDetails', { planId: active.id })}>
                <View style={healthStyles.between}><View style={{ flex: 1 }}><Text style={healthStyles.cardTitle}>{active.title}</Text><Text style={healthStyles.caption}>Updated {formatDate(active.updatedAt)}</Text></View><Badge label={active.active ? 'Active' : 'Saved'} tone="success" /></View>
                <Metric label="Calories today" value={`${consumedCalories} / ${active.dailyCalories ?? '—'} kcal`} progress={active.dailyCalories ? consumedCalories / active.dailyCalories : 0} icon="flame-outline" />
                <Metric label="Water today" value={`${consumedWater} / ${active.waterMl ?? '—'} ml`} progress={active.waterMl ? consumedWater / active.waterMl : 0} icon="water-outline" />
              </Card>
              <Text style={healthStyles.sectionTitle}>Diet plan</Text>
              {active.items.map((item) => <Card key={item.id} style={styles.meal}><View style={styles.mealIcon}><Ionicons name="restaurant-outline" size={21} color={colors.primary} /></View><View style={{ flex: 1 }}><Text style={healthStyles.cardTitle}>{item.name}</Text><Text style={healthStyles.meta}>{item.amount} · {item.time}</Text></View></Card>)}
            </>
          ) : <StateView title="No diet plan yet" message={`Create a tailored mock plan using ${pet.name}'s profile.`} icon="restaurant-outline" />}
          <PrimaryButton title={active ? 'Request a New Plan' : 'Create Diet Plan'} onPress={() => navigation.navigate('DietRequest', { petId: pet.id })} />
        </>
      ) : null}
      {tab === 'schedule' ? (
        <>
          <Text style={healthStyles.sectionTitle}>Feeding Schedule</Text>
          {active?.items.length ? active.items.map((item) => <Card key={item.id} style={styles.schedule}><Text style={styles.time}>{item.time}</Text><View style={{ flex: 1 }}><Text style={healthStyles.cardTitle}>{item.name}</Text><Text style={healthStyles.meta}>{item.amount}{item.notes ? ` · ${item.notes}` : ''}</Text></View></Card>) : <StateView title="No feeding schedule" message="Create a diet plan to generate meal times." icon="time-outline" />}
        </>
      ) : null}
      {tab === 'history' ? (
        <>
          <Text style={healthStyles.sectionTitle}>Diet History</Text>
          {plans.length ? plans.map((plan) => <Card key={plan.id} onPress={() => navigation.navigate('DietDetails', { planId: plan.id })} style={styles.history}><View style={{ flex: 1 }}><Text style={healthStyles.cardTitle}>{plan.title}</Text><Text style={healthStyles.meta}>{plan.dailyCalories} kcal · {plan.items.length} meals</Text><Text style={healthStyles.caption}>{formatDate(plan.updatedAt)}</Text></View><Ionicons name="chevron-forward" size={20} color={colors.textMuted} /></Card>) : <StateView title="No plan history" message="Saved plans will appear here." icon="archive-outline" />}
        </>
      ) : null}
      <Disclaimer />
    </Screen>
  );
}

function Metric({ label, value, progress, icon }: { label: string; value: string; progress: number; icon: keyof typeof Ionicons.glyphMap }) {
  return <View style={styles.metric}><View style={healthStyles.between}><View style={healthStyles.row}><Ionicons name={icon} size={20} color={colors.primary} /><Text style={healthStyles.meta}>{label}</Text></View><Text style={styles.metricValue}>{value}</Text></View><ProgressBar progress={progress} /></View>;
}

export function DietRequestScreen({ route, navigation }: RequestProps) {
  const { user } = useAuth();
  const { data, saveDietPlan } = useData();
  const pets = data?.pets.filter((item) => item.ownerId === user?.id) ?? [];
  const initialPet = pets.find((item) => item.id === route.params.petId);
  const [petId, setPetId] = useState(route.params.petId);
  const pet = pets.find((item) => item.id === petId);
  const [breed, setBreed] = useState(initialPet?.breed ?? '');
  const [age, setAge] = useState(formatAge(initialPet?.birthDate));
  const [weight, setWeight] = useState(initialPet?.weightKg?.toString() ?? '');
  const [goal, setGoal] = useState('Maintain a healthy weight');
  const [submitted, setSubmitted] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<DietPlan | null>(null);
  const [error, setError] = useState('');
  const errors = useMemo(() => ({
    breed: breed.trim() ? '' : 'Breed is required.',
    age: age.trim() ? '' : 'Age is required.',
    weight: Number(weight) > 0 && Number(weight) <= 500 ? '' : 'Enter a valid weight from 0–500 kg.',
    goal: goal.trim().length >= 5 ? '' : 'Describe the nutrition goal.',
  }), [age, breed, goal, weight]);

  const selectPet = (id: string) => {
    const next = pets.find((item) => item.id === id);
    setPetId(id); setBreed(next?.breed ?? ''); setAge(formatAge(next?.birthDate)); setWeight(next?.weightKg?.toString() ?? ''); setResult(null);
  };
  const generate = () => {
    setSubmitted(true); setError('');
    if (!pet || Object.values(errors).some(Boolean)) return;
    setGenerating(true);
    setTimeout(() => {
      const kg = Number(weight);
      const calories = Math.max(180, Math.round((pet.species === 'cat' ? 52 : 38) * kg));
      const water = Math.round(55 * kg);
      setResult({
        id: makeId('diet'), petId: pet.id, title: `${pet.name}'s balanced ${pet.species} plan`, dailyCalories: calories, waterMl: water, active: true, updatedAt: new Date().toISOString(),
        items: [
          { id: makeId('meal'), name: `${breed} complete food`, amount: `${Math.round(kg * 7)} g`, time: '08:00', notes: 'Serve with fresh water' },
          { id: makeId('meal'), name: `${breed} complete food`, amount: `${Math.round(kg * 7)} g`, time: '18:00', notes: goal.trim() },
        ],
      });
      setGenerating(false);
    }, 850);
  };
  const save = async () => {
    if (!result) return;
    try {
      const saved = await saveDietPlan(result);
      navigation.replace('DietDetails', { planId: saved.id });
    } catch {
      setError('Could not save the plan. Please try again.');
    }
  };
  if (!pets.length) return <Screen scroll={false} safeTop={false}><StateView title="Add a pet first" actionLabel="Add Pet" onAction={() => navigation.navigate('AddPet')} /></Screen>;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen safeTop={false} contentStyle={healthStyles.content}>
        <View><Text style={healthStyles.title}>Request Diet Plan</Text><Text style={healthStyles.subtitle}>Review the profile used by the offline mock planner.</Text></View>
        <PetSelector pets={pets} value={petId} onChange={selectPet} />
        <LabeledInput label="Pet type" value={pet?.species ?? ''} editable={false} />
        <LabeledInput label="Breed" value={breed} onChangeText={setBreed} error={submitted ? errors.breed : undefined} />
        <LabeledInput label="Age" value={age} onChangeText={setAge} error={submitted ? errors.age : undefined} />
        <LabeledInput label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" error={submitted ? errors.weight : undefined} />
        <LabeledInput label="Nutrition goal" value={goal} onChangeText={setGoal} multiline error={submitted ? errors.goal : undefined} />
        {error ? <Text accessibilityRole="alert" style={healthStyles.error}>{error}</Text> : null}
        <PrimaryButton title={result ? 'Regenerate Plan' : 'Generate Mock AI Plan'} loading={generating} onPress={generate} />
        {result ? <Card style={healthStyles.cardGap}><View style={healthStyles.between}><Text style={healthStyles.cardTitle}>Plan ready for review</Text><Badge label="Mock AI" tone="primary" /></View><Text style={healthStyles.meta}>{result.dailyCalories} kcal · {result.waterMl} ml water · {result.items.length} meals daily</Text><PrimaryButton title="Save Diet Plan" onPress={() => void save()} /></Card> : null}
        <Disclaimer />
      </Screen>
    </KeyboardAvoidingView>
  );
}

export function DietDetailsScreen({ route, navigation }: DetailsProps) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const petIds = new Set(data?.pets.filter((item) => item.ownerId === user?.id).map((item) => item.id));
  const plan = data?.dietPlans.find((item) =>
    item.id === route.params.planId && petIds.has(item.petId));
  const pet = data?.pets.find((item) => item.id === plan?.petId && item.ownerId === user?.id);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading plan" /></Screen>;
  if (!plan || !pet) return <Screen scroll={false} safeTop={false}><StateView title="Diet plan not found" actionLabel="Go Back" onAction={navigation.goBack} /></Screen>;
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View><Text style={healthStyles.title}>{plan.title}</Text><Text style={healthStyles.subtitle}>Saved for {pet.name} · {formatDate(plan.updatedAt)}</Text></View><View style={styles.stats}><Card style={styles.stat}><Text style={styles.statValue}>{plan.dailyCalories ?? '—'}</Text><Text style={healthStyles.caption}>kcal/day</Text></Card><Card style={styles.stat}><Text style={styles.statValue}>{plan.waterMl ?? '—'}</Text><Text style={healthStyles.caption}>ml water/day</Text></Card></View><Text style={healthStyles.sectionTitle}>Daily meals</Text>{plan.items.map((item) => <Card key={item.id} style={healthStyles.cardGap}><View style={healthStyles.between}><Text style={healthStyles.cardTitle}>{item.name}</Text><Badge label={item.time} tone="primary" /></View><Text style={healthStyles.meta}>{item.amount}</Text>{item.notes ? <Text style={healthStyles.caption}>{item.notes}</Text> : null}</Card>)}<Disclaimer /></Screen>;
}

const styles = StyleSheet.create({
  planHero: { gap: spacing.lg }, metric: { gap: spacing.sm }, metricValue: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.text },
  meal: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, mealIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  schedule: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg }, time: { ...typography.h2, fontSize: 17, color: colors.primary, minWidth: 54 },
  history: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, stats: { flexDirection: 'row', gap: spacing.md }, stat: { flex: 1, alignItems: 'center' }, statValue: { ...typography.h1, color: colors.primary },
});
