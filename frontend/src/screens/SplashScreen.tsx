import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PawLogo, ProgressBar } from '../components';
import { colors, typography } from '../theme';
type Props = { onFinished: () => void };

const { width } = Dimensions.get('window');

const PAW_POSITIONS = [
  { top: '6%', left: '8%', size: 28, rotate: '-18deg' },
  { top: '10%', right: '12%', size: 22, rotate: '22deg' },
  { top: '22%', left: '18%', size: 18, rotate: '10deg' },
  { top: '4%', right: '28%', size: 16, rotate: '-8deg' },
  { top: '18%', right: '6%', size: 24, rotate: '30deg' },
] as const;

export function SplashScreen({ onFinished }: Props) {
  const [progress, setProgress] = useState(0.08);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    const started = Date.now();
    const duration = 2400;
    const tick = setInterval(() => {
      const ratio = Math.min((Date.now() - started) / duration, 1);
      setProgress(0.08 + ratio * 0.92);
      if (ratio >= 1) {
        clearInterval(tick);
        onFinished();
      }
    }, 40);

    return () => clearInterval(tick);
  }, [fade, onFinished]);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {PAW_POSITIONS.map((paw, index) => (
        <Text
          key={index}
          style={[
            styles.bgPaw,
            {
              top: paw.top as `${number}%`,
              left: 'left' in paw ? (paw.left as `${number}%`) : undefined,
              right: 'right' in paw ? (paw.right as `${number}%`) : undefined,
              fontSize: paw.size,
              transform: [{ rotate: paw.rotate }],
            },
          ]}
        >
          🐾
        </Text>
      ))}

      <Animated.View style={[styles.content, { opacity: fade }]}>
        <PawLogo size={64} />
        <Text style={styles.brand}>SmartPetCare</Text>
        <Text style={styles.tagline}>Care. Track. Heal.</Text>

        <Image
          source={require('../assets/images/splash-pets.png')}
          style={styles.hero}
          resizeMode="contain"
        />

        <View style={styles.loaderBlock}>
          <ProgressBar progress={progress} />
          <Text style={styles.loading}>Loading...</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 28,
    paddingTop: 72,
    paddingBottom: 40,
  },
  bgPaw: {
    position: 'absolute',
    opacity: 0.12,
  },
  content: {
    flex: 1,
    alignItems: 'center',
  },
  brand: {
    ...typography.brand,
    color: colors.primaryDark,
    marginTop: 14,
  },
  tagline: {
    ...typography.body,
    color: colors.primary,
    marginTop: 4,
  },
  hero: {
    width: width * 0.86,
    height: width * 0.62,
    marginTop: 28,
  },
  loaderBlock: {
    width: '100%',
    marginTop: 'auto',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 8,
  },
  loading: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
