import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton } from '../components';
import { colors, typography } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import { useAuth } from '../contexts';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    key: 'welcome',
    title: 'Welcome to SmartPetCare',
    subtitle: 'Track health, diet, vaccination and more for your pet.',
    image: require('../assets/images/onboarding-welcome.png'),
  },
  {
    key: 'health',
    title: 'Health records in one place',
    subtitle: 'Store vet visits, symptoms, and medical history securely.',
    image: require('../assets/images/onboarding-welcome.png'),
  },
  {
    key: 'reminders',
    title: 'Never miss a dose',
    subtitle: 'Get reminders for vaccines, meds, grooming, and checkups.',
    image: require('../assets/images/onboarding-welcome.png'),
  },
  {
    key: 'care',
    title: 'Care with confidence',
    subtitle: 'Smart insights help you keep your pet happy and healthy.',
    image: require('../assets/images/onboarding-welcome.png'),
  },
] as const;

export function OnboardingScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const listRef = useRef<FlatList<(typeof SLIDES)[number]>>(null);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    setIndex(next);
  };

  const onNext = async () => {
    if (index < SLIDES.length - 1) {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
      setIndex(index + 1);
      return;
    }
    setLoading(true);
    await AsyncStorage.setItem('@smart-petcare/onboarding/v1', 'complete');
    const destination = user?.role === 'owner' ? 'Owner' : user?.role === 'vet' ? 'Vet' : user?.role === 'admin' ? 'Admin' : 'Auth';
    navigation.reset({ index: 0, routes: [{ name: destination }] });
  };

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 20) }]}>
      <StatusBar style="dark" />
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(item) => item.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        renderItem={({ item }) => (
          <View style={styles.slide}>
            <Image source={item.image} style={styles.image} resizeMode="contain" />
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.subtitle}>{item.subtitle}</Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((slide, i) => (
          <View key={slide.key} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      <PrimaryButton
        title={index === SLIDES.length - 1 ? 'Get Started' : 'Next'}
        onPress={() => void onNext()}
        loading={loading}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  slide: {
    width,
    paddingHorizontal: 28,
    paddingTop: 56,
    alignItems: 'center',
  },
  image: {
    width: width * 0.82,
    height: width * 0.72,
    marginBottom: 28,
  },
  title: {
    ...typography.h1,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 8,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 22,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.primaryMuted,
  },
  dotActive: {
    backgroundColor: colors.primary,
    width: 18,
  },
  button: {
    marginHorizontal: 28,
  },
});
