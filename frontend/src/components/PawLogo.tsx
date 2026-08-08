import { StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../theme';

type Props = {
  size?: number;
  style?: ViewStyle;
};

export function PawLogo({ size = 56, style }: Props) {
  const pad = size * 0.22;
  const toe = size * 0.22;
  const heart = size * 0.28;

  return (
    <View style={[{ width: size, height: size }, style]}>
      <View style={[styles.pad, { width: size, height: size, borderRadius: size * 0.36, paddingTop: pad }]}>
        <View style={styles.toesRow}>
          <View style={[styles.toe, { width: toe, height: toe * 1.15, borderRadius: toe }]} />
          <View
            style={[
              styles.toe,
              { width: toe * 1.05, height: toe * 1.25, borderRadius: toe, marginHorizontal: size * 0.04 },
            ]}
          />
          <View style={[styles.toe, { width: toe, height: toe * 1.15, borderRadius: toe }]} />
        </View>
        <View
          style={[
            styles.heart,
            {
              width: heart,
              height: heart * 0.9,
              borderRadius: heart * 0.35,
              marginTop: size * 0.06,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: {
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  toesRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  toe: {
    backgroundColor: colors.white,
  },
  heart: {
    backgroundColor: colors.white,
    transform: [{ rotate: '-45deg' }],
  },
});
