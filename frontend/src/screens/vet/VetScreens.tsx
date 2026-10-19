import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, type CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Badge,
  Card,
  ConfirmModal,
  FormField,
  KeyboardScreen,
  ListRow,
  PrimaryButton,
  ProfilePhoto,
  Screen,
  SegmentedControl,
  StateView,
  useLogout,
  useToast,
} from '../../components';
import { useAuth, useData } from '../../contexts';
import { consultationsApi } from '../../api';
import { mapConsultation } from '../../api/mappers';
import { recalledChatPeerName, rememberChatPeerName } from '../../utils/chatPeerNameCache';
import type { VetStackParamList, VetTabParamList } from '../../navigation/types';
import type { Consultation, ConsultationStatus, PaymentStatus, Pet } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';
import { capitalize, formatAge, formatDate, PetImage } from '../owner/OwnerTabs';

type Props<T extends keyof VetStackParamList> = NativeStackScreenProps<VetStackParamList, T>;
type TabProps<T extends keyof VetTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<VetTabParamList, T>,
  NativeStackScreenProps<VetStackParamList>
>;
type QueueTab = 'requested' | 'upcoming' | 'active' | 'history';
type Transition = 'accept' | 'reject' | 'start' | 'complete';

const money = (cents: number) => `PKR ${(cents / 100).toLocaleString()}`;
const when = (value?: string) => value
  ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  : 'Time to be confirmed';

export function VetDashboardScreen({ navigation }: TabProps<'Home'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const { requestLogout } = useLogout();

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const consultations = data?.consultations.filter((item) => item.vetId === user?.id) ?? [];
  const counts = {
    requested: consultations.filter((item) => item.status === 'requested').length,
    scheduled: consultations.filter((item) => item.status === 'scheduled').length,
    active: consultations.filter((item) => item.status === 'active').length,
    completed: consultations.filter((item) => item.status === 'completed').length,
  };
  const upcoming = consultations
    .filter((item) => ['scheduled', 'active'].includes(item.status))
    .sort((a, b) => (a.scheduledAt ?? '').localeCompare(b.scheduledAt ?? ''))
    .slice(0, 3);
  const notices = buildVetNotifications(data, user?.id);
  const readIds = new Set(
    data?.notificationReadState
      .filter((item) => item.userId === user?.id)
      .map((item) => item.notificationId) ?? [],
  );
  const unread = notices.filter((item) => !readIds.has(item.id)).length;

  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading practice dashboard" /></Screen>;
  if (error && !data) return <Screen scroll={false}><StateView title="Could not load your dashboard" message={error} actionLabel="Try again" onAction={() => void reload()} /></Screen>;
  return (
    <Screen contentStyle={s.page}>
      <View style={s.dashboardHero}>
        <ProfilePhoto name={user?.name} uri={user?.avatar} size="md" />
        <View style={s.flex}>
          <Text style={s.heroEyebrow}>VETERINARIAN PORTAL</Text>
          <Text style={s.heroTitle}>Good day, {user?.name.split(' ')[1] ?? user?.name ?? 'Doctor'}</Text>
          <Text style={s.heroSub}>{user?.clinicName ?? 'Independent practice'}</Text>
        </View>
        <Pressable accessibilityLabel={`${unread} notifications`} onPress={() => navigation.navigate('VetNotifications')} style={s.notificationButton}>
          <Ionicons name="notifications-outline" size={25} color={colors.white} />
          {unread ? <View style={s.notificationDot}><Text style={s.notificationCount}>{Math.min(unread, 9)}</Text></View> : null}
        </Pressable>
      </View>
      <View style={s.statGrid}>
        <Stat label="Requested" value={counts.requested} tone={colors.warning} />
        <Stat label="Scheduled" value={counts.scheduled} tone={colors.primary} />
        <Stat label="Active" value={counts.active} tone={colors.info} />
        <Stat label="Completed" value={counts.completed} tone={colors.success} />
      </View>
      <SectionHeader title="Upcoming consultations" action="View queue" onPress={() => navigation.navigate('Appointments')} />
      {upcoming.length ? upcoming.map((item) => (
        <ConsultationCard key={item.id} item={item} data={data} onPress={() => navigation.navigate('AppointmentDetails', { consultationId: item.id })} />
      )) : <StateView title="No upcoming consultations" message="Accepted appointments will appear here." icon="calendar-outline" />}
      <Text style={s.sectionTitle}>Practice shortcuts</Text>
      <View style={s.actionGrid}>
        <Action icon="calendar-outline" title="Appointments" onPress={() => navigation.navigate('Appointments')} />
        <Action icon="paw-outline" title="Patients" onPress={() => navigation.navigate('Patients')} />
        <Action icon="chatbubbles-outline" title="Client chat" onPress={() => navigation.navigate('ClientChat')} />
        <Action icon="log-out-outline" title="Log out" color={colors.error} onPress={requestLogout} />
      </View>
    </Screen>
  );
}

function ownerDisplayFor(item: Consultation, data: ReturnType<typeof useData>['data']) {
  const owner = data?.users.find((candidate) => candidate.id === item.ownerId);
  const cleaned = [item.ownerName, owner?.name, recalledChatPeerName(item.id, 'owner')]
    .map((value) => value?.trim() || '')
    .find((value) => value && !/^[a-f\d]{24}$/i.test(value));
  return cleaned || '';
}

