import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { NavigationProp } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  InputField,
  OutlineButton,
  PrimaryButton,
} from '../components';
import { colors, typography } from '../theme';
import type { AuthStackParamList, RootStackParamList } from '../navigation/types';
import { useAuth } from '../contexts';
import { demoCredentials } from '../data/seed';

const appLogo = require('../assets/logos/app-logo-mark.png');

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const { login, isLoading, error } = useAuth();

  const onLogin = async (nextEmail = email, nextPassword = password) => {
    const nextErrors = {
      email: nextEmail.trim() ? undefined : 'Enter your email or phone number.',
      password: nextPassword ? undefined : 'Enter your password.',
    };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) return;
    try {
      const user = await login(nextEmail, nextPassword);
      const destination = user.role === 'owner' ? 'Owner' : user.role === 'vet' ? 'Vet' : 'Admin';
      navigation.getParent<NavigationProp<RootStackParamList>>()?.reset({
        index: 0,
        routes: [{ name: destination }],
      });
    } catch {
      // AuthContext exposes the user-facing error.
    }
  };

  const onDemoLogin = (role: keyof typeof demoCredentials) => {
    const credential = demoCredentials[role];
    setEmail(credential.email);
    setPassword(credential.password);
    void onLogin(credential.email, credential.password);
  };

  const onRegister = () => navigation.navigate('Register');

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 36,
            paddingBottom: insets.bottom + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>Welcome Back!</Text>
        <Image source={appLogo} style={styles.logo} resizeMode="contain" accessibilityLabel="SmartPetCare logo" />

        <View style={styles.form}>
          <InputField
            leftIcon="person-outline"
            placeholder="user@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setErrors((current) => ({ ...current, email: undefined }));
            }}
            error={errors.email}
          />
          <InputField
            leftIcon="lock-closed-outline"
            placeholder="••••••••"
            isPassword
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              setErrors((current) => ({ ...current, password: undefined }));
            }}
            error={errors.password}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('ForgotPassword')}
            style={styles.forgotWrap}
          >
            <Text style={styles.forgot}>Forgot Password?</Text>
          </Pressable>

          {error ? <Text style={styles.formError}>{error}</Text> : null}
          <PrimaryButton title="Login" onPress={() => void onLogin()} loading={isLoading} />

          <View style={styles.demoBlock}>
            <Text style={styles.demoLabel}>Quick demo access</Text>
            <View style={styles.demoRow}>
              {(['owner', 'vet', 'admin'] as const).map((role) => (
                <Pressable
                  key={role}
                  disabled={isLoading}
                  onPress={() => onDemoLogin(role)}
                  style={({ pressed }) => [styles.demoChip, pressed && styles.demoPressed]}
                >
                  <Text style={styles.demoText}>{role[0].toUpperCase() + role.slice(1)}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.line} />
            <Text style={styles.or}>OR</Text>
            <View style={styles.line} />
          </View>

          <OutlineButton title="Register" onPress={onRegister} />
        </View>

        <Text style={styles.footer}>
          Don&apos;t have an account?{' '}
          <Text style={styles.footerLink} onPress={onRegister}>
            Sign Up
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 28,
  },
  heading: {
    ...typography.h1,
    color: colors.text,
    textAlign: 'center',
  },
  logo: {
    alignSelf: 'center',
    width: 96,
    height: 70,
    marginTop: 18,
    marginBottom: 28,
  },
  form: {
    gap: 14,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 4,
  },
  forgot: {
    ...typography.bodySmall,
    color: colors.link,
    fontFamily: 'Poppins_500Medium',
  },
  formError: {
    ...typography.bodySmall,
    color: colors.error,
    textAlign: 'center',
  },
  demoBlock: {
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  demoLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 8,
  },
  demoChip: {
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  demoPressed: {
    opacity: 0.7,
  },
  demoText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontFamily: 'Poppins_600SemiBold',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 4,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  or: {
    ...typography.caption,
    color: colors.textMuted,
  },
  footer: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 'auto',
    paddingTop: 28,
  },
  footerLink: {
    color: colors.link,
    fontFamily: 'Poppins_600SemiBold',
  },
});
