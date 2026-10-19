import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Badge,
  Card,
  ConfirmModal,
  FeatureTile,
  InputField,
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
import type { AdminStackParamList, AdminTabParamList } from '../../navigation/types';
import { colors, radii, spacing, typography } from '../../theme';
import type {
  AccountStatus,
  GuidanceArticle,
  GuidanceCategory,
  PaymentStatus,
  User,
  UserRole,
  VetApprovalStatus,
} from '../../types';
import { makeId } from '../../services';

type Props<T extends keyof AdminStackParamList> = NativeStackScreenProps<AdminStackParamList, T>;
type TabProps<T extends keyof AdminTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<AdminTabParamList, T>,
  NativeStackScreenProps<AdminStackParamList>
>;
type IconName = keyof typeof Ionicons.glyphMap;

export function AdminDashboardScreen({ navigation }: TabProps<'Home'>) {
  const { user } = useAuth();
  const { data, isLoading, error, reload } = useData();
  if (isLoading && !data) return <StateView loading title="Loading dashboard" />;
  if (error && !data) return <StateView title="Could not load dashboard" message={error} actionLabel="Try again" onAction={reload} />;
  if (!data) return null;
  const paid = data.payments.filter((item) => item.status === 'paid').reduce((sum, item) => sum + item.amountCents, 0);
  const stats: { label: string; value: string; icon: IconName; color: string }[] = [
    { label: 'Users', value: String(data.users.length), icon: 'people', color: colors.primary },
    { label: 'Pets', value: String(data.pets.length), icon: 'paw', color: colors.success },
    { label: 'Vets', value: String(data.users.filter((item) => item.role === 'vet').length), icon: 'medkit', color: colors.info },
    { label: 'Consultations', value: String(data.consultations.length), icon: 'chatbubbles', color: colors.warning },
    { label: 'Payments', value: money(paid), icon: 'card', color: colors.primaryDark },
  ];
  const recent = [
    ...data.users.map((item) => ({ id: item.id, title: `${item.name} joined`, date: item.createdAt, icon: 'person-add-outline' as IconName })),
    ...data.payments.map((item) => ({ id: item.id, title: `${money(item.amountCents, item.currency)} payment ${item.status}`, date: item.createdAt, icon: 'card-outline' as IconName })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <Screen contentStyle={styles.page}>
      <View style={styles.hero}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>ADMINISTRATOR</Text>
          <Text style={styles.heroTitle}>Welcome, {user?.name.split(' ')[0]}</Text>
          <Text style={styles.heroSubtitle}>Here is what is happening across SmartPetCare.</Text>
        </View>
        <Pressable accessibilityLabel="Open administrator profile" onPress={() => navigation.navigate('AdminProfile')}>
          <ProfilePhoto name={user?.name} uri={user?.avatar} size="md" />
        </Pressable>
      </View>
      <Text style={styles.sectionTitle}>Platform overview</Text>
      <View style={styles.kpiGrid}>{stats.map((item) => <Kpi key={item.label} {...item} />)}</View>
      <Text style={styles.sectionTitle}>Quick actions</Text>
      <View style={styles.tileGrid}>
        <FeatureTile title="Users" subtitle="Accounts & roles" icon="people-outline" onPress={() => navigation.navigate('Users')} />
        <FeatureTile title="Vet approvals" subtitle={`${data.users.filter((item) => item.vetApprovalStatus === 'pending').length} pending`} icon="shield-checkmark-outline" color={colors.success} onPress={() => navigation.navigate('VetApprovals')} />
        <FeatureTile title="Payments" subtitle="Transactions & refunds" icon="card-outline" color={colors.warning} onPress={() => navigation.navigate('PaymentManagement')} />
        <FeatureTile title="Care content" subtitle="Manage guidance" icon="book-outline" color={colors.info} onPress={() => navigation.navigate('ContentManagement')} />
        <FeatureTile title="Reports" subtitle="Platform summaries" icon="document-text-outline" onPress={() => navigation.navigate('Reports')} />
        <FeatureTile title="Settings" subtitle="System preferences" icon="settings-outline" color={colors.textSecondary} onPress={() => navigation.navigate('Settings')} />
      </View>
      <SectionCard title="Recent activity">
        {recent.length ? recent.map((item) => <ListRow key={item.id} icon={item.icon} title={item.title} subtitle={formatDate(item.date)} />) : <EmptyInline text="No recent activity." />}
      </SectionCard>
    </Screen>
  );
}

export function UserManagementScreen({ navigation }: TabProps<'Users'>) {
  const { data, isLoading, error, reload } = useData();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'all' | UserRole>('all');
  const users = useMemo(() => (data?.users ?? []).filter((item) =>
    (role === 'all' || item.role === role) &&
    `${item.name} ${item.email} ${item.phone ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  ), [data?.users, query, role]);
  return (
    <Screen contentStyle={styles.page}>
      <View>
        <Text style={styles.title}>Users</Text>
        <Text style={styles.muted}>Search and manage platform accounts.</Text>
      </View>
      <InputField value={query} onChangeText={setQuery} placeholder="Search name, email or phone" leftIcon="search-outline" accessibilityLabel="Search users" />
      <SegmentedControl options={roleOptions} value={role} onChange={setRole} />
      {isLoading && !data ? <StateView loading title="Loading users" /> :
        error && !data ? <StateView title="Could not load users" message={error} actionLabel="Try again" onAction={reload} /> :
        users.length ? <Card>{users.map((item) => (
          <ListRow key={item.id} title={item.name} subtitle={`${capitalize(item.role)} · ${item.email}`}
            leading={<Avatar name={item.name} uri={item.avatar} />}
            trailing={<View style={styles.rowEnd}><StatusBadge status={item.accountStatus ?? 'active'} /><Ionicons name="chevron-forward" size={18} color={colors.textMuted} /></View>}
            onPress={() => navigation.navigate('UserDetails', { userId: item.id })} />
        ))}</Card> : <StateView title="No users found" message="Try another search or role filter." icon="people-outline" />}
    </Screen>
  );
}

export function UserDetailsScreen({ route }: Props<'UserDetails'>) {
  const { user: currentAdmin } = useAuth();
  const { data, saveUser } = useData();
  const toast = useToast();
  const selected = data?.users.find((item) => item.id === route.params.userId);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!selected) return <StateView title="User not found" message="This account may no longer exist." icon="person-outline" />;
  const status = selected.accountStatus ?? 'active';
  const pets = data?.pets.filter((item) => item.ownerId === selected.id) ?? [];
  const consultations = data?.consultations.filter((item) => item.ownerId === selected.id || item.vetId === selected.id) ?? [];
  const payments = data?.payments.filter((item) => item.userId === selected.id) ?? [];
  const isCurrent = selected.id === currentAdmin?.id;
  const toggle = async () => {
    setSaving(true);
    try {
      await saveUser({ ...selected, accountStatus: status === 'active' ? 'suspended' : 'active' });
      setConfirm(false);
      toast.success(`${selected.name} is now ${status === 'active' ? 'suspended' : 'active'}.`, 'Account updated');
    } catch { toast.error('Please try again.'); } finally { setSaving(false); }
  };
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <Card style={styles.identityCard}>
        <Avatar name={selected.name} uri={selected.avatar} large />
        <Text style={styles.title}>{selected.name}</Text>
        <Text style={styles.muted}>{selected.email}</Text>
        <View style={styles.badgeRow}><Badge label={selected.role.toUpperCase()} tone="primary" /><StatusBadge status={status} /></View>
      </Card>
      <SectionCard title="Identity">
        <InfoRow label="Phone" value={selected.phone ?? 'Not provided'} />
        <InfoRow label="Joined" value={formatDate(selected.createdAt)} />
        {selected.clinicName ? <InfoRow label="Practice" value={selected.clinicName} /> : null}
        {selected.specialty ? <InfoRow label="Specialty" value={selected.specialty} /> : null}
      </SectionCard>
      <View style={styles.kpiGrid}>
        <MiniKpi label="Pets" value={pets.length} />
        <MiniKpi label="Consultations" value={consultations.length} />
        <MiniKpi label="Payments" value={payments.length} />
      </View>
      <SectionCard title="Related records">
        {pets.map((pet) => <ListRow key={pet.id} icon="paw-outline" title={pet.name} subtitle={`${capitalize(pet.species)} · ${pet.breed ?? 'Breed not set'}`} />)}
        {consultations.slice(0, 3).map((item) => <ListRow key={item.id} icon="chatbubble-outline" title={item.reason} subtitle={`${capitalize(item.status)} · ${money(item.feeCents)}`} />)}
        {payments.slice(0, 3).map((item) => <ListRow key={item.id} icon="card-outline" title={money(item.amountCents, item.currency)} subtitle={`${capitalize(item.status)} · ${formatDate(item.createdAt)}`} />)}
        {!pets.length && !consultations.length && !payments.length ? <EmptyInline text="No related records." /> : null}
      </SectionCard>
      {isCurrent ? <Text style={styles.notice}>For safety, you cannot suspend the administrator account currently in use.</Text> :
        <PrimaryButton title={status === 'active' ? 'Suspend Account' : 'Activate Account'} onPress={() => setConfirm(true)} />}
      <ConfirmModal visible={confirm} title={`${status === 'active' ? 'Suspend' : 'Activate'} account?`}
        message={`${selected.name} will ${status === 'active' ? 'lose access until reactivated' : 'regain access to SmartPetCare'}.`}
        confirmLabel={status === 'active' ? 'Suspend' : 'Activate'} destructive={status === 'active'} loading={saving}
        onCancel={() => setConfirm(false)} onConfirm={toggle} />
    </Screen>
  );
}

export function VetApprovalsScreen({ navigation }: Props<'VetApprovals'>) {
  const { data, isLoading, error, reload } = useData();
  const [status, setStatus] = useState<VetApprovalStatus>('pending');
  const vets = (data?.users ?? []).filter((item) => item.role === 'vet' && (item.vetApprovalStatus ?? 'approved') === status);
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <SegmentedControl options={approvalOptions} value={status} onChange={setStatus} />
      {isLoading && !data ? <StateView loading title="Loading applications" /> :
        error && !data ? <StateView title="Could not load applications" message={error} actionLabel="Try again" onAction={reload} /> :
        vets.length ? <Card>{vets.map((vet) => <ListRow key={vet.id} title={vet.name} subtitle={`${vet.specialty ?? 'General practice'} · ${vet.clinicName ?? 'Clinic not set'}`}
          leading={<Avatar name={vet.name} uri={vet.avatar} />} trailing={<StatusBadge status={status} />}
          onPress={() => navigation.navigate('VetApprovalDetails', { vetId: vet.id })} />)}</Card> :
        <StateView title={`No ${status} applications`} message="Applications in this status will appear here." icon="shield-checkmark-outline" />}
    </Screen>
  );
}

export function VetApprovalDetailsScreen({ route, navigation }: Props<'VetApprovalDetails'>) {
  const { data, saveUser } = useData();
  const toast = useToast();
  const vet = data?.users.find((item) => item.id === route.params.vetId && item.role === 'vet');
  const [action, setAction] = useState<VetApprovalStatus | null>(null);
  const [saving, setSaving] = useState(false);
  if (!vet) return <StateView title="Application not found" />;
  const persist = async () => {
    if (!action) return;
    setSaving(true);
    try {
      await saveUser({ ...vet, vetApprovalStatus: action });
      setAction(null);
      toast.success(`${vet.name} was ${action}.`, 'Application updated');
      navigation.goBack();
    } catch { toast.error('Please try again.'); } finally { setSaving(false); }
  };
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <Card style={styles.identityCard}><Avatar name={vet.name} uri={vet.avatar} large /><Text style={styles.title}>{vet.name}</Text><StatusBadge status={vet.vetApprovalStatus ?? 'approved'} /></Card>
      <SectionCard title="Professional profile">
        <InfoRow label="Email" value={vet.email} />
        <InfoRow label="Phone" value={vet.phone ?? 'Not provided'} />
        <InfoRow label="Clinic" value={vet.clinicName ?? 'Not provided'} />
        <InfoRow label="Qualification" value={vet.qualification ?? 'Not provided'} />
        <InfoRow label="Specialty" value={vet.specialty ?? 'Not provided'} />
        <InfoRow label="Experience" value={`${vet.experienceYears ?? 0} years`} />
        <InfoRow label="Consultation fee" value={money(vet.consultationFeeCents ?? 0)} />
      </SectionCard>
      <Text style={styles.notice}>Demo verification: qualification and practice details have been provided for administrator review.</Text>
      {vet.vetApprovalStatus === 'pending' ? <View style={styles.actionRow}>
        <Pressable accessibilityRole="button" onPress={() => setAction('rejected')} style={[styles.actionButton, styles.rejectButton]}><Text style={styles.rejectText}>Reject</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => setAction('approved')} style={[styles.actionButton, styles.approveButton]}><Text style={styles.approveText}>Approve</Text></Pressable>
      </View> : null}
      <ConfirmModal visible={Boolean(action)} title={`${action === 'approved' ? 'Approve' : 'Reject'} application?`}
        message={`This decision for ${vet.name} will be saved to the demo account.`} confirmLabel={action === 'approved' ? 'Approve' : 'Reject'}
        destructive={action === 'rejected'} loading={saving} onCancel={() => setAction(null)} onConfirm={persist} />
    </Screen>
  );
}

export function PaymentManagementScreen({ navigation }: Props<'PaymentManagement'>) {
  const { data, isLoading, error, reload } = useData();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | PaymentStatus>('all');
  const payments = useMemo(() => (data?.payments ?? []).filter((item) => {
    const owner = data?.users.find((user) => user.id === item.userId);
    return (status === 'all' || item.status === status) &&
      `${item.id} ${owner?.name ?? ''} ${item.methodLabel}`.toLowerCase().includes(query.toLowerCase());
  }), [data, query, status]);
  const paidTotal = (data?.payments ?? []).filter((item) => item.status === 'paid').reduce((sum, item) => sum + item.amountCents, 0);
  const refundedTotal = (data?.payments ?? []).filter((item) => item.status === 'refunded').reduce((sum, item) => sum + item.amountCents, 0);
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <View style={styles.kpiGrid}><MiniKpi label="Collected" value={money(paidTotal)} /><MiniKpi label="Refunded" value={money(refundedTotal)} /><MiniKpi label="Transactions" value={data?.payments.length ?? 0} /></View>
      <InputField value={query} onChangeText={setQuery} placeholder="Search transaction or owner" leftIcon="search-outline" />
      <View style={styles.chipWrap}>{paymentOptions.map((item) => <FilterChip key={item.value} label={item.label} selected={status === item.value} onPress={() => setStatus(item.value)} />)}</View>
      {isLoading && !data ? <StateView loading title="Loading payments" /> :
        error && !data ? <StateView title="Could not load payments" message={error} actionLabel="Try again" onAction={reload} /> :
        payments.length ? <Card>{payments.map((item) => {
          const owner = data?.users.find((user) => user.id === item.userId);
          return <ListRow key={item.id} icon="card-outline" title={money(item.amountCents, item.currency)}
            subtitle={`${owner?.name ?? 'Unknown user'} · ${formatDate(item.createdAt)}`} trailing={<StatusBadge status={item.status} />}
            onPress={() => navigation.navigate('AdminPaymentDetails', { paymentId: item.id })} />;
        })}</Card> : <StateView title="No payments found" message="Try changing your search or status filter." icon="card-outline" />}
    </Screen>
  );
}

export function AdminPaymentDetailsScreen({ route }: Props<'AdminPaymentDetails'>) {
  const { data, savePayment } = useData();
  const toast = useToast();
  const payment = data?.payments.find((item) => item.id === route.params.paymentId);
  const [action, setAction] = useState<PaymentStatus | null>(null);
  const [saving, setSaving] = useState(false);
  if (!payment) return <StateView title="Payment not found" />;
  const owner = data?.users.find((item) => item.id === payment.userId);
  const consultation = data?.consultations.find((item) => item.id === payment.consultationId);
  const persist = async () => {
    if (!action) return;
    setSaving(true);
    try {
      await savePayment({ ...payment, status: action });
      setAction(null);
      toast.success(`Status changed to ${action}.`, 'Payment updated');
    } catch { toast.error('No changes were saved.'); } finally { setSaving(false); }
  };
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <Card style={styles.paymentHero}><Text style={styles.eyebrow}>TRANSACTION TOTAL</Text><Text style={styles.amount}>{money(payment.amountCents, payment.currency)}</Text><StatusBadge status={payment.status} /></Card>
      <SectionCard title="Transaction">
        <InfoRow label="Reference" value={payment.id} />
        <InfoRow label="Owner" value={owner?.name ?? 'Unknown'} />
        <InfoRow label="Method" value={payment.methodLabel} />
        <InfoRow label="Created" value={formatDate(payment.createdAt)} />
        <InfoRow label="Consultation" value={consultation?.reason ?? 'Not linked'} />
      </SectionCard>
      <Text style={styles.notice}>Demo actions update local persisted data only. They do not contact a payment processor.</Text>
      {payment.status === 'paid' ? <PrimaryButton title="Issue Demo Refund" onPress={() => setAction('refunded')} /> : null}
      {payment.status === 'pending' ? <View style={styles.actionRow}>
        <Pressable onPress={() => setAction('failed')} style={[styles.actionButton, styles.rejectButton]}><Text style={styles.rejectText}>Mark Failed</Text></Pressable>
        <Pressable onPress={() => setAction('paid')} style={[styles.actionButton, styles.approveButton]}><Text style={styles.approveText}>Mark Paid</Text></Pressable>
      </View> : null}
      <ConfirmModal visible={Boolean(action)} title="Confirm payment update" message={`Change this payment from ${payment.status} to ${action}?`}
        confirmLabel="Update" destructive={action === 'failed' || action === 'refunded'} loading={saving}
        onCancel={() => setAction(null)} onConfirm={persist} />
    </Screen>
  );
}

export function ContentManagementScreen({ navigation }: Props<'ContentManagement'>) {
  const { data, isLoading, error, reload, removeGuidance } = useData();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | GuidanceCategory>('all');
  const [removing, setRemoving] = useState<GuidanceArticle | null>(null);
  const articles = (data?.guidance ?? []).filter((item) =>
    (category === 'all' || item.category === category) &&
    `${item.title} ${item.summary}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <PrimaryButton title="Add Guidance Article" onPress={() => navigation.navigate('GuidanceEditor', {})} />
      <InputField value={query} onChangeText={setQuery} placeholder="Search guidance" leftIcon="search-outline" />
      <View style={styles.chipWrap}>{guidanceOptions.map((item) => <FilterChip key={item.value} label={item.label} selected={category === item.value} onPress={() => setCategory(item.value)} />)}</View>
      {isLoading && !data ? <StateView loading title="Loading guidance" /> :
        error && !data ? <StateView title="Could not load guidance" message={error} actionLabel="Try again" onAction={reload} /> :
        articles.length ? <View style={styles.cardGap}>{articles.map((item) => <Card key={item.id}>
          <View style={styles.between}><Badge label={item.category.replace('-', ' ').toUpperCase()} tone={item.emergency ? 'error' : 'primary'} />
            <Pressable accessibilityLabel={`Delete ${item.title}`} hitSlop={10} onPress={() => setRemoving(item)}><Ionicons name="trash-outline" size={20} color={colors.error} /></Pressable></View>
          <Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.muted}>{item.summary}</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('GuidanceEditor', { articleId: item.id })}><Text style={styles.link}>Edit article</Text></Pressable>
        </Card>)}</View> : <StateView title="No guidance found" message="Create an article or change the filters." icon="book-outline" />}
      <ConfirmModal visible={Boolean(removing)} title="Delete guidance article?" message={removing?.title} confirmLabel="Delete" destructive
        onCancel={() => setRemoving(null)} onConfirm={async () => { if (removing) await removeGuidance(removing.id); setRemoving(null); }} />
    </Screen>
  );
}

