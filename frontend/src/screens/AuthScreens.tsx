import { ReactNode, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { NavigationProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InputField, KeyboardScreen, PrimaryButton, SegmentedControl, useToast } from '../components';
import { useAuth } from '../contexts';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';
import type { UserRole } from '../types';
import { colors, radii, spacing, typography } from '../theme';

const appLogo = require('../assets/logos/app-logo-mark.png');

type FrameProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  onBack?: () => void;
};

function AuthFrame({ title, subtitle, children, onBack }: FrameProps) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardScreen
      style={styles.flex}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <StatusBar style="dark" />
      {onBack ? (
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
      ) : null}
      <Image source={appLogo} style={styles.logo} resizeMode="contain" accessibilityLabel="SmartPetCare logo" />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={styles.form}>{children}</View>
    </KeyboardScreen>
  );
}

type RegisterProps = NativeStackScreenProps<AuthStackParamList, 'Register'>;
type RegisterRole = Extract<UserRole, 'owner' | 'vet'>;

export function RegisterScreen({ navigation }: RegisterProps) {
  const { register, isLoading, error, clearError } = useAuth();
  const toast = useToast();
  const [role, setRole] = useState<RegisterRole>('owner');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [pendingApproval, setPendingApproval] = useState<{ name: string; email: string } | null>(null);

  const onRoleChange = (next: RegisterRole) => {
    setRole(next);
    setErrors({});
    clearError();
  };

  const submit = async () => {
    const next = {
      name: name.trim() ? undefined : 'Enter your full name.',
      email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Enter a valid email.',
      password: password.length >= 8 ? undefined : 'Use at least 8 characters.',
      confirm: confirm === password ? undefined : 'Passwords do not match.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      toast.warning('Please fix the highlighted fields.');
      return;
    }
    try {
      const result = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        password,
        role,
      });
      if (result.awaitingApproval) {
        toast.info('Your account is waiting for admin approval.', 'Registration received');
        setPendingApproval({ name: result.user.name, email: result.user.email });
        return;
      }
      toast.success('Your owner account is ready.', 'Welcome to SmartPetCare');
      navigation.getParent<NavigationProp<RootStackParamList>>()?.reset({
        index: 0,
        routes: [{ name: 'Owner' }],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create your account.');
    }
  };

  if (pendingApproval) {
    return (
      <AuthFrame
        title="Awaiting admin approval"
        subtitle="Your veterinarian account was created successfully."
        onBack={() => navigation.goBack()}
      >
        <View style={styles.pendingCard}>
          <View style={styles.pendingIcon}>
            <Ionicons name="time-outline" size={32} color={colors.primary} />
          </View>
          <Text style={styles.pendingTitle}>Please wait for admin approval</Text>
          <Text style={styles.pendingBody}>
            Hi {pendingApproval.name}, we received your registration for {pendingApproval.email}. An administrator
            must approve your veterinarian account before you can sign in.
          </Text>
          <Text style={styles.pendingHint}>
            You will be able to log in after approval. Clinic details can be completed from your vet profile once
            access is granted.
          </Text>
        </View>
        <PrimaryButton title="Back to Login" onPress={() => navigation.goBack()} />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Create your account"
      subtitle={
        role === 'vet'
          ? 'Register as a veterinarian. Admin approval is required before login.'
          : 'Join SmartPetCare as a pet owner.'
      }
      onBack={navigation.goBack}
    >
      <SegmentedControl
        value={role}
        onChange={onRoleChange}
        options={[
          { label: 'Pet Owner', value: 'owner' },
          { label: 'Veterinarian', value: 'vet' },
        ]}
      />
      {role === 'vet' ? (
        <View style={styles.vetNotice}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <Text style={styles.vetNoticeText}>
            After you register, wait for an administrator to approve your account before logging in.
          </Text>
        </View>
      ) : null}
      <InputField label="Full name" required leftIcon="person-outline" value={name} onChangeText={setName} error={errors.name} />
      <InputField
        label="Email"
        required
        leftIcon="mail-outline"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        error={errors.email}
      />
      <InputField label="Phone" leftIcon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <InputField
        label="Password"
        required
        leftIcon="lock-closed-outline"
        value={password}
        onChangeText={setPassword}
        isPassword
        error={errors.password}
      />
      <InputField
        label="Confirm password"
        required
        leftIcon="shield-checkmark-outline"
        value={confirm}
        onChangeText={setConfirm}
        isPassword
        error={errors.confirm}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        title={role === 'vet' ? 'Register as Veterinarian' : 'Create Account'}
        onPress={() => void submit()}
        loading={isLoading}
      />
      <Text style={styles.footer}>
        Already registered?{' '}
        <Text style={styles.link} onPress={navigation.goBack}>
          Log in
        </Text>
      </Text>
    </AuthFrame>
  );
}

type ForgotProps = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: ForgotProps) {
  const { requestPasswordReset, isLoading, error } = useAuth();
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [fieldError, setFieldError] = useState<string>();

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(identifier.trim())) {
      setFieldError('Enter the email linked to your account.');
      toast.warning('Enter a valid email address.');
      return;
    }
    try {
      const result = await requestPasswordReset(identifier);
      toast.success('Enter the verification code to continue.', 'Code sent');
      navigation.navigate('OTPVerification', {
        identifier: identifier.trim().toLowerCase(),
        hintCode: result.code,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send a reset code.');
    }
  };

  return (
    <AuthFrame title="Forgot password?" subtitle="We’ll send a verification code to your email." onBack={navigation.goBack}>
      <InputField label="Email" required leftIcon="mail-outline" value={identifier} onChangeText={(value) => { setIdentifier(value); setFieldError(undefined); }} keyboardType="email-address" autoCapitalize="none" error={fieldError} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton title="Send Code" onPress={() => void submit()} loading={isLoading} />
    </AuthFrame>
  );
}

