import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton, OutlineButton, Screen } from '../components';
import { useAuth } from '../contexts';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';

type LogoutProps = NativeStackScreenProps<RootStackParamList, 'LogoutConfirmation'>;

export function LogoutConfirmationScreen({ navigation }: LogoutProps) {
  const { logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const confirm = async () => {
    setLoading(true);
    setError(undefined);
    try {
      await logout();
      navigation.replace('LogoutSuccess');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not log out.');
      setLoading(false);
    }
  };

  return (
    <Screen scroll={false} contentStyle={styles.content}>
      <View style={styles.icon}>
        <Ionicons name="log-out-outline" size={42} color={colors.error} />
      </View>
      <Text style={styles.title}>Log out?</Text>
      <Text style={styles.message}>You’ll need to sign in again to access your SmartPetCare account.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <PrimaryButton title="Yes, Log Out" onPress={() => void confirm()} loading={loading} />
        <OutlineButton title="Cancel" onPress={navigation.goBack} />
      </View>
    </Screen>
  );
}

type SuccessProps = NativeStackScreenProps<RootStackParamList, 'LogoutSuccess'>;

export function LogoutSuccessScreen({ navigation }: SuccessProps) {
  return (
    <Screen scroll={false} contentStyle={styles.content}>
      <View style={[styles.icon, styles.successIcon]}>
        <Ionicons name="checkmark" size={44} color={colors.success} />
      </View>
      <Text style={styles.title}>You’re logged out</Text>
      <Text style={styles.message}>Your session ended safely. See you and your pets again soon.</Text>
      <View style={styles.actions}>
        <PrimaryButton
          title="Back to Login"
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Auth', params: { screen: 'Login' } }] })}
        />
      </View>
    </Screen>
  );
}

type ExpiredProps = NativeStackScreenProps<RootStackParamList, 'SessionExpired'>;

export function SessionExpiredScreen({ navigation }: ExpiredProps) {
  const { logout, isLoading } = useAuth();
  const continueToLogin = async () => {
    await logout();
    navigation.reset({ index: 0, routes: [{ name: 'Auth', params: { screen: 'Login' } }] });
  };
  return (
    <Screen scroll={false} contentStyle={styles.content}>
      <View style={styles.icon}>
        <Ionicons name="time-outline" size={42} color={colors.warning} />
      </View>
      <Text style={styles.title}>Session expired</Text>
      <Text style={styles.message}>For your security, please log in again to continue.</Text>
      <View style={styles.actions}>
        <PrimaryButton title="Continue to Login" onPress={() => void continueToLogin()} loading={isLoading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxxl,
  },
  icon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIcon: { backgroundColor: colors.successSoft },
  title: { ...typography.h1, color: colors.text, textAlign: 'center', marginTop: spacing.xxl },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  error: { ...typography.bodySmall, color: colors.error, textAlign: 'center', marginTop: spacing.md },
  actions: { width: '100%', gap: spacing.md, marginTop: spacing.xxxl },
});