export function GuidanceEditorScreen({ route, navigation }: Props<'GuidanceEditor'>) {
  const { data, saveGuidance } = useData();
  const toast = useToast();
  const existing = data?.guidance.find((item) => item.id === route.params?.articleId);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [summary, setSummary] = useState(existing?.summary ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [category, setCategory] = useState<GuidanceCategory>(existing?.category ?? 'pet-care');
  const [emergency, setEmergency] = useState(existing?.emergency ?? false);
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const valid = title.trim().length >= 4 && summary.trim().length >= 10 && body.trim().length >= 20;
  const submit = async () => {
    setAttempted(true);
    if (!valid) return;
    setSaving(true);
    try {
      await saveGuidance({ id: existing?.id ?? makeId('guide'), title: title.trim(), summary: summary.trim(), body: body.trim(), category, emergency, species: existing?.species });
      toast.success('The article is now available in care guidance.', 'Guidance saved');
      navigation.goBack();
    } catch { toast.error('Please try again.'); } finally { setSaving(false); }
  };
  return (
    <Screen contentStyle={styles.page} safeTop={false}>
      <InputField label="Title" required value={title} onChangeText={setTitle} error={attempted && title.trim().length < 4 ? 'Enter at least 4 characters.' : undefined} />
      <InputField label="Summary" required value={summary} onChangeText={setSummary} multiline error={attempted && summary.trim().length < 10 ? 'Enter at least 10 characters.' : undefined} />
      <Text style={styles.fieldLabel}>Category</Text>
      <View style={styles.chipWrap}>{guidanceOptions.slice(1).map((item) => <FilterChip key={item.value} label={item.label} selected={category === item.value} onPress={() => setCategory(item.value as GuidanceCategory)} />)}</View>
      <View><Text style={styles.fieldLabel}>Article body *</Text>
        <TextInput value={body} onChangeText={setBody} multiline textAlignVertical="top" placeholder="Write practical, clear pet-care guidance…" placeholderTextColor={colors.textMuted}
          style={[styles.textArea, attempted && body.trim().length < 20 && styles.inputError]} />
        {attempted && body.trim().length < 20 ? <Text style={styles.errorText}>Enter at least 20 characters.</Text> : null}
      </View>
      <Card><View style={styles.switchRow}><View style={styles.flex}><Text style={styles.rowLabel}>Emergency guidance</Text><Text style={styles.muted}>Highlights this article as urgent.</Text></View><Switch value={emergency} onValueChange={setEmergency} trackColor={{ true: colors.primaryMuted }} thumbColor={emergency ? colors.primary : colors.disabled} /></View></Card>
      <PrimaryButton title={existing ? 'Save Changes' : 'Publish Article'} loading={saving} onPress={submit} />
    </Screen>
  );
}

export function ReportsScreen({ navigation }: Props<'Reports'>) {
  const { data, isLoading, error, reload } = useData();
  if (isLoading && !data) return <StateView loading title="Preparing reports" />;
  if (error && !data) return <StateView title="Could not prepare reports" message={error} actionLabel="Try again" onAction={reload} />;
  if (!data) return null;
  const reports = [
    { id: 'users', title: 'User report', value: data.users.length, subtitle: `${data.users.filter((u) => u.accountStatus === 'suspended').length} suspended`, icon: 'people-outline' as IconName },
    { id: 'consultations', title: 'Consultation report', value: data.consultations.length, subtitle: `${data.consultations.filter((c) => c.status === 'completed').length} completed`, icon: 'chatbubbles-outline' as IconName },
    { id: 'payments', title: 'Payment report', value: money(data.payments.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountCents, 0)), subtitle: `${data.payments.length} transactions`, icon: 'card-outline' as IconName },
    { id: 'pets', title: 'Pet report', value: data.pets.length, subtitle: speciesSummary(data), icon: 'paw-outline' as IconName },
  ];
  return <Screen contentStyle={styles.page} safeTop={false}><Text style={styles.muted}>Live summaries derived from the locally persisted demo records.</Text>
    <View style={styles.cardGap}>{reports.map((item) => <Card key={item.id} onPress={() => navigation.navigate('ReportDetails', { reportId: item.id })}>
      <View style={styles.reportRow}><View style={styles.iconBox}><Ionicons name={item.icon} size={24} color={colors.primary} /></View><View style={styles.flex}><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.muted}>{item.subtitle}</Text></View><Text style={styles.reportValue}>{item.value}</Text></View>
    </Card>)}</View></Screen>;
}

