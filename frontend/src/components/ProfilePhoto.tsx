import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../contexts';
import { colors, typography } from '../theme';

type Size = 'sm' | 'md' | 'lg' | 'xl';

const SIZES: Record<Size, number> = { sm: 42, md: 52, lg: 76, xl: 108 };

type ProfilePhotoProps = {
  name?: string;
  uri?: string | number | null;
  size?: Size;
  editable?: boolean;
  /** Hide the "Change photo" caption — useful inside horizontal profile cards. */
  compact?: boolean;
  onUploaded?: (uri: string) => void;
  style?: StyleProp<ViewStyle>;
};

/** Shows a user avatar; when `editable`, opens the gallery and uploads to `/api/auth/me/avatar`. */
export function ProfilePhoto({
  name,
  uri,
  size = 'lg',
  editable = false,
  compact = false,
  onUploaded,
  style,
}: ProfilePhotoProps) {
  const { uploadAvatar } = useAuth();
  const [busy, setBusy] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const dimension = SIZES[size];
  const display = localUri ?? uri;
  const source = display
    ? ((typeof display === 'string' ? { uri: display } : display) as ImageSourcePropType)
    : null;

  const pick = async () => {
    if (!editable || busy) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo access to set your profile picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]?.uri) return;

    const nextUri = result.assets[0].uri;
    setLocalUri(nextUri);
    setBusy(true);
    try {
      const user = await uploadAvatar(nextUri);
      const remote = typeof user.avatar === 'string' ? user.avatar : nextUri;
      setLocalUri(remote);
      onUploaded?.(remote);
    } catch (error) {
      setLocalUri(null);
      Alert.alert(
        'Upload failed',
        error instanceof Error ? error.message : 'Could not update your profile photo.',
      );
    } finally {
      setBusy(false);
    }
  };

  const body = source ? (
    <Image
      source={source}
      style={{ width: dimension, height: dimension, borderRadius: dimension / 2 }}
      accessibilityLabel={`${name ?? 'User'} profile photo`}
    />
  ) : (
    <View
      style={[
        styles.fallback,
        { width: dimension, height: dimension, borderRadius: dimension / 2 },
      ]}
    >
      <Text style={[styles.initial, size === 'xl' && styles.initialXl, size === 'lg' && styles.initialLg]}>
        {name?.charAt(0)?.toUpperCase() ?? 'P'}
      </Text>
    </View>
  );

  if (!editable) {
    return <View style={style}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change profile photo"
      onPress={() => void pick()}
      style={[styles.editableWrap, style]}
    >
      <View>
        {body}
        <View style={[styles.cameraBadge, compact && styles.cameraBadgeCompact]}>
          {busy ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Ionicons name="camera" size={14} color={colors.white} />
          )}
        </View>
      </View>
      {!compact ? <Text style={styles.hint}>{busy ? 'Uploading…' : 'Change photo'}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  editableWrap: { alignItems: 'center' },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  initial: { ...typography.button, color: colors.primary },
  initialLg: { ...typography.h1, color: colors.primary },
  initialXl: { ...typography.h1, fontSize: 40, color: colors.primary },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  cameraBadgeCompact: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  hint: {
    ...typography.caption,
    color: colors.primary,
    fontFamily: 'Poppins_500Medium',
    marginTop: 8,
  },
});
