import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '../theme';
import { FormField } from './Foundation';

export type DateTimeFieldMode = 'date' | 'time' | 'datetime';

export type DateTimeFieldProps = {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  mode?: DateTimeFieldMode;
  error?: string;
  hint?: string;
  required?: boolean;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  containerStyle?: ViewStyle;
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatLocalTime(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatLocalDateTime(d: Date) {
  return `${formatLocalDate(d)}T${formatLocalTime(d)}`;
}

export function parseDateTimeValue(value: string, mode: DateTimeFieldMode = 'date'): Date {
  const trimmed = value.trim();
  if (!trimmed) return new Date();

  if (mode === 'time' && /^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [h, m] = trimmed.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, mo, day] = trimmed.split('-').map(Number);
    return new Date(y, mo - 1, day, 12, 0, 0, 0);
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
    const [datePart, timePart] = trimmed.split('T');
    const [y, mo, day] = datePart.split('-').map(Number);
    const [h, m] = timePart.slice(0, 5).split(':').map(Number);
    return new Date(y, mo - 1, day, h, m, 0, 0);
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatFromDate(d: Date, mode: DateTimeFieldMode) {
  if (mode === 'date') return formatLocalDate(d);
  if (mode === 'time') return formatLocalTime(d);
  return formatLocalDateTime(d);
}

function defaultPlaceholder(mode: DateTimeFieldMode) {
  if (mode === 'time') return '14:30';
  if (mode === 'datetime') return '2026-08-15T10:00';
  return '2026-08-20';
}

function defaultHint(mode: DateTimeFieldMode) {
  if (mode === 'time') return 'Type HH:MM or use the clock';
  if (mode === 'datetime') return 'Type YYYY-MM-DDTHH:mm or use calendar/clock';
  return 'Type YYYY-MM-DD or use the calendar';
}

export function DateTimeField({
  label,
  value,
  onChange,
  mode = 'date',
  error,
  hint,
  required,
  placeholder,
  minimumDate,
  maximumDate,
  containerStyle,
}: DateTimeFieldProps) {
  const [pickerKind, setPickerKind] = useState<'date' | 'time' | 'datetime' | null>(null);
  const pickerValue = parseDateTimeValue(value, mode);

  const applySelection = (selected: Date, kind: 'date' | 'time' | 'datetime') => {
    if (mode === 'date' || kind === 'datetime') {
      onChange(formatFromDate(selected, mode === 'time' ? 'time' : mode));
      return;
    }

    if (mode === 'time' || kind === 'time') {
      if (mode === 'time') {
        onChange(formatLocalTime(selected));
        return;
      }
      const base = parseDateTimeValue(value, 'datetime');
      base.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
      onChange(formatLocalDateTime(base));
      return;
    }

    const base = parseDateTimeValue(value, 'datetime');
    base.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    onChange(formatLocalDateTime(base));
  };

  const closePicker = () => setPickerKind(null);

  const onPickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      const kind = pickerKind;
      closePicker();
      if (event.type === 'dismissed' || !selected || !kind) return;
      applySelection(selected, kind);
      if (mode === 'datetime' && kind === 'date') {
        setTimeout(() => setPickerKind('time'), 50);
      }
      return;
    }

    if (selected && pickerKind) {
      applySelection(selected, pickerKind);
    }
  };

  const openDate = () => {
    if (mode === 'datetime' && Platform.OS === 'ios') {
      setPickerKind('datetime');
      return;
    }
    setPickerKind(mode === 'time' ? 'time' : 'date');
  };

  const openTime = () => setPickerKind('time');

  const showCalendar = mode === 'date' || mode === 'datetime';
  const showClock = mode === 'time' || mode === 'datetime';

  const nativeMode =
    pickerKind === 'datetime' ? 'datetime' : pickerKind === 'time' || mode === 'time' ? 'time' : 'date';

  return (
    <FormField label={label} error={error} hint={hint ?? defaultHint(mode)} required={required}>
      <View style={[styles.wrap, error && styles.wrapError, containerStyle]}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder ?? defaultPlaceholder(mode)}
          placeholderTextColor={colors.textMuted}
          keyboardType={mode === 'time' ? 'numbers-and-punctuation' : 'default'}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        {showCalendar ? (
          <Pressable
            accessibilityLabel="Open calendar"
            accessibilityRole="button"
            hitSlop={8}
            onPress={openDate}
            style={styles.iconBtn}
          >
            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          </Pressable>
        ) : null}
        {showClock ? (
          <Pressable
            accessibilityLabel="Open clock"
            accessibilityRole="button"
            hitSlop={8}
            onPress={openTime}
            style={styles.iconBtn}
          >
            <Ionicons name="time-outline" size={20} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>

      {pickerKind ? (
        Platform.OS === 'android' ? (
          <DateTimePicker
            value={pickerValue}
            mode={nativeMode === 'datetime' ? 'date' : nativeMode}
            display="default"
            is24Hour
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={onPickerChange}
          />
        ) : (
          <View style={styles.pickerPanel}>
            <View style={styles.iosBar}>
              <Pressable accessibilityRole="button" onPress={closePicker} hitSlop={8}>
                <Text style={styles.done}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={pickerValue}
              mode={nativeMode}
              display="spinner"
              is24Hour
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              onChange={onPickerChange}
            />
          </View>
        )
      ) : null}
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
  input: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: 12,
  },
  iconBtn: {
    marginLeft: 8,
    padding: 4,
  },
  pickerPanel: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  iosBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  done: {
    ...typography.bodySmall,
    fontFamily: 'Poppins_600SemiBold',
    color: colors.primary,
  },
});
