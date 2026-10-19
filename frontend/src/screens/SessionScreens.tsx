import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { PrimaryButton, Screen } from '../components';
import { useAuth } from '../contexts';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';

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
  title: { ...typography.h1, color: colors.text, textAlign: 'center', marginTop: spacing.xxl },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  actions: { width: '100%', gap: spacing.md, marginTop: spacing.xxxl },
});
