import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Badge,
  Card,
  DateTimeField,
  FormField,
  KeyboardScreen,
  ListRow,
  PrimaryButton,
  ProfilePhoto,
  Screen,
  SegmentedControl,
  StateView,
  useToast,
} from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { Consultation, User } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';

type Props<T extends keyof OwnerStackParamList> = NativeStackScreenProps<OwnerStackParamList, T>;
const money = (cents: number) => `PKR ${(cents / 100).toLocaleString()}`;
const when = (value?: string) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Time to be confirmed';

function approvedVets(users: User[] | undefined) {
  return (users ?? []).filter(
    (u) => u.role === 'vet' && u.accountStatus === 'active' && u.vetApprovalStatus === 'approved',
  );
}

export function ConsultationsScreen({ navigation }: Props<'Consultations'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const items = useMemo(
    () =>
      (data?.consultations.filter((c) => c.ownerId === user?.id) ?? [])
        .filter((c) =>
          tab === 'upcoming'
            ? !['completed', 'cancelled'].includes(c.status)
            : ['completed', 'cancelled'].includes(c.status),
        )
        .sort((a, b) => (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? '')),
    [data?.consultations, tab, user?.id],
  );
  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading consultations" /></Screen>;
  if (error && !data) {
    return (
      <Screen scroll={false}>
        <StateView title="Could not load consultations" message={error} actionLabel="Try again" onAction={() => void reload()} />
      </Screen>
    );
  }
  return (
    <Screen contentStyle={s.page}>
      <View style={s.hero}>
        <View>
          <Text style={s.title}>Vet consultations</Text>
          <Text style={s.sub}>Appointments, chat and care history</Text>
        </View>
        <Ionicons name="medical" size={34} color={colors.white} />
      </View>
      <PrimaryButton title="Find a veterinarian" onPress={() => navigation.navigate('VetDirectory')} />
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { label: 'Upcoming', value: 'upcoming' },
          { label: 'Past', value: 'past' },
        ]}
      />
      {items.length ? (
        items.map((item) => {
          const vet = data?.users.find((u) => u.id === item.vetId);
          const pet = data?.pets.find((p) => p.id === item.petId);
          return (
            <Card key={item.id} onPress={() => navigation.navigate('ConsultationDetails', { consultationId: item.id })}>
              <View style={s.rowBetween}>
                <Text style={s.cardTitle}>
                  {pet?.name ?? 'Pet'} · {vet?.name ?? 'Veterinarian'}
                </Text>
                <Status status={item.status} />
              </View>
              <Text style={s.meta}>{when(item.scheduledAt)}</Text>
              <Text style={s.body} numberOfLines={2}>
                {item.reason}
              </Text>
            </Card>
          );
        })
      ) : (
        <StateView
          title={`No ${tab} consultations`}
          message={tab === 'upcoming' ? 'Find a veterinarian to request an appointment.' : 'Completed consultations will appear here.'}
          icon="calendar-outline"
        />
      )}
    </Screen>
  );
}

