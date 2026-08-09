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
import { ProgressBar } from '../components';
import { colors, typography } from '../theme';

type Props = { onFinished: () => void };

const { width, height } = Dimensions.get('window');
const logoMark = require('../assets/logos/app-logo-mark.png');
const splashPets = require('../assets/images/splash-pets.png');

const PAW_POSITIONS = [
  { top: '8%', left: '6%', size: 26, rotate: '-18deg' },
  { top: '12%', right: '10%', size: 20, rotate: '22deg' },
  { top: '78%', left: '10%', size: 18, rotate: '10deg' },
  { top: '82%', right: '12%', size: 22, rotate: '-12deg' },
  { top: '48%', right: '4%', size: 16, rotate: '28deg' },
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

      <Animated.View style={[styles.stage, { opacity: fade }]}>
        <View style={styles.centerBlock}>
          <Image source={logoMark} style={styles.logo} resizeMode="contain" accessibilityLabel="SmartPetCare logo" />
          <Text style={styles.brand}>SmartPetCare</Text>
          <Text style={styles.tagline}>Care. Track. Heal.</Text>
          <Image source={splashPets} style={styles.hero} resizeMode="contain" accessibilityLabel="Happy pets" />
        </View>
      </Animated.View>

      <View style={styles.loaderBlock}>
        <ProgressBar progress={progress} />
        <Text style={styles.loading}>Loading...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 28,
  },
  bgPaw: {
    position: 'absolute',
    opacity: 0.1,
    color: colors.primary,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 88,
  },
  centerBlock: {
    alignItems: 'center',
    width: '100%',
  },
  logo: {
    width: 148,
    height: 108,
  },
  brand: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 34,
    letterSpacing: 0.3,
    color: colors.primaryDark,
    marginTop: 14,
  },
  tagline: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
    color: colors.primary,
    marginTop: 6,
  },
  hero: {
    width: Math.min(width * 0.92, 380),
    height: Math.min(height * 0.32, width * 0.66),
    marginTop: 24,
  },
  loaderBlock: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: 96,
    alignItems: 'center',
    gap: 10,
  },
  loading: {
    ...typography.caption,
    fontFamily: 'Poppins_500Medium',
    color: colors.textMuted,
  },
});