export function ReportDetailsScreen({ route }: Props<'ReportDetails'>) {
  const { data } = useData();
  if (!data) return <StateView loading />;
  const id = route.params.reportId;
  const configs = {
    users: { title: 'Users', rows: [['Total accounts', data.users.length], ['Owners', data.users.filter((u) => u.role === 'owner').length], ['Veterinarians', data.users.filter((u) => u.role === 'vet').length], ['Administrators', data.users.filter((u) => u.role === 'admin').length], ['Suspended', data.users.filter((u) => u.accountStatus === 'suspended').length]] },
    consultations: { title: 'Consultations', rows: [['Total', data.consultations.length], ...(['requested', 'scheduled', 'active', 'completed', 'cancelled'] as const).map((status) => [capitalize(status), data.consultations.filter((c) => c.status === status).length])] },
    payments: { title: 'Payments', rows: [['Transactions', data.payments.length], ['Collected', money(data.payments.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountCents, 0))], ['Pending', data.payments.filter((p) => p.status === 'pending').length], ['Refunded', data.payments.filter((p) => p.status === 'refunded').length]] },
    pets: { title: 'Pets', rows: [['Total profiles', data.pets.length], ...(['dog', 'cat', 'bird', 'rabbit', 'other'] as const).map((species) => [capitalize(species), data.pets.filter((p) => p.species === species).length])] },
  };
  const report = configs[id as keyof typeof configs];
  if (!report) return <StateView title="Report not found" />;
  return <Screen contentStyle={styles.page} safeTop={false}><Card><Text style={styles.title}>{report.title}</Text><Text style={styles.muted}>Current demo data snapshot · {formatDate(new Date().toISOString())}</Text></Card>
    <SectionCard title="Summary">{report.rows.map(([label, value]) => <InfoRow key={String(label)} label={String(label)} value={String(value)} />)}</SectionCard>
    <Text style={styles.notice}>This basic report intentionally avoids external analytics and charting dependencies.</Text></Screen>;
}