export function VetDirectoryScreen({ navigation }: Props<'VetDirectory'>) {
  const { data, isLoading, error, reload } = useData();
  const [query, setQuery] = useState('');
  const vets = approvedVets(data?.users).filter((u) =>
    `${u.name} ${u.clinicName ?? ''} ${u.specialty ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading veterinarians" /></Screen>;
  if (error && !data) {
    return (
      <Screen scroll={false}>
        <StateView title="Could not load veterinarians" message={error} actionLabel="Try again" onAction={() => void reload()} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={s.page}>
      <TextInput
        accessibilityLabel="Search veterinarians"
        value={query}
        onChangeText={setQuery}
        placeholder="Search name, clinic or specialty"
        style={s.input}
      />
      <Text style={s.caption}>
        {vets.length} approved veterinarian{vets.length === 1 ? '' : 's'}
      </Text>
      {vets.length ? (
        vets.map((vet) => (
          <Card key={vet.id} onPress={() => navigation.navigate('VetProfile', { vetId: vet.id })}>
            <View style={s.vetRow}>
              <ProfilePhoto
                name={vet.name}
                uri={typeof vet.avatar === 'string' ? vet.avatar : undefined}
                size="md"
                compact
              />
              <View style={s.grow}>
                <Text style={s.cardTitle}>{vet.name}</Text>
                <Text style={s.meta}>{vet.specialty ?? 'Veterinary care'}</Text>
                <Text style={s.body}>{vet.clinicName ?? 'Independent practice'}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </View>
          </Card>
        ))
      ) : (
        <StateView
          title="No veterinarians found"
          message="Approved veterinarians from the server will appear here. Pull to refresh after an admin approval."
          icon="search-outline"
          actionLabel="Refresh"
          onAction={() => void reload()}
        />
      )}
    </Screen>
  );
}

export function VetProfileScreen({ route, navigation }: Props<'VetProfile'>) {
  const { data } = useData();
  const vet = approvedVets(data?.users).find((u) => u.id === route.params.vetId);
  if (!vet) {
    return <Screen scroll={false}><StateView title="Veterinarian unavailable" message="This profile could not be found." /></Screen>;
  }
  return (
    <Screen contentStyle={s.page}>
      <Card style={s.profile}>
        <ProfilePhoto name={vet.name} uri={typeof vet.avatar === 'string' ? vet.avatar : undefined} size="xl" compact />
        <Text style={s.title}>{vet.name}</Text>
        <Text style={s.meta}>{vet.specialty ?? 'Veterinary care'}</Text>
        <Badge label="Approved" tone="success" />
      </Card>
      <Card>
        <ListRow icon="business-outline" title={vet.clinicName ?? 'Independent veterinarian'} />
        <ListRow icon="ribbon-outline" title={`${vet.experienceYears ?? 0}+ years experience`} />
        <ListRow icon="cash-outline" title={`${money(vet.consultationFeeCents ?? 300000)} consultation fee`} />
      </Card>
      <Text style={s.body}>Request a remote consultation. The veterinarian will review and update the appointment status.</Text>
      <PrimaryButton title="Book consultation" onPress={() => navigation.navigate('BookConsultation', { vetId: vet.id })} />
    </Screen>
  );
}

export function BookConsultationScreen({ route, navigation }: Props<'BookConsultation'>) {
  const { user } = useAuth();
  const { data, saveConsultation } = useData();
  const toast = useToast();
  const vets = approvedVets(data?.users);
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
    if (
      !vet ||
      !pets.some((item) => item.id === petId) ||
      reason.trim().length < 5 ||
      !date ||
      !time ||
      Number.isNaN(scheduled.getTime()) ||
      scheduled.getTime() <= Date.now()
    ) {
      const message = 'Choose a pet and vet, enter a reason (5+ characters), and select a future date and time.';
      setError(message);
      toast.warning(message);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const draft: Consultation = {
        id: 'consult-new',
        ownerId: user!.id,
        petId,
        vetId,
        reason: reason.trim(),
        scheduledAt: scheduled.toISOString(),
        status: 'requested',
        feeCents: vet.consultationFeeCents ?? 300000,
      };
      const saved = await saveConsultation(draft);
      toast.success(`${vet.name} will review your request.`, 'Appointment requested');
      navigation.replace('BookingConfirmation', { consultationId: saved.id });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create the consultation.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardScreen style={s.root} contentContainerStyle={s.page} offset={72}>
      <Text style={s.caption}>Your request is saved to the server. The veterinarian is notified after booking.</Text>
      <FormField label="Pet" required>
        {pets.map((p) => (
          <Choice key={p.id} label={p.name} selected={petId === p.id} onPress={() => setPetId(p.id)} />
        ))}
      </FormField>
      <FormField label="Veterinarian" required>
        {vets.map((v) => (
          <Choice
            key={v.id}
            label={`${v.name} · ${money(v.consultationFeeCents ?? 300000)}`}
            selected={vetId === v.id}
            onPress={() => setVetId(v.id)}
          />
        ))}
      </FormField>
      <FormField label="Reason" required>
        <TextInput value={reason} onChangeText={setReason} placeholder="Describe your concern" multiline style={[s.input, s.textarea]} />
      </FormField>
      <View style={s.split}>
        <DateTimeField label="Date" mode="date" required value={date} onChange={setDate} />
        <DateTimeField label="Time" mode="time" required value={time} onChange={setTime} />
      </View>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.cardTitle}>Consultation fee</Text>
          <Text style={s.price}>{money(vet?.consultationFeeCents ?? 300000)}</Text>
        </View>
      </Card>
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <PrimaryButton title="Request appointment" loading={saving} onPress={() => void submit()} />
    </KeyboardScreen>
  );
}

export function BookingConfirmationScreen({ route, navigation }: Props<'BookingConfirmation'>) {
  return (
    <Screen scroll={false} contentStyle={s.center}>
      <Ionicons name="checkmark-circle" size={76} color={colors.success} />
      <Text style={s.title}>Request sent</Text>
      <Text style={s.centerText}>
        Your consultation request was saved. The veterinarian can review it from their appointments list.
      </Text>
      <PrimaryButton
        title="View consultation"
        onPress={() => navigation.replace('ConsultationDetails', route.params)}
      />
      <Pressable onPress={() => navigation.navigate('Consultations')}>
        <Text style={s.link}>Back to consultations</Text>
      </Pressable>
    </Screen>
  );
}

export function ConsultationDetailsScreen({ route, navigation }: Props<'ConsultationDetails'>) {
  const { user } = useAuth();
  const { data } = useData();
  const item = data?.consultations.find((c) => c.id === route.params.consultationId && c.ownerId === user?.id);
  if (!item) return <Screen scroll={false}><StateView title="Consultation unavailable" /></Screen>;
  const vet = data?.users.find((u) => u.id === item.vetId);
  const vetDisplayName = item.vetName?.trim() || vet?.name?.trim() || '';
  const pet = data?.pets.find((p) => p.id === item.petId);
  const chatAllowed = ['scheduled', 'active'].includes(item.status);
  return (
    <Screen contentStyle={s.page}>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.title}>{pet?.name}</Text>
          <Status status={item.status} />
        </View>
        <Text style={s.meta}>
          {vetDisplayName || 'Veterinarian'} · {vet?.clinicName}
        </Text>
        <Text style={s.meta}>{when(item.scheduledAt)}</Text>
      </Card>
      <Card>
        <Text style={s.cardTitle}>Reason</Text>
        <Text style={s.body}>{item.reason}</Text>
        <View style={s.rowBetween}>
          <Text style={s.meta}>Fee</Text>
          <Text style={s.price}>{money(item.feeCents)}</Text>
        </View>
      </Card>
      <PrimaryButton
        title={chatAllowed ? (vetDisplayName ? `Chat with ${vetDisplayName}` : 'Open consultation chat') : 'Chat unavailable for this status'}
        onPress={() =>
          chatAllowed &&
          navigation.navigate('Chat', {
            consultationId: item.id,
            peerName: vetDisplayName || undefined,
          })
        }
      />
      {!data?.payments.some((p) => p.consultationId === item.id && p.status === 'paid') ? (
        <PrimaryButton title="Pay consultation fee" onPress={() => navigation.navigate('Checkout', { consultationId: item.id })} />
      ) : (
        <Badge label="Payment recorded" tone="success" />
      )}
      <Card>
        <Text style={s.cardTitle}>Consultation report</Text>
        <Text style={s.body}>{item.report || 'No report has been saved by the veterinarian.'}</Text>
      </Card>
    </Screen>
  );
}

export function ChatScreen({ route, navigation }: Props<'Chat'>) {
  const { user } = useAuth();
  const { data, sendMessage } = useData();
  const toast = useToast();
  const scrollRef = useRef<ScrollView>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const consultation = data?.consultations.find(
    (c) => c.id === route.params.consultationId && c.ownerId === user?.id,
  );
  const vetName =
    route.params.peerName?.trim() ||
    consultation?.vetName?.trim() ||
    data?.users.find((item) => item.id === consultation?.vetId)?.name?.trim() ||
    '';
  const allowed = consultation && ['scheduled', 'active'].includes(consultation.status);
  const messages = useMemo(
    () =>
      (data?.messages.filter((m) => m.consultationId === route.params.consultationId) ?? []).sort((a, b) =>
        a.sentAt.localeCompare(b.sentAt),
      ),
    [data?.messages, route.params.consultationId],
  );
  const latestId = messages[messages.length - 1]?.id;

  useEffect(() => {
    const title = vetName || 'Chat';
    navigation.setOptions({ title });
    if (vetName && route.params.peerName !== vetName) {
      navigation.setParams({ peerName: vetName });
    }
  }, [navigation, vetName, route.params.peerName]);

  const scrollToLatest = (animated = true) => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  };

  useEffect(() => {
    scrollToLatest();
  }, [messages.length, latestId]);

  const submit = async () => {
    if (!body.trim() || !user || !consultation) return;
    setSending(true);
    try {
      await sendMessage({ consultationId: consultation.id, senderId: user.id, body: body.trim() });
      setBody('');
      scrollToLatest();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  if (!allowed) {
    return (
      <Screen scroll={false}>
        <StateView
          title="Chat is not available"
          message="Chat opens after the veterinarian schedules or activates this consultation."
          icon="lock-closed-outline"
        />
      </Screen>
    );
  }

  return (
    <KeyboardScreen
      style={s.root}
      scroll={false}
      variant="chat"
      offset={88}
      footer={
        <View style={s.composer}>
          <TextInput
            accessibilityLabel="Message"
            value={body}
            onChangeText={setBody}
            placeholder="Type a message…"
            multiline
            textAlignVertical="center"
            style={[s.input, s.composerInput]}
          />
          <Pressable
            accessibilityLabel="Send message"
            disabled={sending || !body.trim()}
            onPress={() => void submit()}
            style={s.send}
          >
            <Ionicons name="send" size={21} color={colors.white} />
          </Pressable>
        </View>
      }
    >
      <ScrollView
        ref={scrollRef}
        style={s.chatScroll}
        contentContainerStyle={s.chatPage}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onContentSizeChange={() => scrollToLatest(false)}
      >
        <View style={s.chatBanner}>
          <Text style={s.chatBannerTitle}>{vetName || 'Veterinarian'}</Text>
          <Text style={s.caption}>Messages sync through the server.</Text>
        </View>
        {messages.length ? (
          messages.map((m) => (
            <View key={m.id} style={[s.bubble, m.senderId === user?.id ? s.mine : s.theirs]}>
              <Text style={m.senderId === user?.id ? s.mineText : s.body}>{m.body}</Text>
              <Text style={[s.time, m.senderId === user?.id && { color: '#EEE9FF' }]}>
                {new Date(m.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          ))
        ) : (
          <StateView title="No messages yet" message="Start the conversation with your veterinarian." icon="chatbubbles-outline" />
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[s.choice, selected && s.choiceOn]}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={20} color={colors.primary} />
      <Text style={s.body}>{label}</Text>
    </Pressable>
  );
}

function Status({ status }: { status: Consultation['status'] }) {
  const tone =
    status === 'completed' ? 'success' : status === 'cancelled' ? 'error' : status === 'requested' ? 'warning' : 'primary';
  return <Badge label={status.toUpperCase()} tone={tone} />;
}

const s = StyleSheet.create({
  root: { flex: 1 },
  page: { padding: spacing.screen, gap: spacing.lg, paddingBottom: spacing.xxxl },
  chatScroll: { flex: 1 },
  chatPage: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  chatBanner: { gap: spacing.xs, marginBottom: spacing.sm },
  chatBannerTitle: { ...typography.h2, fontSize: 18, color: colors.text },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { ...typography.h2, color: colors.text },
  sub: { ...typography.bodySmall, color: '#EDE9FF' },
  cardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text },
  body: { ...typography.bodySmall, color: colors.textSecondary },
  meta: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  caption: { ...typography.caption, color: colors.textSecondary },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
    ...typography.bodySmall,
    color: colors.text,
  },
  textarea: { minHeight: 100, paddingTop: spacing.md, textAlignVertical: 'top' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  vetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...typography.h2, color: colors.primary },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: { alignItems: 'center', gap: spacing.sm },
  price: { ...typography.body, fontFamily: 'Poppins_700Bold', color: colors.primary },
  choice: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    marginBottom: spacing.sm,
  },
  choiceOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  split: { gap: spacing.md },
  error: { ...typography.bodySmall, color: colors.error },
  center: { flex: 1, padding: spacing.xxl, justifyContent: 'center', alignItems: 'center', gap: spacing.lg },
  centerText: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary, textAlign: 'center' },
  bubble: { maxWidth: '82%', padding: spacing.md, borderRadius: radii.lg },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 3 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surfaceMuted, borderBottomLeftRadius: 3 },
  mineText: { ...typography.bodySmall, color: colors.white },
  time: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, alignSelf: 'flex-end' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerInput: { flex: 1, minHeight: 48, maxHeight: 100, paddingVertical: spacing.sm },
  send: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
