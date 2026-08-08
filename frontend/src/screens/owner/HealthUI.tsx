import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FormField } from '../../components';
import type { Pet } from '../../types';
import { colors, radii, spacing, typography } from '../../theme';
import { capitalize } from './OwnerTabs';

export const healthStyles = StyleSheet.create({
  content: { padding: spacing.screen, paddingBottom: 52, gap: spacing.lg, backgroundColor: '#FBFAFF' },
  title: { ...typography.h1, color: colors.text },
  subtitle: { ...typography.body, color: colors.textSecondary, lineHeight: 23 },
  sectionTitle: { ...typography.h2, fontSize: 18, color: colors.text, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  cardGap: { gap: spacing.md },
  cardTitle: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text },
  meta: { ...typography.bodySmall, color: colors.textSecondary, lineHeight: 20 },
  caption: { ...typography.caption, color: colors.textMuted },
  input: { minHeight: 52, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, backgroundColor: colors.white, paddingHorizontal: spacing.lg, ...typography.body, color: colors.text },
  textArea: { minHeight: 112, paddingTop: spacing.md, textAlignVertical: 'top' },
  inputError: { borderColor: colors.error },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, paddingHorizontal: spacing.lg, borderRadius: radii.round, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, justifyContent: 'center' },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.bodySmall, color: colors.textSecondary },
  chipTextActive: { color: colors.white, fontFamily: 'Poppins_600SemiBold' },
  link: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold', color: colors.primary },
  notice: { padding: spacing.lg, borderRadius: radii.md, backgroundColor: colors.warningSoft, flexDirection: 'row', gap: spacing.md },
  danger: { padding: spacing.lg, borderRadius: radii.md, backgroundColor: colors.errorSoft, flexDirection: 'row', gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  error: { ...typography.bodySmall, color: colors.error },
  success: { ...typography.bodySmall, color: colors.success, padding: spacing.md, backgroundColor: colors.successSoft, borderRadius: radii.md },
});

export function PetSelector({ pets, value, onChange }: { pets: Pet[]; value?: string; onChange: (id: string) => void }) {
  return (
    <FormField label="Pet" required>
      <View style={healthStyles.chips}>
        {pets.map((pet) => (
          <Pressable
            key={pet.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === pet.id }}
            onPress={() => onChange(pet.id)}
            style={[healthStyles.chip, value === pet.id && healthStyles.chipActive]}
          >
            <Text style={[healthStyles.chipText, value === pet.id && healthStyles.chipTextActive]}>{pet.name}</Text>
          </Pressable>
        ))}
      </View>
    </FormField>
  );
}

export function Choice<T extends string>({ label, values, value, onChange }: { label: string; values: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <FormField label={label}>
      <View style={healthStyles.chips}>
        {values.map((item) => (
          <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: item === value }} onPress={() => onChange(item)} style={[healthStyles.chip, item === value && healthStyles.chipActive]}>
            <Text style={[healthStyles.chipText, item === value && healthStyles.chipTextActive]}>{capitalize(item)}</Text>
          </Pressable>
        ))}
      </View>
    </FormField>
  );
}

export function LabeledInput({ label, error, ...props }: React.ComponentProps<typeof TextInput> & { label: string; error?: string }) {
  return <FormField label={label} error={error}><TextInput placeholderTextColor={colors.textMuted} style={[healthStyles.input, props.multiline && healthStyles.textArea, error && healthStyles.inputError]} {...props} /></FormField>;
}

export function Disclaimer({ emergency }: { emergency?: boolean }) {
  return (
    <View accessibilityRole="alert" style={emergency ? healthStyles.danger : healthStyles.notice}>
      <Ionicons name={emergency ? 'warning' : 'information-circle-outline'} size={22} color={emergency ? colors.error : colors.warning} />
      <Text style={[healthStyles.meta, { flex: 1 }]}>
        {emergency ? 'If your pet is struggling to breathe, collapsed, seizing, or bleeding heavily, contact an emergency veterinarian now.' : 'Educational guidance only. It does not diagnose, treat, or replace advice from a licensed veterinarian.'}
      </Text>
    </View>
  );
}

export function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value) && !Number.isNaN(new Date(value).getTime());
}
