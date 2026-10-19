import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { NotificationEventKind } from '../../types';
import {
  getPushPermissionStatus,
  registerForPushNotifications,
  type PushPermissionStatus,
} from '../../services/pushNotifications';
import { colors, radii, spacing, typography } from '../../theme';

type Props = NativeStackScreenProps<OwnerStackParamList, 'Notifications'>;
type Item = {
  id: string;
  kind: NotificationEventKind;
  title: string;
  message: string;
  date: string;
  read: boolean;
  source: 'event' | 'alert';
  petId?: string;
  reminderId?: string;
  consultationId?: string;
  paymentId?: string;
};

export function NotificationsScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { data, markAlertRead, markNotificationRead } = useData();
  const [filter, setFilter] = useState<'all' | NotificationEventKind>('all');
  const [permission, setPermission] = useState<PushPermissionStatus>('undetermined');
  const [busy, setBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  useEffect(() => {
    void getPushPermissionStatus().then(setPermission);
  }, []);

  const items = useMemo<Item[]>(() => {
    if (!data || !user) return [];
    const petIds = new Set(data.pets.filter((p) => p.ownerId === user.id).map((p) => p.id));
    return [
      ...data.notifications
        .filter((n) => n.ownerId === user.id)
        .map(
          (n): Item => ({
            id: n.id,
            kind: n.kind,
            title: n.title,
            message: n.message,
            date: n.createdAt,
            read: !!n.readAt,
            source: 'event',
            petId: n.petId,
            reminderId: n.reminderId,
            consultationId: n.consultationId,
            paymentId: n.paymentId,
          }),
        ),
      ...data.alerts
        .filter((a) => a.ownerId === user.id)
        .map(
          (a): Item => ({
            id: a.id,
            kind: 'health',
            title: a.title,
            message: a.message,
            date: a.createdAt,
            read: !!a.readAt,
            source: 'alert',
            petId: a.petId,
          }),
        ),
      ...data.reminders
        .filter((r) => petIds.has(r.petId) && !r.completedAt)
        .map(
          (r): Item => ({
            id: `reminder-${r.id}`,
            kind: 'reminder',
            title: r.title,
            message: `${r.kind} reminder`,
            date: r.dueAt,
            read: true,
            source: 'event',
            petId: r.petId,
            reminderId: r.id,
          }),
        ),
    ].sort((a, b) => b.date.localeCompare(a.date));
  }, [data, user]);

  const shown = filter === 'all' ? items : items.filter((i) => i.kind === filter);
  const unread = items.filter((i) => !i.read).length;

  const enablePush = async () => {
    setBusy(true);
    setPushMessage(null);
    try {
      const result = await registerForPushNotifications();
      setPermission(result.status);
      setPushMessage(
        result.token
          ? 'Push enabled on this device. Reminders and updates will arrive here.'
          : result.message ?? 'Could not enable push notifications.',
      );
    } finally {
      setBusy(false);
    }
  };

  const open = (item: Item) => {
    if (!item.read) void (item.source === 'alert' ? markAlertRead(item.id) : markNotificationRead(item.id));
    if (item.paymentId) navigation.navigate('PaymentDetails', { paymentId: item.paymentId });
    else if (item.consultationId) navigation.navigate('ConsultationDetails', { consultationId: item.consultationId });
    else if (item.reminderId) navigation.navigate('ReminderDetails', { reminderId: item.reminderId });
    else if (item.petId) navigation.navigate('HealthRecords', { petId: item.petId });
  };

  return (
    <Screen contentStyle={s.page}>
      <View style={s.top}>
        <View>
          <Text style={s.title}>Notifications</Text>
          <Text style={s.note}>{unread} unread · separate from urgent Alerts</Text>
        </View>
        <Badge label={`${unread}`} tone={unread ? 'error' : 'neutral'} />
      </View>

      {permission !== 'granted' ? (
        <Card style={s.permission}>
          <Ionicons name="notifications-outline" size={28} color={colors.primary} />
          <View style={s.flex}>
            <Text style={s.heading}>Enable push notifications</Text>
            <Text style={s.note}>
              Get reminders, consultation updates, and payment alerts on this device. A physical device and an EAS
              build are required (not Expo Go on SDK 54).
            </Text>
            {pushMessage ? <Text style={s.note}>{pushMessage}</Text> : null}
          </View>
          <Pressable disabled={busy} onPress={() => void enablePush()}>
            <Text style={s.link}>{busy ? '…' : 'Enable'}</Text>
          </Pressable>
        </Card>
      ) : (
        <Card>
          <View style={s.top}>
            <Text style={s.heading}>Push notifications enabled</Text>
            <Pressable onPress={() => navigation.navigate('NotificationSettings')}>
              <Text style={s.link}>Settings</Text>
            </Pressable>
          </View>
          <Text style={s.note}>This device is registered for Expo push delivery.</Text>
          {pushMessage ? <Text style={s.note}>{pushMessage}</Text> : null}
        </Card>
      )}

      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { label: 'All', value: 'all' },
          { label: 'Health', value: 'health' },
          { label: 'Reminders', value: 'reminder' },
        ]}
      />
      <View style={s.chips}>
        {(['consultation', 'payment'] as const).map((value) => (
          <Pressable key={value} onPress={() => setFilter(value)} style={[s.chip, filter === value && s.chipOn]}>
            <Text style={[s.chipText, filter === value && s.chipTextOn]}>{value}</Text>
          </Pressable>
        ))}
      </View>
      {shown.length ? (
        shown.map((item) => (
          <Card key={`${item.source}-${item.id}`} onPress={() => open(item)} style={!item.read ? s.unread : undefined}>
            <View style={s.item}>
              <View style={s.icon}>
                <Ionicons name={icons[item.kind]} size={22} color={colors.primary} />
              </View>
              <View style={s.flex}>
                <View style={s.top}>
                  <Text style={s.heading}>{item.title}</Text>
                  {!item.read ? <View style={s.dot} /> : null}
                </View>
                <Text style={s.body}>{item.message}</Text>
                <Text style={s.note}>{new Date(item.date).toLocaleString()}</Text>
              </View>
            </View>
          </Card>
        ))
      ) : (
        <StateView title="No notifications" message="Updates for this category will appear here." icon="notifications-off-outline" />
      )}
    </Screen>
  );
}

const icons: Record<NotificationEventKind, keyof typeof Ionicons.glyphMap> = {
  health: 'heart-outline',
  reminder: 'alarm-outline',
  consultation: 'medical-outline',
  payment: 'card-outline',
};

const s = StyleSheet.create({
  page: { padding: spacing.screen, gap: spacing.md, paddingBottom: spacing.xxxl },
  flex: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.h1, color: colors.text },
  heading: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.text, flexShrink: 1 },
  body: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  note: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary },
  permission: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.round,
    backgroundColor: colors.surfaceMuted,
  },
  chipOn: { backgroundColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textSecondary, textTransform: 'capitalize' },
  chipTextOn: { color: colors.white },
  unread: { backgroundColor: colors.primarySoft },
  item: { flexDirection: 'row', gap: spacing.md },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
});
