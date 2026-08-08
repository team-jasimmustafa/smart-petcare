import { ReactNode, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '../theme';
import { FormField } from './Foundation';

export type InputFieldProps = TextInputProps & {
  leftIcon?: keyof typeof Ionicons.glyphMap;
  rightSlot?: ReactNode;
  isPassword?: boolean;
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  containerStyle?: ViewStyle;
};

export function InputField({
  leftIcon,
  rightSlot,
  isPassword,
  secureTextEntry,
  label,
  error,
  hint,
  required,
  containerStyle,
  style,
  ...rest
}: InputFieldProps) {
  const [hidden, setHidden] = useState(true);
  const secure = isPassword ? hidden : secureTextEntry;

  return (
    <FormField label={label} error={error} hint={hint} required={required}>
      <View style={[styles.wrap, error && styles.wrapError, containerStyle]}>
        {leftIcon ? (
          <Ionicons name={leftIcon} size={20} color={colors.textMuted} style={styles.left} />
        ) : null}
        <TextInput
          aria-invalid={Boolean(error)}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secure}
          style={[styles.input, style]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            accessibilityRole="button"
            onPress={() => setHidden((v) => !v)}
            hitSlop={10}
            style={styles.right}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        ) : (
          rightSlot
        )}
      </View>
    </FormField>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.white,
    minHeight: 54,
    paddingHorizontal: 14,
  },
  wrapError: {
    borderColor: colors.error,
  },
  left: {
    marginRight: 10,
  },
  right: {
    marginLeft: 8,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: 12,
  },
});
