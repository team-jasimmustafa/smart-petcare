import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, spacing, typography } from '../theme';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

type ToastInput = {
  title?: string;
  message: string;
  tone?: ToastTone;
  durationMs?: number;
};

type ToastItem = ToastInput & {
  id: string;
  tone: ToastTone;
  durationMs: number;
};

type ToastContextValue = {
  show: (input: ToastInput | string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastTone, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  info: 'information-circle',
  warning: 'warning',
};

const PALETTE: Record<ToastTone, { bg: string; fg: string; icon: string }> = {
  success: { bg: colors.successSoft, fg: colors.success, icon: colors.success },
  error: { bg: colors.errorSoft, fg: colors.error, icon: colors.error },
  info: { bg: colors.infoSoft, fg: colors.info, icon: colors.info },
  warning: { bg: colors.warningSoft, fg: colors.warning, icon: colors.warning },
};

function normalize(input: ToastInput | string): Omit<ToastItem, 'id'> {
  if (typeof input === 'string') {
    return { message: input, tone: 'info', durationMs: 2800 };
  }
  return {
    title: input.title,
    message: input.message,
    tone: input.tone ?? 'info',
    durationMs: input.durationMs ?? 2800,
  };
}

export function ToastProvider({ children }: PropsWithChildren) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const current = queue[0] ?? null;

  const dismiss = useCallback(() => {
    setQueue((items) => items.slice(1));
  }, []);

  const show = useCallback((input: ToastInput | string) => {
    const next = normalize(input);
    setQueue((items) => [
      ...items,
      { ...next, id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` },
    ]);
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (message, title) => show({ message, title: title ?? 'Success', tone: 'success' }),
      error: (message, title) => show({ message, title: title ?? 'Something went wrong', tone: 'error' }),
      info: (message, title) => show({ message, title, tone: 'info' }),
      warning: (message, title) => show({ message, title: title ?? 'Please check', tone: 'warning' }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {current ? <ToastBanner key={current.id} item={current} onDone={dismiss} /> : null}
    </ToastContext.Provider>
  );
}

function ToastBanner({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-16)).current;
  const palette = PALETTE[item.tone];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -12, duration: 160, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) onDone();
      });
    }, item.durationMs);

    return () => clearTimeout(timer);
  }, [item.durationMs, onDone, opacity, translateY]);

  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingTop: insets.top + 8 }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          { backgroundColor: palette.bg, opacity, transform: [{ translateY }] },
        ]}
      >
        <Ionicons name={ICONS[item.tone]} size={22} color={palette.icon} />
        <View style={styles.copy}>
          {item.title ? <Text style={[styles.title, { color: palette.fg }]}>{item.title}</Text> : null}
          <Text style={[styles.message, { color: colors.text }]}>{item.message}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onDone} hitSlop={10}>
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider.');
  return value;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    paddingHorizontal: spacing.screen,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  copy: { flex: 1, gap: 2 },
  title: { ...typography.bodySmall, fontFamily: 'Poppins_600SemiBold' },
  message: { ...typography.caption, color: colors.textSecondary },
});
