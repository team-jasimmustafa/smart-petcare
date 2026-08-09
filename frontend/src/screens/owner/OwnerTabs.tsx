import { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NavigationProp } from '@react-navigation/native';
import { Badge, Card, ListRow, Screen, StateView, ProfilePhoto } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList, OwnerTabParamList, RootStackParamList } from '../../navigation/types';
import type { Pet, PetAlert, Reminder } from '../../types';
import { colors, radii, shadows, spacing, typography } from '../../theme';

type TabProps<T extends keyof OwnerTabParamList> = BottomTabScreenProps<OwnerTabParamList, T>;
type IconName = keyof typeof Ionicons.glyphMap;

const featureTiles: Array<{
  title: string;
  icon: IconName;
  tint: string;
  wash: string;
  navigate: (navigation: NavigationProp<OwnerStackParamList>, firstPet?: string) => void;
}> = [
  { title: 'My Pets', icon: 'paw', tint: '#6C4DFF', wash: '#EEE9FF', navigate: (n) => n.navigate('OwnerTabs', { screen: 'Pets' }) },
  { title: 'Health Alerts', icon: 'medkit', tint: '#D6456C', wash: '#FCE8EE', navigate: (n) => n.navigate('OwnerTabs', { screen: 'Alerts' }) },
  { title: 'Diet Tracker', icon: 'restaurant', tint: '#C67A12', wash: '#FFF3E0', navigate: (n, id) => id ? n.navigate('DietPlan', { petId: id }) : n.navigate('AddPet') },
  { title: 'Vaccination', icon: 'shield-checkmark', tint: '#1F8A5B', wash: '#E4F6EE', navigate: (n, id) => id ? n.navigate('Vaccinations', { petId: id }) : n.navigate('AddPet') },
  { title: 'Vet Consult', icon: 'videocam', tint: '#2F6FDB', wash: '#E8F0FF', navigate: (n) => n.navigate('Consultations') },
  { title: 'Payments', icon: 'card', tint: '#7A4FC4', wash: '#F1E9FB', navigate: (n) => n.navigate('Payments') },
  { title: 'Pet Tracking', icon: 'navigate', tint: '#1F8F8C', wash: '#E4F5F4', navigate: (n, id) => id ? n.navigate('Tracking', { petId: id }) : n.navigate('AddPet') },
  { title: 'Notifications', icon: 'notifications', tint: '#D4653A', wash: '#FDEEE7', navigate: (n) => n.navigate('Notifications') },
  { title: 'More', icon: 'apps', tint: '#5C5F73', wash: '#EEF0F5', navigate: (n) => n.navigate('Guidance') },
];