type OTPProps = NativeStackScreenProps<AuthStackParamList, 'OTPVerification'>;

export function OTPVerificationScreen({ navigation, route }: OTPProps) {
  const { verifyResetCode, isLoading, error: authError } = useAuth();
  const toast = useToast();
  const [code, setCode] = useState(route.params.hintCode ?? '');
  const [error, setError] = useState<string>();

  const verify = async () => {
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.');
      toast.warning('Enter the 6-digit code.');
      return;
    }
    try {
      await verifyResetCode(route.params.identifier, code);
      toast.success('Choose a new password.', 'Code verified');
      navigation.navigate('NewPassword', { identifier: route.params.identifier, code });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid code.';
      setError(message);
      toast.error(message);
    }
  };

  return (
    <AuthFrame title="Verify your email" subtitle={`Enter the code sent to ${route.params.identifier}.`} onBack={navigation.goBack}>
      <InputField
        label="Verification code"
        required
        leftIcon="keypad-outline"
        value={code}
        onChangeText={(value) => {
          setCode(value.replace(/\D/g, '').slice(0, 6));
          setError(undefined);
        }}
        keyboardType="number-pad"
        maxLength={6}
        error={error ?? authError ?? undefined}
        hint={route.params.hintCode ? `Dev code: ${route.params.hintCode}` : 'Check your email for the code.'}
      />
      <PrimaryButton title="Verify Code" onPress={() => void verify()} loading={isLoading} />
    </AuthFrame>
  );
}

type NewPasswordProps = NativeStackScreenProps<AuthStackParamList, 'NewPassword'>;

export function NewPasswordScreen({ navigation, route }: NewPasswordProps) {
  const { resetPassword, isLoading, error } = useAuth();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = async () => {
    const next = {
      password: password.length >= 8 ? undefined : 'Use at least 8 characters.',
      confirm: password === confirm ? undefined : 'Passwords do not match.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      toast.warning('Please check your new password.');
      return;
    }
    try {
      await resetPassword(route.params.identifier, route.params.code, password);
      toast.success('You can sign in with your new password.', 'Password updated');
      navigation.popToTop();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not reset password.');
    }
  };

  return (
    <AuthFrame title="Set a new password" subtitle="Choose a secure password you haven’t used before." onBack={navigation.goBack}>
      <InputField label="New password" required leftIcon="lock-closed-outline" value={password} onChangeText={setPassword} isPassword error={errors.password} />
      <InputField label="Confirm password" required leftIcon="shield-checkmark-outline" value={confirm} onChangeText={setConfirm} isPassword error={errors.confirm} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton title="Reset Password" onPress={() => void submit()} loading={isLoading} />
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: 28 },
  back: { alignSelf: 'flex-start', paddingVertical: spacing.sm, paddingRight: spacing.lg },
  backText: { ...typography.bodySmall, color: colors.link, fontFamily: 'Poppins_500Medium' },
  logo: { alignSelf: 'center', width: 88, height: 64, marginTop: spacing.md },
  title: { ...typography.h1, color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  form: { gap: spacing.lg, marginTop: spacing.xxl },
  error: { ...typography.bodySmall, color: colors.error, textAlign: 'center' },
  footer: { ...typography.bodySmall, color: colors.textSecondary, textAlign: 'center' },
  link: { color: colors.link, fontFamily: 'Poppins_600SemiBold' },
  vetNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  vetNoticeText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  pendingCard: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
  },
  pendingIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  pendingTitle: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
  },
  pendingBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  pendingHint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