export function VetClientChatScreen({ navigation }: TabProps<'ClientChat'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const threads = useMemo(() => {
    const mine = (data?.consultations.filter((item) => item.vetId === user?.id) ?? []).filter((item) => {
      if (['scheduled', 'active'].includes(item.status)) return true;
      return (data?.messages ?? []).some((message) => message.consultationId === item.id);
    });
    return mine
      .map((item) => {
        const messages = (data?.messages.filter((message) => message.consultationId === item.id) ?? [])
          .sort((a, b) => a.sentAt.localeCompare(b.sentAt));
        const last = messages[messages.length - 1];
        const pet = data?.pets.find((candidate) => candidate.id === item.petId);
        return {
          item,
          pet,
          ownerName: ownerDisplayFor(item, data),
          last,
          preview: last?.body?.trim() || 'No messages yet — tap to start the conversation.',
          sortKey: last?.sentAt ?? item.scheduledAt ?? item.startedAt ?? '',
        };
      })
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  }, [data, user?.id]);

  if (isLoading && !data) {
    return (
      <Screen scroll={false}>
        <StateView loading title="Loading client chats" />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen scroll={false}>
        <StateView title="Could not load chats" message={error} actionLabel="Try again" onAction={() => void reload()} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={s.page}>
      <View>
        <Text style={s.title}>Client chat</Text>
        <Text style={s.meta}>Conversations with pet owners for scheduled and active consultations.</Text>
      </View>
      {threads.length ? (
        threads.map((thread) => (
          <Card
            key={thread.item.id}
            onPress={() =>
              navigation.navigate('VetChat', {
                consultationId: thread.item.id,
                peerName: thread.ownerName || undefined,
              })
            }
            style={s.consultCard}
          >
            <View style={s.between}>
              <View style={[s.petRow, s.flex]}>
                {thread.pet ? <PetImage pet={thread.pet} /> : null}
                <View style={s.flex}>
                  <Text style={s.cardTitle}>{thread.ownerName || 'Pet owner'}</Text>
                  <Text style={s.meta}>{thread.pet?.name ? `Pet: ${thread.pet.name}` : 'Patient'}</Text>
                </View>
              </View>
              <Status status={thread.item.status} />
            </View>
            <Text style={s.reason} numberOfLines={2}>{thread.preview}</Text>
            <Text style={s.caption}>
              {thread.last ? when(thread.last.sentAt) : when(thread.item.scheduledAt)}
            </Text>
          </Card>
        ))
      ) : (
        <StateView
          title="No client chats yet"
          message="Chats appear here after you schedule or start a consultation."
          icon="chatbubbles-outline"
        />
      )}
    </Screen>
  );
}

export function AppointmentsScreen({ navigation }: Props<'Appointments'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const [tab, setTab] = useState<QueueTab>('requested');
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const items = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (data?.consultations.filter((item) => item.vetId === user?.id) ?? [])
      .filter((item) => {
        if (tab === 'requested') return item.status === 'requested';
        if (tab === 'upcoming') return item.status === 'scheduled';
        if (tab === 'active') return item.status === 'active';
        return ['completed', 'cancelled'].includes(item.status);
      })
      .filter((item) => {
        const pet = data?.pets.find((candidate) => candidate.id === item.petId);
        const owner = data?.users.find((candidate) => candidate.id === item.ownerId);
        return `${pet?.name ?? ''} ${owner?.name ?? ''} ${item.reason}`.toLowerCase().includes(search);
      })
      .sort((a, b) => (a.scheduledAt ?? '').localeCompare(b.scheduledAt ?? ''));
  }, [data, query, tab, user?.id]);

  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading consultation queue" /></Screen>;
  if (error && !data) return <Screen scroll={false} safeTop={false}><StateView title="Could not load appointments" message={error} actionLabel="Try again" onAction={() => void reload()} /></Screen>;
  return (
    <Screen safeTop={false} contentStyle={s.page}>
      <TextInput accessibilityLabel="Search appointments" value={query} onChangeText={setQuery} placeholder="Search pet, owner or reason" placeholderTextColor={colors.textMuted} style={s.input} />
      <SegmentedControl value={tab} onChange={setTab} options={[
        { label: 'Requested', value: 'requested' },
        { label: 'Upcoming', value: 'upcoming' },
        { label: 'Active', value: 'active' },
        { label: 'History', value: 'history' },
      ]} />
      <Text style={s.caption}>{items.length} consultation{items.length === 1 ? '' : 's'}</Text>
      {items.length ? items.map((item) => (
        <ConsultationCard key={item.id} item={item} data={data} onPress={() => navigation.navigate('AppointmentDetails', { consultationId: item.id })} />
      )) : <StateView title={`No ${tab} consultations`} message={query ? 'Try a different search.' : 'Consultations in this stage will appear here.'} icon="file-tray-outline" />}
    </Screen>
  );
}