export function OwnerHomeScreen({ navigation }: TabProps<'Home'>) {
  const { user } = useAuth();
  const { data } = useData();
  const [quickOpen, setQuickOpen] = useState(false);
  const ownerStack = navigation.getParent<NavigationProp<OwnerStackParamList>>();
  const pets = data?.pets.filter((pet) => pet.ownerId === user?.id) ?? [];
  const alerts = data?.alerts.filter((alert) => alert.ownerId === user?.id && !alert.readAt) ?? [];
  const notificationCount = (data?.notifications ?? []).filter((item) => item.ownerId === user?.id && !item.readAt).length;
  const firstPet = pets[0]?.id;

  const go = (action: (n: NavigationProp<OwnerStackParamList>, id?: string) => void) => {
    if (ownerStack) action(ownerStack, firstPet);
  };

  return (
    <Screen contentStyle={styles.homeContent}>
      <View style={styles.homeTop}>
        <Pressable accessibilityLabel="Open quick actions" hitSlop={10} onPress={() => setQuickOpen(true)} style={styles.iconButton}>
          <Ionicons name="menu" size={25} color={colors.text} />
        </Pressable>
        <View style={styles.greeting}>
          <Text style={styles.eyebrow}>Welcome back</Text>
          <Text style={styles.greetingText}>Hi, {user?.name.split(' ')[0] ?? 'Pet Parent'}!</Text>
        </View>
        <Pressable accessibilityLabel={`${alerts.length + notificationCount} unread notifications`} onPress={() => ownerStack?.navigate('Notifications')} style={styles.notificationButton}>
          <Ionicons name="notifications-outline" size={24} color={colors.text} />
          {alerts.length + notificationCount ? <View style={styles.notificationDot}><Text style={styles.notificationCount}>{Math.min(alerts.length + notificationCount, 9)}</Text></View> : null}
        </Pressable>
        <ProfilePhoto name={user?.name} uri={user?.avatar} size="sm" />
      </View>

      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Keep every tail happy</Text>
          <Text style={styles.heroText}>{pets.length ? `${pets.length} pet profile${pets.length === 1 ? '' : 's'} connected` : 'Add your first pet to begin'}</Text>
        </View>
        <Ionicons name="paw" size={60} color="rgba(255,255,255,0.28)" />
      </View>

      <Text style={styles.sectionTitle}>Pet care services</Text>
      <View style={styles.featureGrid}>
        {featureTiles.map((tile) => (
          <Pressable
            key={tile.title}
            accessibilityLabel={tile.title}
            accessibilityRole="button"
            onPress={() => go(tile.navigate)}
            style={({ pressed }) => [styles.featureTile, pressed && styles.featurePressed]}
          >
            <View style={styles.featureCard}>
              <View style={[styles.featureIconWell, { backgroundColor: tile.wash }]}>
                <Ionicons name={tile.icon} size={22} color={tile.tint} />
              </View>
              <Text numberOfLines={2} style={styles.featureTitle}>{tile.title}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Pressable accessibilityRole="button" onPress={() => setQuickOpen(true)} style={styles.quickBanner}>
        <View style={styles.quickPlus}><Ionicons name="add" size={25} color={colors.white} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.quickTitle}>Quick actions</Text>
          <Text style={styles.quickText}>Add pets, appointments and plans</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color={colors.primary} />
      </Pressable>

      <QuickActions visible={quickOpen} firstPet={firstPet} onClose={() => setQuickOpen(false)} navigation={ownerStack} />
    </Screen>
  );
}

function QuickActions({
  visible,
  firstPet,
  onClose,
  navigation,
}: {
  visible: boolean;
  firstPet?: string;
  onClose: () => void;
  navigation?: NavigationProp<OwnerStackParamList>;
}) {
  const actions: Array<{ label: string; icon: IconName; onPress: () => void }> = [
    { label: 'Add Pet', icon: 'paw-outline', onPress: () => navigation?.navigate('AddPet') },
    { label: 'Book Vet Appointment', icon: 'calendar-outline', onPress: () => navigation?.navigate('BookConsultation', { petId: firstPet }) },
    { label: 'Diet Plan', icon: 'restaurant-outline', onPress: () => firstPet ? navigation?.navigate('DietPlan', { petId: firstPet }) : navigation?.navigate('AddPet') },
    { label: 'View Reminders', icon: 'alarm-outline', onPress: () => navigation?.navigate('Reminders', { petId: firstPet }) },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close quick actions" style={styles.sheetBackdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Quick actions</Text>
          {actions.map((action) => (
            <ListRow
              key={action.label}
              title={action.label}
              icon={action.icon}
              onPress={() => {
                onClose();
                action.onPress();
              }}
            />
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function OwnerPetsScreen({ navigation }: TabProps<'Pets'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  const ownerStack = navigation.getParent<NavigationProp<OwnerStackParamList>>();
  const pets = data?.pets.filter((pet) => pet.ownerId === user?.id) ?? [];

  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading your pets" /></Screen>;
  if (error && !data) return <Screen scroll={false}><StateView title="Could not load pets" message={error} icon="cloud-offline-outline" actionLabel="Try Again" onAction={() => void reload()} /></Screen>;

  return (
    <Screen scroll={false} contentStyle={styles.listScreen}>
      <View style={styles.listHeader}>
        <View>
          <Text style={styles.pageTitle}>My Pets</Text>
          <Text style={styles.pageSubtitle}>{pets.length} pet{pets.length === 1 ? '' : 's'} in your family</Text>
        </View>
        <Pressable accessibilityLabel="Add a pet" accessibilityRole="button" onPress={() => ownerStack?.navigate('AddPet')} style={styles.addButton}>
          <Ionicons name="add" size={27} color={colors.white} />
        </Pressable>
      </View>
      <FlatList
        data={pets}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.petList, !pets.length && { flex: 1 }]}
        refreshing={isLoading}
        onRefresh={() => void reload()}
        ListEmptyComponent={<StateView title="No pets yet" message="Add a pet profile to keep health, care and reminders together." actionLabel="Add Your First Pet" onAction={() => ownerStack?.navigate('AddPet')} />}
        renderItem={({ item }) => <PetRow pet={item} onPress={() => ownerStack?.navigate('PetDetails', { petId: item.id })} />}
      />
    </Screen>
  );
}

function PetRow({ pet, onPress }: { pet: Pet; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.petCard}>
      <PetImage pet={pet} />
      <View style={{ flex: 1 }}>
        <Text style={styles.petName}>{pet.name}</Text>
        <Text style={styles.petMeta}>{pet.breed || capitalize(pet.species)} · {formatAge(pet.birthDate)}</Text>
        <View style={styles.petTag}><Text style={styles.petTagText}>{capitalize(pet.sex)}</Text></View>
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.textMuted} />
    </Card>
  );
}

export function OwnerAlertsScreen({ navigation }: TabProps<'Alerts'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload, markAlertRead } = useData();
  const [showAll, setShowAll] = useState(false);
  const ownerStack = navigation.getParent<NavigationProp<OwnerStackParamList>>();
  const alerts = useMemo(
    () => (data?.alerts.filter((item) => item.ownerId === user?.id) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data?.alerts, user?.id],
  );
  const petIds = new Set(data?.pets.filter((pet) => pet.ownerId === user?.id).map((pet) => pet.id) ?? []);
  const reminders = (data?.reminders.filter((item) => petIds.has(item.petId) && !item.completedAt) ?? []).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const visibleAlerts = showAll ? alerts : alerts.slice(0, 3);

  if (isLoading && !data) return <Screen scroll={false}><StateView loading title="Loading alerts" /></Screen>;
  if (error && !data) return <Screen scroll={false}><StateView title="Could not load alerts" message={error} actionLabel="Try Again" onAction={() => void reload()} /></Screen>;

  return (
    <Screen contentStyle={styles.alertScreen}>
      <View style={styles.listHeader}>
        <View><Text style={styles.pageTitle}>Alerts</Text><Text style={styles.pageSubtitle}>Important updates for your pets</Text></View>
        <View style={styles.alertBell}><Ionicons name="notifications" size={22} color={colors.primary} /></View>
      </View>
      {!alerts.length && !reminders.length ? (
        <StateView title="All caught up" message="Health alerts and reminders will appear here." icon="checkmark-circle-outline" />
      ) : (
        <>
          <View style={styles.sectionHeading}>
            <Text style={styles.sectionTitle}>Health alerts</Text>
            {alerts.length > 3 ? <Pressable onPress={() => setShowAll((value) => !value)}><Text style={styles.link}>{showAll ? 'Show Less' : 'View All'}</Text></Pressable> : null}
          </View>
          {visibleAlerts.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onPress={() => {
                if (!alert.readAt) void markAlertRead(alert.id);
                if (alert.petId) ownerStack?.navigate('HealthRecords', { petId: alert.petId });
              }}
            />
          ))}
          <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Upcoming reminders</Text><Pressable onPress={() => ownerStack?.navigate('Reminders', {})}><Text style={styles.link}>View All</Text></Pressable></View>
          {reminders.slice(0, showAll ? reminders.length : 3).map((reminder) => (
            <ReminderCard key={reminder.id} reminder={reminder} onPress={() => ownerStack?.navigate('ReminderDetails', { reminderId: reminder.id })} />
          ))}
        </>
      )}
    </Screen>
  );
}

