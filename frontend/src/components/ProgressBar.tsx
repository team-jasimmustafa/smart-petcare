import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';

type Props = {
  progress: number;
};

export function ProgressBar({ progress }: Props) {
  const width = `${Math.max(0, Math.min(progress, 1)) * 100}%` as `${number}%`;

  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.progressTrack,
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
});
