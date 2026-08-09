import { ReactNode, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { NavigationProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InputField, PrimaryButton } from '../components';
import { useAuth } from '../contexts';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';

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
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 },
        ]}
      >
        {onBack ? (
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
        ) : null}
        <Image source={appLogo} style={styles.logo} resizeMode="contain" accessibilityLabel="SmartPetCare logo" />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type RegisterProps = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: RegisterProps) {
  const { register, isLoading, error } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = async () => {
    const next = {
      name: name.trim() ? undefined : 'Enter your full name.',
      email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Enter a valid email.',
      password: password.length >= 8 ? undefined : 'Use at least 8 characters.',
      confirm: confirm === password ? undefined : 'Passwords do not match.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    try {
      await register({ name, email, phone: phone || undefined, password, role: 'owner' });
      navigation.getParent<NavigationProp<RootStackParamList>>()?.reset({
        index: 0,
        routes: [{ name: 'Owner' }],
      });
    } catch {
      // AuthContext exposes the user-facing error.
    }
  };

  return (
    <AuthFrame
      title="Create your account"
      subtitle="Join SmartPetCare as a pet owner."
      onBack={navigation.goBack}
    >
      <InputField label="Full name" required leftIcon="person-outline" value={name} onChangeText={setName} error={errors.name} />
      <InputField label="Email" required leftIcon="mail-outline" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" error={errors.email} />
      <InputField label="Phone" leftIcon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <InputField label="Password" required leftIcon="lock-closed-outline" value={password} onChangeText={setPassword} isPassword error={errors.password} />
      <InputField label="Confirm password" required leftIcon="shield-checkmark-outline" value={confirm} onChangeText={setConfirm} isPassword error={errors.confirm} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton title="Create Account" onPress={() => void submit()} loading={isLoading} />
      <Text style={styles.footer}>
        Already registered? <Text style={styles.link} onPress={navigation.goBack}>Log in</Text>
      </Text>
    </AuthFrame>
  );
}

type ForgotProps = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: ForgotProps) {
  const { requestPasswordReset, isLoading, error } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [fieldError, setFieldError] = useState<string>();

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(identifier.trim())) {
      setFieldError('Enter the email linked to your account.');
      return;
    }
    try {
      const result = await requestPasswordReset(identifier);
      navigation.navigate('OTPVerification', {
        identifier: identifier.trim().toLowerCase(),
        hintCode: result.code,
      });
    } catch {
      // AuthContext exposes the user-facing error.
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
  const [code, setCode] = useState(route.params.hintCode ?? '');
  const [error, setError] = useState<string>();

  const verify = async () => {
    if (code.length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    try {
      await verifyResetCode(route.params.identifier, code);
      navigation.navigate('NewPassword', { identifier: route.params.identifier, code });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code.');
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
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = async () => {
    const next = {
      password: password.length >= 8 ? undefined : 'Use at least 8 characters.',
      confirm: password === confirm ? undefined : 'Passwords do not match.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    try {
      await resetPassword(route.params.identifier, route.params.code, password);
      navigation.popToTop();
    } catch {
      // AuthContext exposes the user-facing error.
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
  mockNote: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
