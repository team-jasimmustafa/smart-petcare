import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, FormField, ListRow, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { Consultation, User } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';
import { makeId } from '../../services';

type Props<T extends keyof OwnerStackParamList> = NativeStackScreenProps<OwnerStackParamList, T>;
const money = (cents: number) => `PKR ${(cents / 100).toLocaleString()}`;
const when = (value?: string) => value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Time to be confirmed';

export function ConsultationsScreen({ navigation }: Props<'Consultations'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const items = useMemo(() => (data?.consultations.filter((c) => c.ownerId === user?.id) ?? [])
    .filter((c) => tab === 'upcoming' ? !['completed', 'cancelled'].includes(c.status) : ['completed', 'cancelled'].includes(c.status))
    .sort((a, b) => (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? '')), [data?.consultations, tab, user?.id]);
  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading consultations" /></Screen>;
  if (error && !data) return <Screen scroll={false}><StateView title="Could not load consultations" message={error} actionLabel="Try again" onAction={() => void reload()} /></Screen>;
  return <Screen contentStyle={s.page}>
    <View style={s.hero}><View><Text style={s.title}>Vet consultations</Text><Text style={s.sub}>Appointments, chat and care history</Text></View><Ionicons name="medical" size={34} color={colors.white} /></View>
    <PrimaryButton title="Find a veterinarian" onPress={() => navigation.navigate('VetDirectory')} />
    <SegmentedControl value={tab} onChange={setTab} options={[{ label: 'Upcoming', value: 'upcoming' }, { label: 'Past', value: 'past' }]} />
    {items.length ? items.map((item) => {
      const vet = data?.users.find((u) => u.id === item.vetId);
      const pet = data?.pets.find((p) => p.id === item.petId);
      return <Card key={item.id} onPress={() => navigation.navigate('ConsultationDetails', { consultationId: item.id })}>
        <View style={s.rowBetween}><Text style={s.cardTitle}>{pet?.name ?? 'Pet'} · {vet?.name ?? 'Veterinarian'}</Text><Status status={item.status} /></View>
        <Text style={s.meta}>{when(item.scheduledAt)}</Text><Text style={s.body} numberOfLines={2}>{item.reason}</Text>
      </Card>;
    }) : <StateView title={`No ${tab} consultations`} message={tab === 'upcoming' ? 'Find a veterinarian to request an appointment.' : 'Completed consultations will appear here.'} icon="calendar-outline" />}
  </Screen>;
}