function AlertCard({ alert, onPress }: { alert: PetAlert; onPress: () => void }) {
  const tone = alert.severity === 'critical' ? colors.error : alert.severity === 'warning' ? colors.warning : colors.info;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.alertCard, { borderLeftColor: tone }, !alert.readAt && styles.unreadCard, pressed && styles.pressed]}>
      <View style={[styles.alertIcon, { backgroundColor: `${tone}18` }]}><Ionicons name={alert.severity === 'critical' ? 'warning' : 'information-circle'} size={23} color={tone} /></View>
      <View style={{ flex: 1 }}>
        <View style={styles.alertTitleRow}><Text style={styles.alertTitle}>{alert.title}</Text>{!alert.readAt ? <View style={styles.unreadDot} /> : null}</View>
        <Text style={styles.alertMessage}>{alert.message}</Text>
        <Text style={styles.alertDate}>{formatDate(alert.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

function ReminderCard({ reminder, onPress }: { reminder: Reminder; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.reminderCard}>
      <View style={styles.reminderDate}><Text style={styles.reminderDay}>{new Date(reminder.dueAt).getDate()}</Text><Text style={styles.reminderMonth}>{new Date(reminder.dueAt).toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</Text></View>
      <View style={{ flex: 1 }}><Text style={styles.alertTitle}>{reminder.title}</Text><Text style={styles.alertMessage}>{capitalize(reminder.kind)} · {formatDate(reminder.dueAt)}</Text></View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Card>
  );
}

export function OwnerProfileScreen({ navigation }: TabProps<'Profile'>) {
  const { user } = useAuth();
  const ownerStack = navigation.getParent<NavigationProp<OwnerStackParamList>>();
  const root = ownerStack?.getParent<NavigationProp<RootStackParamList>>();
  const rows: Array<{ title: string; subtitle?: string; icon: IconName; route: keyof OwnerStackParamList }> = [
    { title: 'Profile & Settings', subtitle: 'Update your personal information', icon: 'person-outline', route: 'EditProfile' },
    { title: 'Notification Settings', subtitle: 'Choose what you receive', icon: 'notifications-outline', route: 'NotificationSettings' },
    { title: 'Change Password', subtitle: 'Keep your account secure', icon: 'lock-closed-outline', route: 'ChangePassword' },
    { title: 'Help & Support', subtitle: 'FAQs and ways to contact us', icon: 'help-circle-outline', route: 'HelpSupport' },
    { title: 'Privacy Policy', icon: 'shield-checkmark-outline', route: 'PrivacyPolicy' },
    { title: 'About Us', icon: 'information-circle-outline', route: 'AboutUs' },
  ];
  const open = (route: keyof OwnerStackParamList) => ownerStack?.navigate(route as never);
  return (
    <Screen contentStyle={styles.profileScreen}>
      <Text style={styles.pageTitle}>Profile</Text>
      <Card style={styles.accountCard}>
        <ProfilePhoto name={user?.name} uri={user?.avatar} size="lg" editable compact />
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{user?.name}</Text>
          <Text style={styles.profileEmail}>{user?.email}</Text>
          <Badge label="PET OWNER" tone="primary" />
        </View>
      </Card>
      <View style={styles.menuCard}>
        {rows.map((row, index) => (
          <View key={row.title} style={index < rows.length - 1 && styles.menuBorder}>
            <ListRow title={row.title} subtitle={row.subtitle} icon={row.icon} onPress={() => open(row.route)} />
          </View>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={() => root?.navigate('LogoutConfirmation')} style={styles.logoutButton}>
        <Ionicons name="log-out-outline" size={21} color={colors.error} /><Text style={styles.logoutText}>Log Out</Text>
      </Pressable>
      <Text style={styles.version}>SmartPetCare · Version 1.0</Text>
    </Screen>
  );
}

export function PetImage({ pet, large = false }: { pet: Pet; large?: boolean }) {
  const source = pet.image ? (typeof pet.image === 'string' ? { uri: pet.image } : pet.image) as ImageSourcePropType : null;
  return source ? <Image source={source} style={large ? styles.petImageLarge : styles.petImage} accessibilityLabel={`${pet.name} photo`} /> : (
    <View style={[large ? styles.petImageLarge : styles.petImage, styles.imageFallback]}><Ionicons name="paw" size={large ? 48 : 28} color={colors.primary} /></View>
  );
}

export function formatAge(birthDate?: string) {
  if (!birthDate) return 'Age not set';
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return 'Age not set';
  const months = Math.max(0, Math.floor((Date.now() - birth.getTime()) / 2629800000));
  return months < 12 ? `${months} month${months === 1 ? '' : 's'}` : `${Math.floor(months / 12)} year${Math.floor(months / 12) === 1 ? '' : 's'}`;
}

export const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const styles = StyleSheet.create({
  homeContent: { padding: spacing.screen, paddingBottom: spacing.xxxl, backgroundColor: '#FBFAFF' },
  homeTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.white },
  greeting: { flex: 1 }, eyebrow: { ...typography.caption, color: colors.textSecondary }, greetingText: { ...typography.h2, fontSize: 20, color: colors.text },
  notificationButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  notificationDot: { position: 'absolute', top: 1, right: 0, minWidth: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error, borderWidth: 2, borderColor: colors.white },
  notificationCount: { color: colors.white, fontSize: 9, fontFamily: 'Poppins_700Bold' },
  avatar: { width: 42, height: 42, borderRadius: 21 }, avatarLarge: { width: 76, height: 76, borderRadius: 38 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  avatarInitial: { ...typography.button, color: colors.primary }, avatarInitialLarge: { ...typography.h1, color: colors.primary },
  hero: { marginTop: spacing.xl, borderRadius: radii.xl, padding: spacing.xl, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroCopy: { flex: 1 }, heroTitle: { ...typography.h2, color: colors.white }, heroText: { ...typography.bodySmall, color: '#E9E4FF', marginTop: spacing.xs },
  sectionTitle: { ...typography.h2, fontSize: 18, color: colors.text, marginTop: spacing.xxl, marginBottom: spacing.xs },
  featureGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, marginTop: spacing.sm },
  featureTile: { width: '33.333%', paddingHorizontal: 6, paddingVertical: 6 },
  featureCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(108, 77, 255, 0.08)',
    ...shadows.card,
  },
  featureIconWell: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Poppins_500Medium',
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
    minHeight: 30,
  },
  featurePressed: { opacity: 0.88, transform: [{ scale: 0.97 }] },
  pressed: { opacity: 0.72 },
  quickBanner: { marginTop: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, backgroundColor: colors.primarySoft },
  quickPlus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  quickTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text }, quickText: { ...typography.caption, color: colors.textSecondary },
  sheetBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, padding: spacing.xxl, paddingBottom: 36 },
  sheetHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, alignSelf: 'center', marginBottom: spacing.lg },
  sheetTitle: { ...typography.h2, color: colors.text, marginBottom: spacing.sm },
  listScreen: { backgroundColor: '#FBFAFF' }, listHeader: { padding: spacing.screen, paddingBottom: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageTitle: { ...typography.h1, color: colors.text }, pageSubtitle: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  addButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadows.card },
  petList: { paddingHorizontal: spacing.screen, paddingBottom: spacing.xxxl, gap: spacing.md },
  petCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.md },
  petImage: { width: 78, height: 78, borderRadius: radii.lg }, petImageLarge: { width: 132, height: 132, borderRadius: 66 },
  imageFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  petName: { ...typography.h2, fontSize: 19, color: colors.text }, petMeta: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  petTag: { alignSelf: 'flex-start', marginTop: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.round, backgroundColor: colors.primarySoft },
  petTagText: { ...typography.caption, color: colors.primaryDark },
  alertScreen: { paddingBottom: spacing.xxxl, backgroundColor: '#FBFAFF' }, alertBell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sectionHeading: { marginTop: spacing.lg, paddingHorizontal: spacing.screen, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary },
  alertCard: { marginHorizontal: spacing.screen, marginTop: spacing.md, padding: spacing.lg, borderRadius: radii.lg, borderLeftWidth: 4, backgroundColor: colors.white, flexDirection: 'row', gap: spacing.md, ...shadows.card },
  unreadCard: { backgroundColor: '#F7F4FF' }, alertIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  alertTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, alertTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text, flexShrink: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }, alertMessage: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  alertDate: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
  reminderCard: { marginHorizontal: spacing.screen, marginTop: spacing.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  reminderDate: { width: 50, height: 54, borderRadius: radii.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  reminderDay: { ...typography.h2, fontSize: 18, color: colors.primary }, reminderMonth: { ...typography.caption, fontSize: 9, color: colors.primaryDark },
  profileScreen: { padding: spacing.screen, paddingBottom: spacing.xxxl, backgroundColor: '#FBFAFF' },
  accountCard: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
  },
  profileName: { ...typography.h2, color: colors.text }, profileEmail: { ...typography.bodySmall, color: colors.textSecondary, marginBottom: spacing.sm },
  menuCard: { marginTop: spacing.xl, paddingHorizontal: spacing.lg, backgroundColor: colors.white, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadows.card },
  menuBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  logoutButton: { minHeight: 54, marginTop: spacing.xl, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.errorSoft, backgroundColor: colors.white, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  logoutText: { ...typography.button, color: colors.error }, version: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.lg },
});
