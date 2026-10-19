import type { PropsWithChildren, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  type KeyboardEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Breathing room between the focused input and the top of the keyboard / screen bottom. */
const BOTTOM_GAP = 28;

type Props = PropsWithChildren<{
  /** Extra offset above the keyboard (stack headers / composers). */
  offset?: number;
  /** When false, children are not wrapped in a ScrollView. */
  scroll?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  /**
   * `chat` = composer footer; on Android we avoid full-screen keyboard padding
   * so adjustPan does not double-lift the input.
   */
  variant?: 'form' | 'chat';
}>;

/**
 * Keyboard-safe layout for forms and chat composers.
 * Works in Expo Go (no development build) by lifting the layout with the
 * reported keyboard height on Android, and KeyboardAvoidingView on iOS.
 */
export function KeyboardScreen({
  children,
  offset = 0,
  scroll = true,
  contentContainerStyle,
  style,
  footer,
  variant = 'form',
}: Props) {
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const isChat = variant === 'chat' || Boolean(footer);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (event: KeyboardEvent) => {
      setKeyboardHeight(event.endCoordinates.height);
    };
    const onHide = () => setKeyboardHeight(0);

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Forms: pad by keyboard height (pan mode). Chat: skip — pan + padding double-jumps the composer.
  const androidLift =
    Platform.OS === 'android' && keyboardHeight > 0 && !isChat ? keyboardHeight + BOTTOM_GAP : 0;

  const scrollContentStyle = useMemo(() => {
    const flat = StyleSheet.flatten(contentContainerStyle) ?? {};
    const existingBottom = typeof flat.paddingBottom === 'number' ? flat.paddingBottom : BOTTOM_GAP;
    const keyboardExtra = keyboardHeight > 0 && Platform.OS === 'ios' && !isChat ? BOTTOM_GAP : 0;
    return [
      styles.grow,
      contentContainerStyle,
      { paddingBottom: Math.max(existingBottom, BOTTOM_GAP) + keyboardExtra },
    ];
  }, [contentContainerStyle, keyboardHeight, isChat]);

  return (
    <KeyboardAvoidingView
      style={[styles.flex, style, androidLift > 0 ? { paddingBottom: androidLift } : null]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(offset, insets.top ? 8 : 0) : 0}
    >
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentContainerStyle={scrollContentStyle}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentContainerStyle]}>{children}</View>
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
});