export function SystemSettingsScreen({ navigation }: TabProps<'Settings'>) {
  const { data, saveSystemSettings } = useData();
  const { requestLogout } = useLogout();
  const toast = useToast();
  const [notifications, setNotifications] = useState(data?.systemSettings.adminNotifications ?? true);
  const [applications, setApplications] = useState(data?.systemSettings.vetApplications ?? true);
  const [maintenance, setMaintenance] = useState(data?.systemSettings.maintenanceMode ?? false);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await saveSystemSettings({
        adminNotifications: notifications,
        vetApplications: applications,
        maintenanceMode: maintenance,
      });
      toast.success('System settings were updated.', 'Settings saved');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen contentStyle={styles.page}>
      <View>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.muted}>Platform controls and your administrator account.</Text>
      </View>
      <SectionCard title="Platform controls">
        <SettingRow title="Admin notifications" subtitle="Receive operational updates" value={notifications} onChange={setNotifications} />
        <SettingRow title="Vet applications" subtitle="Allow new vet applications" value={applications} onChange={setApplications} />
        <SettingRow title="Maintenance mode" subtitle="Display a demo maintenance state" value={maintenance} onChange={setMaintenance} />
      </SectionCard>
      <PrimaryButton title="Save Settings" loading={saving} onPress={() => void save()} />
      <Card onPress={() => navigation.navigate('AdminProfile')}>
        <ListRow icon="person-circle-outline" title="Administrator profile" subtitle="Edit your name, email and phone" />
      </Card>
      <SectionCard title="System information">
        <InfoRow label="Environment" value="Demo" />
        <InfoRow label="Data storage" value="On-device" />
        <InfoRow label="Application" value="SmartPetCare" />
      </SectionCard>
      <Pressable accessibilityRole="button" onPress={requestLogout} style={styles.logoutButton}>
        <Ionicons name="log-out-outline" size={20} color={colors.error} />
        <Text style={styles.logoutText}>Log Out</Text>
      </Pressable>
    </Screen>
  );
}