export function AppointmentDetailsScreen({ route, navigation }: Props<'AppointmentDetails'>) {
  const { user } = useAuth();
  const { data, isLoading, saveConsultation } = useData();
  const toast = useToast();
  const [transition, setTransition] = useState<Transition | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const consultationId = route.params.consultationId;
  const [prefetchedOwnerName, setPrefetchedOwnerName] = useState(
    () => recalledChatPeerName(consultationId, 'owner'),
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const raw = await consultationsApi.getRaw(consultationId);
        const name = mapConsultation(raw).ownerName?.trim();
        if (!cancelled && name) {
          rememberChatPeerName(consultationId, 'owner', name);
          setPrefetchedOwnerName(name);
        }
      } catch {
        // Keep existing fallbacks.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [consultationId]);

  const item = data?.consultations.find((candidate) => candidate.id === consultationId && candidate.vetId === user?.id);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading appointment" /></Screen>;
  if (!item) return <Screen scroll={false} safeTop={false}><StateView title="Appointment not found" message="It may no longer be assigned to this account." actionLabel="Back to queue" onAction={() => navigation.navigate('Appointments')} /></Screen>;
  const pet = data?.pets.find((candidate) => candidate.id === item.petId);
  const owner = data?.users.find((candidate) => candidate.id === item.ownerId);
  const ownerDisplayName = [
    item.ownerName,
    owner?.name,
    prefetchedOwnerName,
    recalledChatPeerName(item.id, 'owner'),
  ]
    .map((value) => value?.trim() || '')
    .find((value) => value && !/^[a-f\d]{24}$/i.test(value)) || '';
  const payment = data?.payments.filter((candidate) => candidate.consultationId === item.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  const applyTransition = async () => {
    if (!transition) return;
    setSaving(true); setMessage('');
    const now = new Date().toISOString();
    const next: Consultation = transition === 'accept'
      ? { ...item, status: 'scheduled' }
      : transition === 'reject'
        ? { ...item, status: 'cancelled' }
        : transition === 'start'
          ? { ...item, status: 'active', startedAt: now }
          : { ...item, status: 'completed', completedAt: now };
    try {
      await saveConsultation(next);
      setMessage(`Consultation ${next.status}.`);
      toast.success(
        transition === 'accept'
          ? 'The owner can chat once the visit is scheduled.'
          : `Consultation marked as ${next.status}.`,
        transition === 'accept' ? 'Appointment accepted' : 'Status updated',
      );
      setTransition(null);
    } catch {
      setMessage('Could not update this consultation. Try again.');
      toast.error('Could not update this consultation.');
    } finally {
      setSaving(false);
    }
  };
  const transitionCopy = getTransitionCopy(transition, pet?.name);
  return (
    <Screen safeTop={false} contentStyle={s.page}>
      <Card style={s.summaryCard}>
        <View style={s.between}><View style={s.petRow}>{pet ? <PetImage pet={pet} /> : null}<View style={s.flex}><Text style={s.title}>{pet?.name ?? 'Patient'}</Text><Text style={s.meta}>{pet ? `${pet.breed ?? capitalize(pet.species)} · ${formatAge(pet.birthDate)}` : 'Profile unavailable'}</Text></View></View><Status status={item.status} /></View>
        <View style={s.divider} />
        <ListRow icon="person-outline" title={ownerDisplayName || 'Owner unavailable'} subtitle={[owner?.phone, owner?.email].filter(Boolean).join(' · ')} />
      </Card>
      <Card style={s.gap}>
        <Info label="Reason for consultation" value={item.reason} />
        <Info label="Scheduled" value={when(item.scheduledAt)} />
        <Info label="Consultation fee" value={money(item.feeCents)} />
        <View style={s.between}><Text style={s.meta}>Payment</Text><PaymentBadge status={payment?.status} /></View>
      </Card>
      {message ? <Text accessibilityRole="alert" style={message.startsWith('Could') ? s.error : s.success}>{message}</Text> : null}
      {item.status === 'requested' ? <View style={s.buttonRow}><PrimaryButton title="Accept" onPress={() => setTransition('accept')} style={s.flex} /><Pressable accessibilityRole="button" onPress={() => setTransition('reject')} style={s.rejectButton}><Text style={s.rejectText}>Reject</Text></Pressable></View> : null}
      {item.status === 'scheduled' ? <PrimaryButton title="Start consultation" onPress={() => setTransition('start')} /> : null}
      {item.status === 'active' ? <PrimaryButton title="Complete consultation" onPress={() => setTransition('complete')} /> : null}
      <Card style={s.menuCard}>
        <ListRow
          icon="chatbubbles-outline"
          title={ownerDisplayName ? ownerDisplayName : 'Consultation chat'}
          subtitle={
            ['scheduled', 'active'].includes(item.status)
              ? ownerDisplayName
                ? `Message ${ownerDisplayName}`
                : 'Message the pet owner'
              : 'Available for scheduled and active care'
          }
          onPress={() =>
            navigation.navigate('VetChat', {
              consultationId: item.id,
              peerName: ownerDisplayName || undefined,
            })
          }
        />
        <View style={s.divider} />
        <ListRow icon="document-text-outline" title="Consultation report" subtitle={item.report ? 'Review or update report' : 'Add clinical notes and recommendations'} onPress={() => navigation.navigate('ConsultationReport', { consultationId: item.id })} />
        <View style={s.divider} />
        <ListRow icon="medkit-outline" title="Patient health history" subtitle="Vaccines, reminders, symptoms and diet" onPress={() => navigation.navigate('PatientHealthRecords', { petId: item.petId })} />
      </Card>
      <ConfirmModal visible={Boolean(transition)} destructive={transition === 'reject'} loading={saving} title={transitionCopy.title} message={transitionCopy.message} confirmLabel={transitionCopy.label} onCancel={() => setTransition(null)} onConfirm={() => void applyTransition()} />
    </Screen>
  );
}

export function VetChatScreen({ route, navigation }: Props<'VetChat'>) {
  const { user } = useAuth();
  const { data, isLoading, sendMessage } = useData();
  const toast = useToast();
  const scrollRef = useRef<ScrollView>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [fetchedOwnerName, setFetchedOwnerName] = useState(
    () => recalledChatPeerName(route.params.consultationId, 'owner'),
  );
  const [nameResolved, setNameResolved] = useState(
    () => Boolean(recalledChatPeerName(route.params.consultationId, 'owner') || route.params.peerName?.trim()),
  );

  const consultation = useMemo(
    () =>
      data?.consultations.find(
        (item) => item.id === route.params.consultationId && (!user?.id || item.vetId === user.id),
      ),
    [data?.consultations, route.params.consultationId, user?.id],
  );
  const allowed = consultation && ['scheduled', 'active'].includes(consultation.status);
  const pet = data?.pets.find((item) => item.id === consultation?.petId);

  const messages = useMemo(
    () =>
      (data?.messages.filter((item) => item.consultationId === route.params.consultationId) ?? []).sort((a, b) =>
        a.sentAt.localeCompare(b.sentAt),
      ),
    [data?.messages, route.params.consultationId],
  );

  const ownerName = useMemo(() => {
    const clean = (value?: string) => {
      const trimmed = value?.trim() || '';
      return trimmed && !/^[a-f\d]{24}$/i.test(trimmed) ? trimmed : '';
    };
    const fromRoute = clean(route.params.peerName);
    const fromCache = clean(recalledChatPeerName(route.params.consultationId, 'owner'));
    const fromConsultation = clean(consultation?.ownerName);
    const fromUsers = clean(
      data?.users.find((item) => item.id === consultation?.ownerId)?.name ||
        data?.users.find((item) => item.id === pet?.ownerId)?.name,
    );
    const fromMessages = clean(
      messages.find((item) => item.senderId && item.senderId !== user?.id && item.senderName)?.senderName,
    );
    const fromFetch = clean(fetchedOwnerName);
    return fromRoute || fromCache || fromConsultation || fromUsers || fromMessages || fromFetch;
  }, [
    route.params.peerName,
    route.params.consultationId,
    consultation?.ownerName,
    consultation?.ownerId,
    pet?.ownerId,
    data?.users,
    messages,
    user?.id,
    fetchedOwnerName,
  ]);

  const displayName = ownerName || (nameResolved ? (pet?.name ? `${pet.name}'s owner` : 'Owner') : 'Loading…');

  // Resolve owner name from list + detail; cache survives remounts.
  useEffect(() => {
    let cancelled = false;
    const consultationId = route.params.consultationId;
    if (!consultationId) {
      setNameResolved(true);
      return undefined;
    }

    void (async () => {
      const applyName = (name: string) => {
        if (!name || cancelled || /^[a-f\d]{24}$/i.test(name.trim())) return;
        rememberChatPeerName(consultationId, 'owner', name);
        setFetchedOwnerName(name);
        setNameResolved(true);
      };

      if (ownerName) {
        applyName(ownerName);
        return;
      }

      try {
        const rows = await consultationsApi.listRaw();
        if (cancelled) return;
        const row = rows.find((item) => mapConsultation(item).id === consultationId);
        if (row) {
          const mapped = mapConsultation(row);
          if (mapped.ownerName) {
            applyName(mapped.ownerName);
            return;
          }
        }

        const raw = await consultationsApi.getRaw(consultationId);
        if (cancelled) return;
        const mapped = mapConsultation(raw);
        if (mapped.ownerName) {
          applyName(mapped.ownerName);
          return;
        }
      } catch {
        // fall through to resolved fallback
      }

      if (!cancelled) setNameResolved(true);
    })();

    return () => {
      cancelled = true;
    };
    // Intentionally only re-run when the consultation changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params.consultationId]);

  useEffect(() => {
    if (!ownerName) return;
    rememberChatPeerName(route.params.consultationId, 'owner', ownerName);
    navigation.setOptions({ title: ownerName });
    if (route.params.peerName !== ownerName) {
      navigation.setParams({ peerName: ownerName });
    }
  }, [navigation, ownerName, route.params.consultationId, route.params.peerName]);

  const latestId = messages[messages.length - 1]?.id;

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
    setError('');
    try {
      await sendMessage({ consultationId: consultation.id, senderId: user.id, body: body.trim() });
      setBody('');
      scrollToLatest();
    } catch {
      setError('Message could not be sent. Try again.');
      toast.error('Message could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  };

  if (isLoading && !data) {
    return (
      <Screen scroll={false} safeTop={false}>
        <StateView loading title="Loading messages" />
      </Screen>
    );
  }
  if (!allowed) {
    return (
      <Screen scroll={false} safeTop={false}>
        <StateView
          title="Chat is unavailable"
          message="Chat is available only for scheduled and active consultations."
          icon="lock-closed-outline"
        />
      </Screen>
    );
  }

  return (
    <KeyboardScreen
      style={s.flex}
      scroll={false}
      variant="chat"
      offset={88}
      footer={
        <>
          {error ? (
            <Text accessibilityRole="alert" style={[s.error, s.composerError]}>
              {error}
            </Text>
          ) : null}
          <View style={s.composer}>
            <TextInput
              accessibilityLabel="Message owner"
              value={body}
              onChangeText={setBody}
              placeholder="Type a message…"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="center"
              maxLength={1000}
              style={[s.input, s.composerInput]}
            />
            <Pressable
              accessibilityLabel="Send message"
              accessibilityRole="button"
              disabled={sending || !body.trim()}
              onPress={() => void submit()}
              style={[s.send, (sending || !body.trim()) && s.disabled]}
            >
              <Ionicons name="send" size={21} color={colors.white} />
            </Pressable>
          </View>
        </>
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
          <Text style={s.chatBannerTitle}>{displayName}</Text>
          {pet?.name ? <Text style={s.caption}>Pet: {pet.name}</Text> : null}
        </View>
        {messages.length ? (
          messages.map((item) => {
            const mine = item.senderId === user?.id;
            return (
              <View key={item.id} style={[s.bubble, mine ? s.vetBubble : s.ownerBubble]}>
                <Text style={[s.bubbleText, mine && s.vetBubbleText]}>{item.body}</Text>
                <Text style={[s.time, mine && s.vetTime]}>
                  {new Date(item.sentAt).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            );
          })
        ) : (
          <StateView
            title="No messages yet"
            message="Send a message to begin this consultation."
            icon="chatbubbles-outline"
          />
        )}
      </ScrollView>
    </KeyboardScreen>
  );
}

export function PatientsScreen({ navigation }: Props<'Patients'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const [query, setQuery] = useState('');
  const pets = useMemo(() => {
    const ids = new Set(data?.consultations.filter((item) => item.vetId === user?.id).map((item) => item.petId) ?? []);
    return (data?.pets.filter((pet) => ids.has(pet.id)) ?? []).filter((pet) => {
      const owner = data?.users.find((item) => item.id === pet.ownerId);
      return `${pet.name} ${pet.breed} ${pet.species} ${owner?.name}`.toLowerCase().includes(query.trim().toLowerCase());
    });
  }, [data, query, user?.id]);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading patients" /></Screen>;
  if (error && !data) return <Screen scroll={false} safeTop={false}><StateView title="Could not load patients" message={error} actionLabel="Try again" onAction={() => void reload()} /></Screen>;
  return <Screen safeTop={false} contentStyle={s.page}>
    <TextInput accessibilityLabel="Search patients" value={query} onChangeText={setQuery} placeholder="Search patient, breed or owner" placeholderTextColor={colors.textMuted} style={s.input} />
    <Text style={s.caption}>{pets.length} patient{pets.length === 1 ? '' : 's'} from your consultations</Text>
    {pets.length ? pets.map((pet) => {
      const owner = data?.users.find((item) => item.id === pet.ownerId);
      const visits = data?.consultations.filter((item) => item.vetId === user?.id && item.petId === pet.id).length ?? 0;
      return <Card key={pet.id} onPress={() => navigation.navigate('PatientDetails', { petId: pet.id })} style={s.patientCard}><PetImage pet={pet} /><View style={s.flex}><Text style={s.cardTitle}>{pet.name}</Text><Text style={s.meta}>{pet.breed ?? capitalize(pet.species)} · {owner?.name ?? 'Owner unavailable'}</Text><Text style={s.caption}>{visits} consultation{visits === 1 ? '' : 's'}</Text></View><Ionicons name="chevron-forward" size={20} color={colors.textMuted} /></Card>;
    }) : <StateView title="No patients found" message={query ? 'Try a different search.' : 'Patients appear after a consultation is assigned to you.'} icon="paw-outline" />}
  </Screen>;
}

export function PatientDetailsScreen({ route, navigation }: Props<'PatientDetails'>) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const linked = data?.consultations.some((item) => item.vetId === user?.id && item.petId === route.params.petId);
  const pet = linked ? data?.pets.find((item) => item.id === route.params.petId) : undefined;
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading patient" /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Patient not found" actionLabel="Back to patients" onAction={() => navigation.navigate('Patients')} /></Screen>;
  const owner = data?.users.find((item) => item.id === pet.ownerId);
  const consultations = data?.consultations.filter((item) => item.vetId === user?.id && item.petId === pet.id).sort((a, b) => (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? '')) ?? [];
  return <Screen safeTop={false} contentStyle={s.page}>
    <View style={s.patientHero}><PetImage pet={pet} large /><Text style={s.title}>{pet.name}</Text><Text style={s.meta}>{pet.breed ?? capitalize(pet.species)} · {formatAge(pet.birthDate)}</Text></View>
    <Card style={s.gap}>
      <Text style={s.cardTitle}>Patient profile</Text>
      <Info label="Sex" value={capitalize(pet.sex)} /><Info label="Weight" value={pet.weightKg ? `${pet.weightKg} kg` : 'Not recorded'} /><Info label="Color" value={pet.color ?? 'Not recorded'} /><Info label="Microchip" value={pet.microchipId ?? 'Not recorded'} />
    </Card>
    <Card style={s.menuCard}><ListRow icon="person-outline" title={owner?.name ?? 'Owner unavailable'} subtitle={[owner?.phone, owner?.email].filter(Boolean).join(' · ')} /></Card>
    <PrimaryButton title="Open health records" onPress={() => navigation.navigate('PatientHealthRecords', { petId: pet.id })} />
    <Text style={s.sectionTitle}>Consultation history</Text>
    {consultations.map((item) => <ConsultationCard key={item.id} item={item} data={data} onPress={() => navigation.navigate('AppointmentDetails', { consultationId: item.id })} />)}
  </Screen>;
}

export function PatientHealthRecordsScreen({ route, navigation }: Props<'PatientHealthRecords'>) {
  const { user } = useAuth();
  const { data, isLoading } = useData();
  const linked = data?.consultations.some((item) => item.vetId === user?.id && item.petId === route.params.petId);
  const pet = linked ? data?.pets.find((item) => item.id === route.params.petId) : undefined;
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading health records" /></Screen>;
  if (!pet) return <Screen scroll={false} safeTop={false}><StateView title="Records unavailable" actionLabel="Go back" onAction={navigation.goBack} /></Screen>;
  const vaccinations = data?.vaccinations.filter((item) => item.petId === pet.id) ?? [];
  const reminders = data?.reminders.filter((item) => item.petId === pet.id) ?? [];
  const symptoms = data?.symptomChecks.filter((item) => item.petId === pet.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) ?? [];
  const diets = data?.dietPlans.filter((item) => item.petId === pet.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) ?? [];
  return <Screen safeTop={false} contentStyle={s.page}>
    <View style={s.petRow}><PetImage pet={pet} /><View><Text style={s.title}>{pet.name}'s records</Text><Text style={s.meta}>Owner-maintained local health information</Text></View></View>
    <RecordSection title="Vaccinations" icon="shield-checkmark-outline" count={vaccinations.length}>
      {vaccinations.map((item) => <RecordRow key={item.id} title={item.vaccine} subtitle={`${capitalize(item.status)} · ${formatDate(item.nextDueAt ?? item.administeredAt)}`} />)}
    </RecordSection>
    <RecordSection title="Reminders" icon="alarm-outline" count={reminders.length}>
      {reminders.map((item) => <RecordRow key={item.id} title={item.title} subtitle={`${capitalize(item.kind)} · ${formatDate(item.dueAt)}`} />)}
    </RecordSection>
    <RecordSection title="Symptom checks" icon="pulse-outline" count={symptoms.length}>
      {symptoms.map((item) => <RecordRow key={item.id} title={`${capitalize(item.urgency)} urgency`} subtitle={`${item.summary} · ${formatDate(item.createdAt)}`} />)}
    </RecordSection>
    <RecordSection title="Diet plans" icon="restaurant-outline" count={diets.length}>
      {diets.map((item) => <RecordRow key={item.id} title={item.title} subtitle={`${item.dailyCalories ?? '—'} kcal/day · ${item.items.length} meals`} />)}
    </RecordSection>
  </Screen>;
}

export function ConsultationReportScreen({ route, navigation }: Props<'ConsultationReport'>) {
  const { user } = useAuth();
  const { data, saveConsultation } = useData();
  const item = data?.consultations.find((candidate) => candidate.id === route.params.consultationId && candidate.vetId === user?.id);
  const [report, setReport] = useState(item?.report ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (!item) return <Screen scroll={false} safeTop={false}><StateView title="Consultation unavailable" actionLabel="Go back" onAction={navigation.goBack} /></Screen>;
  const save = async () => {
    setSubmitted(true); setError('');
    if (report.trim().length < 10) return;
    setSaving(true);
    try {
      await saveConsultation({ ...item, report: report.trim() });
      navigation.goBack();
    } catch {
      setError('Could not save this report. Try again.');
    } finally {
      setSaving(false);
    }
  };
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Screen safeTop={false} contentStyle={s.page}>
    <Text style={s.lead}>Record observations and recommendations. This report remains on this device.</Text>
    <FormField label="Clinical report" required error={submitted && report.trim().length < 10 ? 'Enter at least 10 characters.' : undefined}>
      <TextInput accessibilityLabel="Clinical report" value={report} onChangeText={setReport} multiline numberOfLines={10} textAlignVertical="top" placeholder="Assessment, advice, follow-up…" placeholderTextColor={colors.textMuted} style={[s.input, s.reportInput]} />
    </FormField>
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    <PrimaryButton title="Save report" loading={saving} onPress={() => void save()} />
  </Screen></KeyboardAvoidingView>;
}

export function VetNotificationsScreen({ navigation }: Props<'VetNotifications'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload, markUserNotificationsRead } = useData();
  const notifications = buildVetNotifications(data, user?.id);
  const notificationKey = notifications.map((item) => item.id).join('|');
  useEffect(() => {
    if (user && notifications.length) {
      void markUserNotificationsRead(user.id, notifications.map((item) => item.id));
    }
  }, [markUserNotificationsRead, notificationKey, user]);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading notifications" /></Screen>;
  if (error && !data) return <Screen scroll={false} safeTop={false}><StateView title="Could not load notifications" message={error} actionLabel="Try again" onAction={() => void reload()} /></Screen>;
  return <Screen safeTop={false} contentStyle={s.page}>
    <Text style={s.caption}>Updates are derived from your locally stored consultations, messages and payments.</Text>
    {notifications.length ? notifications.map((item) => <Card key={item.id} onPress={() => navigation.navigate(item.route, { consultationId: item.consultationId })} style={s.notificationCard}><View style={[s.noticeIcon, { backgroundColor: item.color + '18' }]}><Ionicons name={item.icon} size={22} color={item.color} /></View><View style={s.flex}><Text style={s.cardTitle}>{item.title}</Text><Text style={s.meta}>{item.message}</Text><Text style={s.caption}>{when(item.at)}</Text></View><Ionicons name="chevron-forward" size={19} color={colors.textMuted} /></Card>) : <StateView title="You're all caught up" message="Consultation and payment updates will appear here." icon="notifications-outline" />}
  </Screen>;
}

export function VetProfileScreen({ navigation }: TabProps<'Profile'>) {
  const { user } = useAuth();
  const { requestLogout } = useLogout();
  if (!user) return <Screen scroll={false}><StateView title="Profile unavailable" /></Screen>;
  return (
    <Screen contentStyle={s.page}>
      <View style={s.profileHero}>
        <ProfilePhoto name={user.name} uri={user.avatar} size="xl" editable />
        <Text style={s.title}>{user.name}</Text>
        <Text style={s.meta}>{user.specialty ?? 'Veterinary medicine'}</Text>
        <Badge label="VETERINARIAN" tone="primary" />
      </View>
      <Card style={s.menuCard}>
        <ListRow icon="business-outline" title={user.clinicName ?? 'Independent practice'} subtitle="Clinic" />
        <View style={s.divider} />
        <ListRow icon="ribbon-outline" title={user.qualification ?? 'Qualification not added'} subtitle={`${user.experienceYears ?? 0} years experience`} />
        <View style={s.divider} />
        <ListRow icon="mail-outline" title={user.email} subtitle={user.phone ?? 'Phone not added'} />
        <View style={s.divider} />
        <ListRow icon="cash-outline" title={money(user.consultationFeeCents ?? 0)} subtitle="Consultation fee" />
      </Card>
      <PrimaryButton title="Edit profile & settings" onPress={() => navigation.navigate('EditVetProfile')} />
      <Pressable accessibilityRole="button" onPress={requestLogout} style={s.logoutButton}>
        <Ionicons name="log-out-outline" size={20} color={colors.error} />
        <Text style={s.logoutText}>Log out</Text>
      </Pressable>
    </Screen>
  );
}

export function EditVetProfileScreen({ navigation }: Props<'EditVetProfile'>) {
  const { user } = useAuth();
  const { saveUser } = useData();
  const [form, setForm] = useState({
    name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', clinicName: user?.clinicName ?? '',
    qualification: user?.qualification ?? '', specialty: user?.specialty ?? '', experience: user?.experienceYears?.toString() ?? '', fee: user ? (user.consultationFeeCents ?? 0) / 100 + '' : '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const errors = {
    name: form.name.trim() ? '' : 'Name is required.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? '' : 'Enter a valid email.',
    clinicName: form.clinicName.trim() ? '' : 'Clinic name is required.',
    specialty: form.specialty.trim() ? '' : 'Specialty is required.',
    experience: Number(form.experience) >= 0 && Number(form.experience) <= 80 ? '' : 'Enter 0–80 years.',
    fee: Number(form.fee) >= 0 && Number(form.fee) <= 1000000 ? '' : 'Enter a valid fee.',
  };
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const save = async () => {
    setSubmitted(true); setSaveError('');
    if (!user || Object.values(errors).some(Boolean)) return;
    setSaving(true);
    try {
      await saveUser({ ...user, name: form.name.trim(), email: form.email.trim().toLowerCase(), phone: form.phone.trim() || undefined, clinicName: form.clinicName.trim(), qualification: form.qualification.trim() || undefined, specialty: form.specialty.trim(), experienceYears: Number(form.experience), consultationFeeCents: Math.round(Number(form.fee) * 100) });
      navigation.goBack();
    } catch {
      setSaveError('Could not save your profile. Try again.');
    } finally {
      setSaving(false);
    }
  };
  const fields: Array<{ key: keyof typeof form; label: string; required?: boolean; keyboard?: 'default' | 'email-address' | 'phone-pad' | 'decimal-pad' }> = [
    { key: 'name', label: 'Full name', required: true }, { key: 'email', label: 'Email', required: true, keyboard: 'email-address' },
    { key: 'phone', label: 'Phone', keyboard: 'phone-pad' }, { key: 'clinicName', label: 'Clinic name', required: true },
    { key: 'qualification', label: 'Qualification' }, { key: 'specialty', label: 'Specialty', required: true },
    { key: 'experience', label: 'Years of experience', required: true, keyboard: 'decimal-pad' }, { key: 'fee', label: 'Consultation fee (PKR)', required: true, keyboard: 'decimal-pad' },
  ];
  return <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Screen safeTop={false} contentStyle={s.page}>
    <ProfilePhoto name={user?.name} uri={user?.avatar} size="xl" editable />
    {fields.map((field) => <FormField key={field.key} label={field.label} required={field.required} error={submitted ? errors[field.key as keyof typeof errors] : undefined}><TextInput accessibilityLabel={field.label} value={form[field.key]} onChangeText={(value) => set(field.key, value)} keyboardType={field.keyboard} autoCapitalize={field.key === 'email' ? 'none' : 'words'} placeholderTextColor={colors.textMuted} style={s.input} /></FormField>)}
    {saveError ? <Text accessibilityRole="alert" style={s.error}>{saveError}</Text> : null}
    <PrimaryButton title="Save profile" loading={saving} onPress={() => void save()} />
  </Screen></KeyboardAvoidingView>;
}

function ConsultationCard({ item, data, onPress }: { item: Consultation; data: ReturnType<typeof useData>['data']; onPress: () => void }) {
  const pet = data?.pets.find((candidate) => candidate.id === item.petId);
  const owner = data?.users.find((candidate) => candidate.id === item.ownerId);
  return <Card onPress={onPress} style={s.consultCard}><View style={s.between}><View style={[s.petRow, s.flex]}>{pet ? <PetImage pet={pet} /> : null}<View style={s.flex}><Text style={s.cardTitle}>{pet?.name ?? 'Patient'}</Text><Text style={s.meta}>{owner?.name ?? 'Owner unavailable'}</Text></View></View><Status status={item.status} /></View><Text style={s.reason} numberOfLines={2}>{item.reason}</Text><View style={s.between}><Text style={s.caption}>{when(item.scheduledAt)}</Text><Ionicons name="chevron-forward" size={19} color={colors.textMuted} /></View></Card>;
}

function Status({ status }: { status: ConsultationStatus }) {
  return <Badge label={capitalize(status)} tone={status === 'completed' ? 'success' : status === 'cancelled' ? 'error' : status === 'requested' ? 'warning' : status === 'active' ? 'info' : 'primary'} />;
}
function PaymentBadge({ status }: { status?: PaymentStatus }) {
  return <Badge label={status ? capitalize(status) : 'Not recorded'} tone={status === 'paid' ? 'success' : status === 'failed' || status === 'cancelled' ? 'error' : status === 'pending' ? 'warning' : 'neutral'} />;
}
function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <Card style={s.stat}><Text style={[s.statValue, { color: tone }]}>{value}</Text><Text style={s.caption}>{label}</Text></Card>;
}
function Action({ icon, title, onPress, color = colors.primary }: { icon: keyof typeof Ionicons.glyphMap; title: string; onPress: () => void; color?: string }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={s.action}><View style={[s.actionIcon, { backgroundColor: color + '18' }]}><Ionicons name={icon} size={24} color={color} /></View><Text style={s.actionText}>{title}</Text></Pressable>;
}
function SectionHeader({ title, action, onPress }: { title: string; action: string; onPress: () => void }) {
  return <View style={s.between}><Text style={s.sectionTitle}>{title}</Text><Pressable onPress={onPress}><Text style={s.link}>{action}</Text></Pressable></View>;
}
function Info({ label, value }: { label: string; value: string }) {
  return <View><Text style={s.meta}>{label}</Text><Text style={s.infoValue}>{value}</Text></View>;
}
function RecordSection({ title, icon, count, children }: { title: string; icon: keyof typeof Ionicons.glyphMap; count: number; children: React.ReactNode }) {
  return <Card style={s.gap}><View style={s.between}><View style={s.petRow}><Ionicons name={icon} size={23} color={colors.primary} /><Text style={s.cardTitle}>{title}</Text></View><Badge label={`${count}`} tone="primary" /></View>{count ? children : <Text style={s.caption}>No records available.</Text>}</Card>;
}
function RecordRow({ title, subtitle }: { title: string; subtitle: string }) {
  return <View style={s.recordRow}><Text style={s.infoValue}>{title}</Text><Text style={s.meta}>{subtitle}</Text></View>;
}
function getTransitionCopy(value: Transition | null, pet?: string) {
  const name = pet ?? 'this patient';
  if (value === 'accept') return { title: 'Accept appointment?', message: `This schedules the requested consultation for ${name}.`, label: 'Accept' };
  if (value === 'reject') return { title: 'Reject appointment?', message: 'The request will be cancelled. This action should only be used when you cannot provide the appointment.', label: 'Reject' };
  if (value === 'start') return { title: 'Start consultation?', message: `This marks the consultation with ${name} as active.`, label: 'Start' };
  if (value === 'complete') return { title: 'Complete consultation?', message: 'The consultation will move to history. You can still review its report and messages.', label: 'Complete' };
  return { title: '', message: '', label: 'Confirm' };
}

type VetNotice = { id: string; title: string; message: string; at: string; consultationId: string; route: 'AppointmentDetails' | 'VetChat'; icon: keyof typeof Ionicons.glyphMap; color: string };
function buildVetNotifications(data: ReturnType<typeof useData>['data'], vetId?: string): VetNotice[] {
  if (!data || !vetId) return [];
  const consultationIds = new Set(data.consultations.filter((item) => item.vetId === vetId).map((item) => item.id));
  const notices: VetNotice[] = [];
  data.consultations.filter((item) => item.vetId === vetId).forEach((item) => {
    const pet = data.pets.find((candidate) => candidate.id === item.petId);
    notices.push({ id: `consult-${item.id}-${item.status}`, title: item.status === 'requested' ? 'New appointment request' : `${capitalize(item.status)} consultation`, message: `${pet?.name ?? 'A patient'} · ${item.reason}`, at: item.completedAt ?? item.startedAt ?? item.scheduledAt ?? '1970-01-01', consultationId: item.id, route: 'AppointmentDetails', icon: 'calendar-outline', color: item.status === 'requested' ? colors.warning : colors.primary });
  });
  data.messages.filter((item) => consultationIds.has(item.consultationId) && item.senderId !== vetId).forEach((item) => {
    notices.push({ id: `message-${item.id}`, title: 'New owner message', message: item.body, at: item.sentAt, consultationId: item.consultationId, route: 'VetChat', icon: 'chatbubble-outline', color: colors.info });
  });
  data.payments.filter((item) => item.consultationId && consultationIds.has(item.consultationId)).forEach((item) => {
    notices.push({ id: `payment-${item.id}`, title: `Payment ${item.status}`, message: `${money(item.amountCents)} · ${item.methodLabel}`, at: item.createdAt, consultationId: item.consultationId!, route: 'AppointmentDetails', icon: 'card-outline', color: item.status === 'paid' ? colors.success : item.status === 'failed' ? colors.error : colors.warning });
  });
  return notices.sort((a, b) => b.at.localeCompare(a.at));
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: spacing.screen, gap: spacing.lg, paddingBottom: 52, backgroundColor: '#FBFAFF' },
  dashboardHero: { backgroundColor: colors.primary, borderRadius: radii.xl, padding: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroEyebrow: { ...typography.caption, color: '#DDD7FF', fontFamily: 'Poppins_600SemiBold' },
  heroTitle: { ...typography.h1, color: colors.white, marginTop: spacing.xs },
  heroSub: { ...typography.bodySmall, color: '#EEE9FF', marginTop: spacing.xs },
  notificationButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,.16)', alignItems: 'center', justifyContent: 'center' },
  notificationDot: { position: 'absolute', right: -2, top: -2, minWidth: 19, height: 19, borderRadius: 10, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  notificationCount: { color: colors.white, fontSize: 10, fontFamily: 'Poppins_700Bold' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '47%', flexGrow: 1, padding: spacing.md },
  statValue: { ...typography.h1 },
  title: { ...typography.h2, color: colors.text },
  cardTitle: { ...typography.body, color: colors.text, fontFamily: 'Poppins_600SemiBold' },
  sectionTitle: { ...typography.h2, fontSize: 18, color: colors.text },
  caption: { ...typography.caption, color: colors.textMuted },
  meta: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  lead: { ...typography.body, color: colors.textSecondary, lineHeight: 23 },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, ...typography.bodySmall, color: colors.text },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  gap: { gap: spacing.md },
  petRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  consultCard: { gap: spacing.md },
  reason: { ...typography.bodySmall, color: colors.textSecondary, lineHeight: 20 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  action: { width: '47%', flexGrow: 1, minHeight: 96, backgroundColor: colors.white, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
  actionIcon: { width: 42, height: 42, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  actionText: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.text },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary },
  localNotice: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  summaryCard: { gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  infoValue: { ...typography.bodySmall, fontFamily: 'Poppins_500Medium', color: colors.text, marginTop: spacing.xs, lineHeight: 21 },
  menuCard: { paddingVertical: 0 },
  buttonRow: { flexDirection: 'row', gap: spacing.md },
  rejectButton: { flex: 1, minHeight: 54, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  rejectText: { ...typography.button, color: colors.error },
  success: { ...typography.bodySmall, color: colors.success, backgroundColor: colors.successSoft, padding: spacing.md, borderRadius: radii.md },
  error: { ...typography.bodySmall, color: colors.error },
  chatScroll: { flex: 1 },
  chatPage: { flexGrow: 1, padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl, backgroundColor: '#FBFAFF' },
  chatBanner: { gap: spacing.xs, marginBottom: spacing.sm },
  chatBannerTitle: { ...typography.h2, fontSize: 18, color: colors.text },
  bubble: { maxWidth: '82%', borderRadius: radii.lg, padding: spacing.md },
  vetBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 3 },
  ownerBubble: { alignSelf: 'flex-start', backgroundColor: colors.surfaceMuted, borderBottomLeftRadius: 3 },
  bubbleText: { ...typography.bodySmall, color: colors.text },
  vetBubbleText: { color: colors.white },
  time: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, alignSelf: 'flex-end' },
  vetTime: { color: '#E9E4FF' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.md, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  composerInput: { flex: 1, minHeight: 48, maxHeight: 112, paddingVertical: spacing.sm },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  composerError: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, backgroundColor: colors.white },
  patientCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  patientHero: { alignItems: 'center', paddingVertical: spacing.md },
  recordRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.md },
  reportInput: { minHeight: 190, paddingTop: spacing.md },
  notificationCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  noticeIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profileHero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  doctorAvatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  logoutButton: { minHeight: 52, borderWidth: 1, borderColor: colors.errorSoft, backgroundColor: colors.white, borderRadius: radii.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  logoutText: { ...typography.button, color: colors.error },
});