export function VetDirectoryScreen({ navigation }: Props<'VetDirectory'>) {
  const { data } = useData();
  const [query, setQuery] = useState('');
  const vets = (data?.users.filter((u) =>
    u.role === 'vet' &&
    u.accountStatus === 'active' &&
    u.vetApprovalStatus === 'approved') ?? []).filter((u) =>
    `${u.name} ${u.clinicName} ${u.specialty}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <Screen contentStyle={s.page}>
    <TextInput accessibilityLabel="Search veterinarians" value={query} onChangeText={setQuery} placeholder="Search name, clinic or specialty" style={s.input} />
    <Text style={s.caption}>Demo directory · {vets.length} veterinarian{vets.length === 1 ? '' : 's'}</Text>
    {vets.length ? vets.map((vet) => <Card key={vet.id} onPress={() => navigation.navigate('VetProfile', { vetId: vet.id })}>
      <View style={s.vetRow}><View style={s.avatar}><Text style={s.avatarText}>{vet.name.split(' ').at(-1)?.[0]}</Text></View>
        <View style={s.flex}><Text style={s.cardTitle}>{vet.name}</Text><Text style={s.meta}>{vet.specialty ?? 'Veterinary care'}</Text><Text style={s.body}>{vet.clinicName}</Text></View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /></View>
    </Card>) : <StateView title="No veterinarians found" message="Try another name, clinic or specialty." icon="search-outline" />}
  </Screen>;
}

export function VetProfileScreen({ route, navigation }: Props<'VetProfile'>) {
  const { data } = useData();
  const vet = data?.users.find((u) =>
    u.id === route.params.vetId &&
    u.role === 'vet' &&
    u.accountStatus === 'active' &&
    u.vetApprovalStatus === 'approved');
  if (!vet) return <Screen scroll={false}><StateView title="Veterinarian unavailable" message="This profile could not be found." /></Screen>;
  return <Screen contentStyle={s.page}>
    <Card style={s.profile}><View style={s.avatarLarge}><Ionicons name="medical" size={32} color={colors.primary} /></View><Text style={s.title}>{vet.name}</Text><Text style={s.meta}>{vet.specialty}</Text><Badge label="Seeded demo profile" tone="info" /></Card>
    <Card><ListRow icon="business-outline" title={vet.clinicName ?? 'Independent veterinarian'} /><ListRow icon="ribbon-outline" title={`${vet.experienceYears ?? 5}+ years experience`} /><ListRow icon="cash-outline" title={`${money(vet.consultationFeeCents ?? 300000)} consultation fee`} /></Card>
    <Text style={s.body}>Book a remote consultation request. Appointment acceptance and all transactions are simulated locally.</Text>
    <PrimaryButton title="Book consultation" onPress={() => navigation.navigate('BookConsultation', { vetId: vet.id })} />
  </Screen>;
}

export function BookConsultationScreen({ route, navigation }: Props<'BookConsultation'>) {
  const { user } = useAuth();
  const { data, saveConsultation, saveNotification } = useData();
  const vets = data?.users.filter((u) =>
    u.role === 'vet' &&
    u.accountStatus === 'active' &&
    u.vetApprovalStatus === 'approved') ?? [];
  const pets = data?.pets.filter((p) => p.ownerId === user?.id) ?? [];
  const [vetId, setVetId] = useState(
    vets.some((item) => item.id === route.params?.vetId) ? route.params!.vetId! : vets[0]?.id ?? '',
  );
  const [petId, setPetId] = useState(
    pets.some((item) => item.id === route.params?.petId) ? route.params!.petId! : pets[0]?.id ?? '',
  );
  const [reason, setReason] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const vet = vets.find((v) => v.id === vetId);
  const submit = async () => {
    const scheduled = new Date(`${date}T${time}`);
    if (!vet || !pets.some((item) => item.id === petId) || reason.trim().length < 5 || !date || !time || Number.isNaN(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
      setError('Choose a pet and vet, enter a reason (5+ characters), and select a future date and time.');
      return;
    }
    setSaving(true);
    const consultation: Consultation = { id: makeId('consult'), ownerId: user!.id, petId, vetId, reason: reason.trim(), scheduledAt: scheduled.toISOString(), status: 'requested', feeCents: vet?.consultationFeeCents ?? 300000 };
    try {
      await saveConsultation(consultation);
      await saveNotification({ id: makeId('notification'), ownerId: user!.id, kind: 'consultation', title: 'Consultation requested', message: `Your request with ${vet?.name} was saved.`, consultationId: consultation.id, petId, createdAt: new Date().toISOString() });
      navigation.replace('BookingConfirmation', { consultationId: consultation.id });
    } finally { setSaving(false); }
  };
  return <Screen contentStyle={s.page} keyboardShouldPersistTaps="handled">
    <Text style={s.caption}>All bookings are demo requests stored on this device.</Text>
    <FormField label="Pet" required>{pets.map((p) => <Choice key={p.id} label={p.name} selected={petId === p.id} onPress={() => setPetId(p.id)} />)}</FormField>
    <FormField label="Veterinarian" required>{vets.map((v) => <Choice key={v.id} label={`${v.name} · ${money(v.consultationFeeCents ?? 300000)}`} selected={vetId === v.id} onPress={() => setVetId(v.id)} />)}</FormField>
    <FormField label="Reason" required><TextInput value={reason} onChangeText={setReason} placeholder="Describe your concern" multiline style={[s.input, s.textarea]} /></FormField>
    <View style={s.split}><FormField label="Date (YYYY-MM-DD)" required><TextInput value={date} onChangeText={setDate} placeholder="2026-08-20" style={s.input} /></FormField><FormField label="Time (HH:MM)" required><TextInput value={time} onChangeText={setTime} placeholder="14:30" style={s.input} /></FormField></View>
    <Card><View style={s.rowBetween}><Text style={s.cardTitle}>Consultation fee</Text><Text style={s.price}>{money(vet?.consultationFeeCents ?? 300000)}</Text></View></Card>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    <PrimaryButton title="Request appointment" loading={saving} onPress={() => void submit()} />
  </Screen>;
}

export function BookingConfirmationScreen({ route, navigation }: Props<'BookingConfirmation'>) {
  return <Screen scroll={false} contentStyle={s.center}><Ionicons name="checkmark-circle" size={76} color={colors.success} /><Text style={s.title}>Request saved</Text><Text style={s.centerText}>Your consultation request is stored locally. A real clinic has not been contacted.</Text><PrimaryButton title="View consultation" onPress={() => navigation.replace('ConsultationDetails', route.params)} /><Pressable onPress={() => navigation.navigate('Consultations')}><Text style={s.link}>Back to consultations</Text></Pressable></Screen>;
}

export function ConsultationDetailsScreen({ route, navigation }: Props<'ConsultationDetails'>) {
  const { user } = useAuth();
  const { data } = useData();
  const item = data?.consultations.find((c) =>
    c.id === route.params.consultationId && c.ownerId === user?.id);
  if (!item) return <Screen scroll={false}><StateView title="Consultation unavailable" /></Screen>;
  const vet = data?.users.find((u) => u.id === item.vetId); const pet = data?.pets.find((p) => p.id === item.petId);
  const chatAllowed = ['scheduled', 'active'].includes(item.status);
  return <Screen contentStyle={s.page}>
    <Card><View style={s.rowBetween}><Text style={s.title}>{pet?.name}</Text><Status status={item.status} /></View><Text style={s.meta}>{vet?.name} · {vet?.clinicName}</Text><Text style={s.meta}>{when(item.scheduledAt)}</Text></Card>
    <Card><Text style={s.cardTitle}>Reason</Text><Text style={s.body}>{item.reason}</Text><View style={s.rowBetween}><Text style={s.meta}>Fee</Text><Text style={s.price}>{money(item.feeCents)}</Text></View></Card>
    <PrimaryButton title={chatAllowed ? 'Open consultation chat' : 'Chat unavailable for this status'} onPress={() => chatAllowed && navigation.navigate('Chat', { consultationId: item.id })} />
    {!data?.payments.some((p) => p.consultationId === item.id && p.status === 'paid') ? <PrimaryButton title="Pay consultation fee" onPress={() => navigation.navigate('Checkout', { consultationId: item.id })} /> : <Badge label="Payment recorded" tone="success" />}
    <Card><Text style={s.cardTitle}>Consultation report</Text><Text style={s.body}>{item.report || 'No report has been saved by the veterinarian.'}</Text></Card>
  </Screen>;
}

export function ChatScreen({ route }: Props<'Chat'>) {
  const { user } = useAuth(); const { data, sendMessage } = useData(); const [body, setBody] = useState(''); const [sending, setSending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const consultation = data?.consultations.find((c) =>
    c.id === route.params.consultationId && c.ownerId === user?.id);
  const allowed = consultation && ['scheduled', 'active'].includes(consultation.status);
  const messages = data?.messages.filter((m) => m.consultationId === route.params.consultationId) ?? [];
  const submit = async () => {
    if (!body.trim() || !user || !consultation) return; setSending(true);
    await sendMessage({ consultationId: consultation.id, senderId: user.id, body: body.trim() }); setBody(''); setSending(false);
    timer.current = setTimeout(() => { void sendMessage({ consultationId: consultation.id, senderId: consultation.vetId, body: 'Thanks for the update. This is an automated demo reply.' }); }, 900);
  };
  if (!allowed) return <Screen scroll={false}><StateView title="Chat is not available" message="Chat opens only for scheduled or active consultations." icon="lock-closed-outline" /></Screen>;
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Screen contentStyle={s.chatPage}>
    <Text style={s.caption}>Local consultation chat · not monitored by a clinic</Text>
    {messages.length ? messages.map((m) => <View key={m.id} style={[s.bubble, m.senderId === user?.id ? s.mine : s.theirs]}><Text style={m.senderId === user?.id ? s.mineText : s.body}>{m.body}</Text><Text style={[s.time, m.senderId === user?.id && { color: '#EEE9FF' }]}>{new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text></View>) : <StateView title="No messages yet" message="Start the conversation with your veterinarian." icon="chatbubbles-outline" />}
  </Screen><View style={s.composer}><TextInput accessibilityLabel="Message" value={body} onChangeText={setBody} placeholder="Type a message…" multiline style={[s.input, s.composerInput]} /><Pressable accessibilityLabel="Send message" disabled={sending || !body.trim()} onPress={() => void submit()} style={s.send}><Ionicons name="send" size={21} color={colors.white} /></Pressable></View></KeyboardAvoidingView>;
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={[s.choice, selected && s.choiceOn]}><Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={colors.primary} /><Text style={s.body}>{label}</Text></Pressable>; }
function Status({ status }: { status: Consultation['status'] }) { const tone = status === 'completed' ? 'success' : status === 'cancelled' ? 'error' : status === 'requested' ? 'warning' : 'primary'; return <Badge label={status.toUpperCase()} tone={tone} />; }

const s = StyleSheet.create({
  flex: { flex: 1 }, page: { padding: spacing.screen, gap: spacing.lg, paddingBottom: spacing.xxxl }, chatPage: { padding: spacing.lg, gap: spacing.md },
  hero: { backgroundColor: colors.primary, borderRadius: radii.xl, padding: spacing.xl, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...typography.h2, color: colors.text }, sub: { ...typography.bodySmall, color: '#EDE9FF' }, cardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text },
  body: { ...typography.bodySmall, color: colors.textSecondary }, meta: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs }, caption: { ...typography.caption, color: colors.textSecondary },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, paddingHorizontal: spacing.md, backgroundColor: colors.white, ...typography.bodySmall, color: colors.text },
  textarea: { minHeight: 100, paddingTop: spacing.md, textAlignVertical: 'top' }, rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  vetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, avatarText: { ...typography.h2, color: colors.primary },
  avatarLarge: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, profile: { alignItems: 'center', gap: spacing.sm }, price: { ...typography.body, fontFamily: 'Poppins_700Bold', color: colors.primary },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, marginBottom: spacing.sm }, choiceOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  split: { gap: spacing.md }, error: { ...typography.bodySmall, color: colors.error }, center: { flex: 1, padding: spacing.xxl, justifyContent: 'center', alignItems: 'center', gap: spacing.lg }, centerText: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary, textAlign: 'center' }, outline: { borderWidth: 1, borderColor: colors.primary, borderRadius: radii.md, padding: spacing.md, marginTop: spacing.md },
  bubble: { maxWidth: '82%', padding: spacing.md, borderRadius: radii.lg }, mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 3 }, theirs: { alignSelf: 'flex-start', backgroundColor: colors.white, borderBottomLeftRadius: 3 }, mineText: { ...typography.bodySmall, color: colors.white }, time: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, alignSelf: 'flex-end' },
  composer: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border }, composerInput: { flex: 1, maxHeight: 100 }, send: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