export function AdminProfileScreen(_props: Props<'AdminProfile'>) {
  const { user, updateProfile } = useAuth();
  const { requestLogout } = useLogout();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const save = async () => {
    setAttempted(true);
    if (!user || name.trim().length < 2) return;
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() || undefined });
      toast.success('Your administrator details were updated.', 'Profile saved');
    } catch {
      toast.error('Please try again.');
    } finally {
      setSaving(false);
    }
  };
  return <Screen contentStyle={styles.page} safeTop={false}>
    <Card style={styles.identityCard}>
      <ProfilePhoto name={name} uri={user?.avatar} size="xl" editable />
      <Badge label="ADMINISTRATOR" tone="primary" />
    </Card>
    <InputField label="Full name" required value={name} onChangeText={setName} error={attempted && name.trim().length < 2 ? 'Enter your full name.' : undefined} />
    <InputField label="Email" value={user?.email ?? ''} editable={false} hint="Email cannot be changed from the app." />
    <InputField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
    <PrimaryButton title="Save Profile" loading={saving} onPress={save} />
    <Pressable accessibilityRole="button" onPress={requestLogout} style={styles.logoutButton}><Ionicons name="log-out-outline" size={20} color={colors.error} /><Text style={styles.logoutText}>Log Out</Text></Pressable>
  </Screen>;
}

