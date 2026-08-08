import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, typography } from '../theme';

type Props = {
  title: string;
  onPress: () => void;
  style?: ViewStyle;
};

export function OutlineButton({ title, onPress, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, style]}
    >
      <Text style={styles.label}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.white,
    borderRadius: 14,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  label: {
    ...typography.button,
    color: colors.primary,
  },
});
