import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, FormField, KeyboardScreen, ListRow, PrimaryButton, ProfilePhoto, Screen, StateView, useToast } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { NotificationPreferences } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';

type EditProps = NativeStackScreenProps<OwnerStackParamList, 'EditProfile'>;
type NotificationProps = NativeStackScreenProps<OwnerStackParamList, 'NotificationSettings'>;
type ChangePasswordProps = NativeStackScreenProps<OwnerStackParamList, 'ChangePassword'>;
type HelpProps = NativeStackScreenProps<OwnerStackParamList, 'HelpSupport'>;
type FAQProps = NativeStackScreenProps<OwnerStackParamList, 'FAQs'>;
type ContactProps = NativeStackScreenProps<OwnerStackParamList, 'ContactSupport'>;
type ReportProps = NativeStackScreenProps<OwnerStackParamList, 'ReportIssue'>;
type FeedbackProps = NativeStackScreenProps<OwnerStackParamList, 'Feedback'>;
type PrivacyProps = NativeStackScreenProps<OwnerStackParamList, 'PrivacyPolicy'>;
type AboutProps = NativeStackScreenProps<OwnerStackParamList, 'AboutUs'>;

export function EditProfileScreen({ navigation }: EditProps) {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const errors = {
    name: name.trim() ? '' : 'Name is required.',
  };
  const save = async () => {
    setSubmitted(true);
    setError('');
    if (!user || errors.name) {
      toast.warning('Enter your name to continue.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() || undefined });
      toast.success('Your profile details were updated.', 'Profile saved');
      navigation.goBack();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save your profile.';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <FormScreen>
      <ProfilePhoto name={user?.name} uri={user?.avatar} size="xl" editable />
      <FormField label="Full name" required error={submitted ? errors.name : undefined}>
        <TextInput
          accessibilityLabel="Full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          style={[styles.input, submitted && errors.name && styles.inputError]}
        />
      </FormField>
      <FormField label="Email" hint="Email cannot be changed from the app.">
        <TextInput
          accessibilityLabel="Email address"
          value={user?.email ?? ''}
          editable={false}
          style={[styles.input, styles.inputDisabled]}
        />
      </FormField>
      <FormField label="Phone number">
        <TextInput
          accessibilityLabel="Phone number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          style={styles.input}
        />
      </FormField>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <PrimaryButton title="Save Profile" loading={saving} onPress={() => void save()} />
    </FormScreen>
  );
}

export function NotificationSettingsScreen({ navigation }: NotificationProps) {
  const { user } = useAuth();
  const { data, saveNotificationPreferences } = useData();
  const toast = useToast();
  const existing = data?.notificationPreferences.find((item) => item.userId === user?.id);
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => existing ?? {
    userId: user?.id ?? '', push: true, email: true, sms: false, reminders: true, healthAlerts: true, chatMessages: true, marketing: false,
  });
  const [saving, setSaving] = useState(false);
  const [deviceNote, setDeviceNote] = useState<string | null>(null);
  const options: Array<{ key: Exclude<keyof NotificationPreferences, 'userId'>; title: string; subtitle: string }> = [
    { key: 'push', title: 'Push notifications', subtitle: 'Updates on this device' },
    { key: 'email', title: 'Email notifications', subtitle: 'Important account and care updates' },
    { key: 'sms', title: 'SMS notifications', subtitle: 'Urgent updates by text' },
    { key: 'reminders', title: 'Care reminders', subtitle: 'Vaccinations, feeding and appointments' },
    { key: 'healthAlerts', title: 'Health alerts', subtitle: 'Pet health and symptom updates' },
    { key: 'chatMessages', title: 'Chat messages', subtitle: 'New messages from veterinarians' },
    { key: 'marketing', title: 'Tips and offers', subtitle: 'Optional news from SmartPetCare' },
  ];
  const save = async () => {
    if (!user) return;
    setSaving(true);
    setDeviceNote(null);
    try {
      await saveNotificationPreferences({ ...preferences, userId: user.id });
      if (preferences.push) {
        const { registerForPushNotifications } = await import('../../services/pushNotifications');
        const result = await registerForPushNotifications();
        if (!result.token) setDeviceNote(result.message ?? 'Preferences saved. Device push registration pending.');
      } else {
        const { unregisterPushNotifications } = await import('../../services/pushNotifications');
        await unregisterPushNotifications();
      }
      toast.success('Your notification preferences were updated.', 'Preferences saved');
      navigation.goBack();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen safeTop={false} contentStyle={styles.settingsContent}>
      <Text style={styles.lead}>Choose how SmartPetCare keeps you informed.</Text>
      <Card style={styles.preferenceCard}>
        {options.map((option, index) => (
          <View key={option.key} style={[styles.preferenceRow, index < options.length - 1 && styles.divider]}>
            <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{option.title}</Text><Text style={styles.rowSubtitle}>{option.subtitle}</Text></View>
            <Switch accessibilityLabel={option.title} value={preferences[option.key]} onValueChange={(value) => setPreferences((current) => ({ ...current, [option.key]: value }))} trackColor={{ false: colors.borderStrong, true: colors.primaryMuted }} thumbColor={preferences[option.key] ? colors.primary : colors.white} />
          </View>
        ))}
      </Card>
      {deviceNote ? <Text style={styles.rowSubtitle}>{deviceNote}</Text> : null}
      <PrimaryButton title="Save Preferences" loading={saving} onPress={() => void save()} />
    </Screen>
  );
}

export function ChangePasswordScreen(_: ChangePasswordProps) {
  const { changePassword, isLoading, error } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);
  const errors = {
    current: current ? '' : 'Enter your current password.',
    password: password.length >= 8 ? '' : 'Use at least 8 characters.',
    confirm: confirm === password && confirm ? '' : 'Passwords do not match.',
  };
  if (success) return <Screen scroll={false} safeTop={false}><StateView title="Password updated" message="Your password change has been confirmed." icon="checkmark-circle-outline" actionLabel="Done" onAction={() => setSuccess(false)} /></Screen>;
  const submit = async () => {
    setSubmitted(true);
    if (errors.current || errors.password || errors.confirm) {
      toast.warning('Please check the password fields.');
      return;
    }
    try {
      await changePassword(current, password);
      toast.success('Use your new password next time you sign in.', 'Password updated');
      setSuccess(true);
      setCurrent('');
      setPassword('');
      setConfirm('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update password.');
    }
  };
  return (
    <FormScreen>
      <Text style={styles.lead}>Create a strong password you do not use elsewhere.</Text>
      <PasswordField label="Current password" value={current} onChange={setCurrent} error={submitted ? errors.current : undefined} />
      <PasswordField label="New password" value={password} onChange={setPassword} error={submitted ? errors.password : undefined} />
      <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} error={submitted ? errors.confirm : undefined} />
      {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
      <PrimaryButton title="Update Password" loading={isLoading} onPress={() => void submit()} />
      <Text style={styles.localNotice}>Local demo only: credentials are stored on this device, not in production-secure storage.</Text>
    </FormScreen>
  );
}

function PasswordField({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error?: string }) {
  const [visible, setVisible] = useState(false);
  return <FormField label={label} required error={error}><View style={[styles.inputWrap, error && styles.inputError]}><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} secureTextEntry={!visible} autoCapitalize="none" style={styles.flexInput} /><Pressable accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label}`} onPress={() => setVisible((item) => !item)}><Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.textMuted} /></Pressable></View></FormField>;
}

export function HelpSupportScreen({ navigation }: HelpProps) {
  return (
    <Screen safeTop={false} contentStyle={styles.supportContent}>
      <View style={styles.supportHero}><View style={styles.supportIcon}><Ionicons name="headset-outline" size={34} color={colors.primary} /></View><Text style={styles.supportTitle}>How can we help?</Text><Text style={styles.lead}>Find answers or tell our support team what you need.</Text></View>
      <Card style={styles.supportMenu}>
        <ListRow title="Frequently Asked Questions" subtitle="Quick answers to common questions" icon="help-circle-outline" onPress={() => navigation.navigate('FAQs')} />
        <View style={styles.divider} />
        <ListRow title="Contact Support" subtitle="Send a message to our team" icon="chatbubble-ellipses-outline" onPress={() => navigation.navigate('ContactSupport')} />
        <View style={styles.divider} />
        <ListRow title="Report an Issue" subtitle="Tell us about a problem" icon="bug-outline" onPress={() => navigation.navigate('ReportIssue')} />
        <View style={styles.divider} />
        <ListRow title="Send Feedback" subtitle="Help us improve SmartPetCare" icon="star-outline" onPress={() => navigation.navigate('Feedback')} />
      </Card>
    </Screen>
  );
}

const faqs = [
  ['How do I add a pet?', 'Open My Pets and tap the purple plus button. Complete the required name and species fields, then save.'],
  ['Can I edit or delete a pet?', 'Open the pet profile and use Edit or Delete beneath the profile image. Deleting also removes connected care data.'],
  ['Where are vaccination records?', 'Open a pet, choose Records, then select Vaccinations.'],
  ['How do alerts work?', 'Unread alerts are highlighted. Opening an alert marks it as read and takes you to relevant health records.'],
  ['Is my data saved?', 'Pet and account changes are stored locally on this device in the current prototype.'],
];

export function FAQsScreen(_: FAQProps) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen safeTop={false} contentStyle={styles.supportContent}>
      {faqs.map(([question, answer], index) => (
        <Pressable key={question} accessibilityRole="button" accessibilityState={{ expanded: open === index }} onPress={() => setOpen(open === index ? null : index)} style={styles.faqCard}>
          <View style={styles.faqTitleRow}><Text style={styles.rowTitle}>{question}</Text><Ionicons name={open === index ? 'remove' : 'add'} size={22} color={colors.primary} /></View>
          {open === index ? <Text style={styles.faqAnswer}>{answer}</Text> : null}
        </Pressable>
      ))}
    </Screen>
  );
}

export function ContactSupportScreen(_: ContactProps) {
  return <MessageForm kind="support" title="Contact support" intro="Send your question and we will confirm it locally." placeholder="How can we help?" />;
}
export function ReportIssueScreen(_: ReportProps) {
  return <MessageForm kind="issue" title="Report an issue" intro="Describe what happened and what you expected." placeholder="Steps to reproduce the issue…" />;
}
export function FeedbackScreen(_: FeedbackProps) {
  return <MessageForm kind="feedback" title="Share feedback" intro="Your ideas help us build better pet care experiences." placeholder="What should we improve?" rating />;
}

function MessageForm({ kind, title, intro, placeholder, rating }: { kind: string; title: string; intro: string; placeholder: string; rating?: boolean }) {
  const { user } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [stars, setStars] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [sent, setSent] = useState(false);
  const invalid = !subject.trim() || message.trim().length < 10 || (rating && !stars);
  if (sent) return <Screen scroll={false} safeTop={false}><StateView title="Thank you" message={`Your ${kind} has been recorded locally. Our team can follow up at ${user?.email}.`} icon="checkmark-circle-outline" actionLabel="Send Another" onAction={() => { setSubject(''); setMessage(''); setStars(0); setSubmitted(false); setSent(false); }} /></Screen>;
  return (
    <FormScreen>
      <Text style={styles.formTitle}>{title}</Text><Text style={styles.lead}>{intro}</Text>
      {rating ? <FormField label="Rating" required error={submitted && !stars ? 'Choose a rating.' : undefined}><View style={styles.stars}>{[1, 2, 3, 4, 5].map((star) => <Pressable key={star} accessibilityLabel={`${star} stars`} onPress={() => setStars(star)}><Ionicons name={star <= stars ? 'star' : 'star-outline'} size={31} color={colors.warning} /></Pressable>)}</View></FormField> : null}
      <FormField label="Subject" required error={submitted && !subject.trim() ? 'Subject is required.' : undefined}><TextInput accessibilityLabel="Subject" value={subject} onChangeText={setSubject} placeholder="Short summary" style={styles.input} /></FormField>
      <FormField label="Message" required error={submitted && message.trim().length < 10 ? 'Enter at least 10 characters.' : undefined}><TextInput accessibilityLabel="Message" value={message} onChangeText={setMessage} placeholder={placeholder} multiline numberOfLines={6} textAlignVertical="top" style={[styles.input, styles.messageInput]} /></FormField>
      <PrimaryButton title="Submit" onPress={() => { setSubmitted(true); if (!invalid) setSent(true); }} />
      <Text style={styles.localNotice}>Submission is stored as a local confirmation in this prototype.</Text>
    </FormScreen>
  );
}

export function PrivacyPolicyScreen(_: PrivacyProps) {
  return <LegalScreen title="Privacy Policy" updated="Updated August 8, 2026" sections={[
    ['Information we use', 'SmartPetCare uses account details, pet profiles and care records to provide the features you request. This prototype stores app data locally on your device.'],
    ['How information is used', 'Your information supports pet profiles, reminders, health summaries, consultations and account preferences.'],
    ['Your choices', 'You can update account and notification settings at any time. Deleting a pet also removes its linked reminders, vaccinations, diet and tracking entries.'],
    ['Security and support', 'Use a unique password and protect access to your device. Contact support from the app if you have privacy questions.'],
  ]} />;
}

export function AboutUsScreen(_: AboutProps) {
  return (
    <Screen safeTop={false} contentStyle={styles.legalContent}>
      <View style={styles.aboutLogo}><Ionicons name="paw" size={45} color={colors.white} /></View>
      <Text style={styles.aboutTitle}>SmartPetCare</Text>
      <Text style={styles.aboutTagline}>Better care for every companion.</Text>
      <Card style={styles.aboutCard}><Text style={styles.legalText}>SmartPetCare brings pet profiles, health information, reminders and access to care into one calm, easy-to-use experience for pet families.</Text></Card>
      <Text style={styles.aboutVersion}>Version 1.0.0</Text>
    </Screen>
  );
}

function LegalScreen({ title, updated, sections }: { title: string; updated: string; sections: string[][] }) {
  return <Screen safeTop={false} contentStyle={styles.legalContent}><Text style={styles.formTitle}>{title}</Text><Text style={styles.updated}>{updated}</Text>{sections.map(([heading, body]) => <View key={heading} style={styles.legalSection}><Text style={styles.legalHeading}>{heading}</Text><Text style={styles.legalText}>{body}</Text></View>)}</Screen>;
}

function FormScreen({ children }: { children: React.ReactNode }) {
  return (
    <KeyboardScreen style={{ flex: 1 }} offset={72} contentContainerStyle={styles.formContent}>
      {children}
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  formContent: { padding: spacing.screen, paddingBottom: 48, gap: spacing.xl, backgroundColor: '#FBFAFF' },
  settingsContent: { padding: spacing.screen, paddingBottom: 48, gap: spacing.xl, backgroundColor: '#FBFAFF' },
  profileIcon: { width: 78, height: 78, borderRadius: 39, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  lead: { ...typography.body, color: colors.textSecondary, lineHeight: 23, textAlign: 'center' },
  input: { minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.white, ...typography.body, color: colors.text },
  inputDisabled: { backgroundColor: colors.surfaceMuted, color: colors.textSecondary },
  inputError: { borderColor: colors.error }, inputWrap: { minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flexInput: { flex: 1, ...typography.body, color: colors.text }, localNotice: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  errorText: { ...typography.bodySmall, color: colors.error, textAlign: 'center' },
  preferenceCard: { paddingVertical: 0 }, preferenceRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, rowTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text, flex: 1 },
  rowSubtitle: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.xs },
  supportContent: { padding: spacing.screen, paddingBottom: 48, backgroundColor: '#FBFAFF' }, supportHero: { alignItems: 'center', paddingVertical: spacing.xl },
  supportIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  supportTitle: { ...typography.h1, color: colors.text, marginTop: spacing.md }, supportMenu: { marginTop: spacing.xl, paddingVertical: 0 },
  faqCard: { padding: spacing.lg, marginBottom: spacing.md, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.white },
  faqTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, faqAnswer: { ...typography.bodySmall, color: colors.textSecondary, lineHeight: 21, marginTop: spacing.md },
  formTitle: { ...typography.h1, color: colors.text, textAlign: 'center' }, messageInput: { minHeight: 140, paddingTop: spacing.md },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md }, legalContent: { padding: spacing.screen, paddingBottom: 48, backgroundColor: '#FBFAFF' },
  updated: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.xl },
  legalSection: { marginBottom: spacing.xl }, legalHeading: { ...typography.h2, fontSize: 18, color: colors.text, marginBottom: spacing.sm }, legalText: { ...typography.body, color: colors.textSecondary, lineHeight: 24 },
  aboutLogo: { width: 96, height: 96, borderRadius: 30, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, marginTop: spacing.xl },
  aboutTitle: { ...typography.brand, color: colors.text, textAlign: 'center', marginTop: spacing.lg }, aboutTagline: { ...typography.body, color: colors.primary, textAlign: 'center', marginTop: spacing.xs },
  aboutCard: { marginTop: spacing.xxl }, aboutVersion: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