function Kpi({ label, value, icon, color }: { label: string; value: string; icon: IconName; color: string }) {
  const { width } = useWindowDimensions();
  return <Card style={[styles.kpi, width >= 700 && styles.kpiWide]}><View style={[styles.iconBox, { backgroundColor: `${color}15` }]}><Ionicons name={icon} size={22} color={color} /></View><Text style={styles.kpiValue}>{value}</Text><Text style={styles.muted}>{label}</Text></Card>;
}
function MiniKpi({ label, value }: { label: string; value: string | number }) { return <Card style={styles.miniKpi}><Text style={styles.miniValue}>{value}</Text><Text style={styles.muted}>{label}</Text></Card>; }
function SectionCard({ title, children }: { title: string; children: React.ReactNode }) { return <Card><Text style={styles.sectionCardTitle}>{title}</Text><View style={styles.sectionBody}>{children}</View></Card>; }
function Avatar({ name, uri, large }: { name: string; uri?: string | number; large?: boolean }) {
  return <ProfilePhoto name={name} uri={uri} size={large ? 'lg' : 'sm'} />;
}
function StatusBadge({ status }: { status: string }) {
  const tone = status === 'active' || status === 'approved' || status === 'paid' ? 'success' : status === 'pending' || status === 'scheduled' ? 'warning' : status === 'suspended' || status === 'rejected' || status === 'failed' ? 'error' : 'neutral';
  return <Badge label={capitalize(status)} tone={tone} />;
}
function InfoRow({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text selectable style={styles.infoValue}>{value}</Text></View>; }
function EmptyInline({ text }: { text: string }) { return <Text style={styles.emptyInline}>{text}</Text>; }
function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}><Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text></Pressable>; }
function SettingRow({ title, subtitle, value, onChange }: { title: string; subtitle: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.switchRow}><View style={styles.flex}><Text style={styles.rowLabel}>{title}</Text><Text style={styles.muted}>{subtitle}</Text></View><Switch accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{ true: colors.primaryMuted }} thumbColor={value ? colors.primary : colors.disabled} /></View>; }
function money(cents: number, currency = 'PKR') { return `${currency} ${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`; }
function capitalize(value: string) { return value.charAt(0).toUpperCase() + value.slice(1).replace('-', ' '); }
function initials(name?: string) { return (name ?? 'Admin').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase(); }
function formatDate(value: string) { return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
function speciesSummary(data: NonNullable<ReturnType<typeof useData>['data']>) { const kinds = new Set(data.pets.map((pet) => pet.species)); return `${kinds.size} species represented`; }

const roleOptions = [{ label: 'All', value: 'all' }, { label: 'Owners', value: 'owner' }, { label: 'Vets', value: 'vet' }, { label: 'Admins', value: 'admin' }] as const;
const approvalOptions = [{ label: 'Pending', value: 'pending' }, { label: 'Approved', value: 'approved' }, { label: 'Rejected', value: 'rejected' }] as const;
const paymentOptions: { label: string; value: 'all' | PaymentStatus }[] = [{ label: 'All', value: 'all' }, { label: 'Paid', value: 'paid' }, { label: 'Pending', value: 'pending' }, { label: 'Failed', value: 'failed' }, { label: 'Refunded', value: 'refunded' }];
const guidanceOptions: { label: string; value: 'all' | GuidanceCategory }[] = [{ label: 'All', value: 'all' }, { label: 'Pet care', value: 'pet-care' }, { label: 'Wellness', value: 'wellness' }, { label: 'Nutrition', value: 'nutrition' }, { label: 'Emergency', value: 'emergency' }, { label: 'First aid', value: 'first-aid' }, { label: 'Vaccination', value: 'vaccination' }, { label: 'Medication', value: 'medication' }, { label: 'Behavior', value: 'behavior' }];

const styles = StyleSheet.create({
  page: { padding: spacing.screen, paddingBottom: spacing.xxxl, gap: spacing.lg, width: '100%', maxWidth: 960, alignSelf: 'center' },
  hero: { backgroundColor: colors.primary, borderRadius: radii.xl, padding: spacing.xxl, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroTitle: { ...typography.h1, color: colors.white }, heroSubtitle: { ...typography.bodySmall, color: colors.primarySoft, marginTop: spacing.xs },
  eyebrow: { ...typography.caption, color: colors.primaryMuted, fontFamily: 'Poppins_600SemiBold', marginBottom: spacing.xs },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.primary }, flex: { flex: 1 },
  sectionTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text, marginTop: spacing.sm },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  kpi: { minWidth: 145, flexGrow: 1, flexBasis: '45%' }, kpiWide: { flexBasis: '28%' },
  iconBox: { width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  kpiValue: { ...typography.h2, color: colors.text, marginTop: spacing.md },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  sectionCardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text }, sectionBody: { marginTop: spacing.sm },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  smallAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  smallAvatarText: { ...typography.bodySmall, color: colors.primary, fontFamily: 'Poppins_600SemiBold' },
  largeAvatar: { width: 74, height: 74, borderRadius: 37 }, largeAvatarText: { ...typography.h2 },
  identityCard: { alignItems: 'center', gap: spacing.sm }, title: { ...typography.h2, color: colors.text },
  muted: { ...typography.bodySmall, color: colors.textSecondary }, badgeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  miniKpi: { flex: 1, minWidth: 100, alignItems: 'center' }, miniValue: { ...typography.h2, color: colors.primary },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  infoLabel: { ...typography.bodySmall, color: colors.textSecondary }, infoValue: { ...typography.bodySmall, color: colors.text, fontFamily: 'Poppins_500Medium', flex: 1, textAlign: 'right' },
  notice: { ...typography.bodySmall, color: colors.textSecondary, backgroundColor: colors.primarySoft, borderRadius: radii.md, padding: spacing.md },
  actionRow: { flexDirection: 'row', gap: spacing.md }, actionButton: { flex: 1, minHeight: 52, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  rejectButton: { backgroundColor: colors.errorSoft, borderWidth: 1, borderColor: colors.error }, rejectText: { ...typography.button, color: colors.error },
  approveButton: { backgroundColor: colors.primary }, approveText: { ...typography.button, color: colors.white },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { minHeight: 40, borderRadius: radii.round, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary }, chipText: { ...typography.bodySmall, color: colors.textSecondary }, chipTextSelected: { color: colors.white, fontFamily: 'Poppins_600SemiBold' },
  paymentHero: { alignItems: 'center', gap: spacing.sm }, amount: { ...typography.h1, color: colors.text },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, cardGap: { gap: spacing.md },
  cardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text, marginTop: spacing.md }, link: { ...typography.button, color: colors.primary, marginTop: spacing.lg },
  fieldLabel: { ...typography.bodySmall, color: colors.text, fontFamily: 'Poppins_500Medium', marginBottom: spacing.sm },
  textArea: { minHeight: 180, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, padding: spacing.md, ...typography.body, color: colors.text, backgroundColor: colors.white },
  inputError: { borderColor: colors.error }, errorText: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
  switchRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowLabel: { ...typography.body, color: colors.text, fontFamily: 'Poppins_500Medium' },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, reportValue: { ...typography.h2, color: colors.primary },
  emptyInline: { ...typography.bodySmall, color: colors.textMuted, textAlign: 'center', padding: spacing.xl },
  logoutButton: { minHeight: 52, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.error, borderRadius: radii.md },
  logoutText: { ...typography.button, color: colors.error },
});
