import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, Screen, StateView } from '../../components';
import { useData } from '../../contexts';
import {
  bundledGuidanceArticles,
  mergeGuidance,
  OFFLINE_GUIDANCE_DISCLAIMER,
} from '../../data/offlineGuides';
import type { OwnerStackParamList } from '../../navigation/types';
import type { GuidanceArticle, GuidanceCategory } from '../../types';
import { colors } from '../../theme';
import { capitalize } from './OwnerTabs';
import { Disclaimer, healthStyles, LabeledInput } from './HealthUI';

type ListProps = NativeStackScreenProps<OwnerStackParamList, 'Guidance'>;
type ArticleProps = NativeStackScreenProps<OwnerStackParamList, 'GuidanceArticle'>;

const categories: Array<{ value: 'all' | GuidanceCategory; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'all', label: 'All guides', icon: 'library-outline' },
  { value: 'first-aid', label: 'First aid', icon: 'medkit-outline' },
  { value: 'emergency', label: 'Emergency', icon: 'warning-outline' },
  { value: 'pet-care', label: 'Daily care', icon: 'paw-outline' },
  { value: 'vaccination', label: 'Vaccines', icon: 'shield-checkmark-outline' },
  { value: 'nutrition', label: 'Nutrition', icon: 'restaurant-outline' },
  { value: 'wellness', label: 'Wellness', icon: 'heart-outline' },
];

function categoryIcon(category: GuidanceCategory) {
  return categories.find((item) => item.value === category)?.icon ?? 'book-outline';
}

function findGuide(articles: GuidanceArticle[], id: string) {
  return articles.find((item) => item.id === id);
}

export function GuidanceScreen({ navigation }: ListProps) {
  const { data } = useData();
  const [category, setCategory] = useState<'all' | GuidanceCategory>('all');
  const [query, setQuery] = useState('');
  const library = useMemo(() => mergeGuidance(data?.guidance), [data?.guidance]);
  const articles = useMemo(() => {
    const search = query.trim().toLowerCase();
    return library.filter((item) => {
      const matchesCategory =
        category === 'all' ||
        item.category === category ||
        (category === 'emergency' && item.emergency);
      const haystack = `${item.title} ${item.summary} ${item.body} ${(item.steps ?? []).join(' ')}`.toLowerCase();
      return matchesCategory && (!search || haystack.includes(search));
    });
  }, [category, library, query]);
  const emergencyId = library.find((item) => item.id === 'fa_not_breathing')?.id
    ?? library.find((item) => item.severity === 'critical')?.id
    ?? library.find((item) => item.emergency)?.id;

  return (
    <Screen safeTop={false} contentStyle={healthStyles.content}>
      <View>
        <Text style={healthStyles.title}>Offline care guides</Text>
        <Text style={healthStyles.subtitle}>
          First-aid and daily pet-care content stored on your phone. It still works without internet.
        </Text>
      </View>
      {emergencyId ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('GuidanceArticle', { articleId: emergencyId })}
          style={healthStyles.danger}
        >
          <Ionicons name="warning" size={24} color={colors.error} />
          <View style={{ flex: 1 }}>
            <Text style={healthStyles.cardTitle}>Emergency first aid</Text>
            <Text style={healthStyles.meta}>Bleeding, choking, heatstroke, poisoning, seizures, and more.</Text>
          </View>
        </Pressable>
      ) : null}
      <LabeledInput label="Search guides" placeholder="Search first aid, vaccines, grooming…" value={query} onChangeText={setQuery} />
      <View style={healthStyles.chips}>
        {categories.map((item) => (
          <Pressable
            key={item.value}
            onPress={() => setCategory(item.value)}
            style={[healthStyles.chip, category === item.value && healthStyles.chipActive]}
          >
            <Text style={[healthStyles.chipText, category === item.value && healthStyles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {articles.length ? articles.map((article) => (
        <Card key={article.id} onPress={() => navigation.navigate('GuidanceArticle', { articleId: article.id })} style={healthStyles.cardGap}>
          <View style={healthStyles.between}>
            <View style={[healthStyles.row, { flex: 1 }]}>
              <Ionicons
                name={categoryIcon(article.category)}
                size={22}
                color={article.emergency ? colors.error : colors.primary}
              />
              <Text style={[healthStyles.cardTitle, { flex: 1 }]}>{article.title}</Text>
            </View>
            {article.emergency ? <Badge label={article.severity === 'critical' ? 'Critical' : 'Urgent'} tone="error" /> : null}
          </View>
          <Text style={healthStyles.meta}>{article.summary}</Text>
        </Card>
      )) : (
        <StateView title="No guides found" message="Try another search or category." icon="search-outline" />
      )}
      <Text style={healthStyles.caption}>{OFFLINE_GUIDANCE_DISCLAIMER}</Text>
      <Disclaimer />
    </Screen>
  );
}

export function GuidanceArticleScreen({ route, navigation }: ArticleProps) {
  const { data } = useData();
  const article =
    findGuide(mergeGuidance(data?.guidance), route.params.articleId)
    ?? findGuide(bundledGuidanceArticles, route.params.articleId);

  if (!article) {
    return (
      <Screen scroll={false} safeTop={false}>
        <StateView title="Guide not found" actionLabel="Browse Guides" onAction={() => navigation.replace('Guidance')} />
      </Screen>
    );
  }

  return (
    <Screen safeTop={false} contentStyle={healthStyles.content}>
      {article.emergency ? (
        <View style={healthStyles.danger}>
          <Ionicons name="warning" size={24} color={colors.error} />
          <Text style={[healthStyles.cardTitle, { flex: 1 }]}>Emergency first aid</Text>
        </View>
      ) : null}
      <View>
        <Text style={healthStyles.title}>{article.title}</Text>
        <Text style={healthStyles.subtitle}>{article.summary}</Text>
      </View>
      <Badge
        label={article.severity === 'critical' ? 'Critical' : categoryName(article.category)}
        tone={article.emergency ? 'error' : 'primary'}
      />
      {article.hazards?.length ? (
        <Card style={healthStyles.cardGap}>
          <Text style={healthStyles.cardTitle}>Common hazards</Text>
          {article.hazards.map((item) => <Text key={item} style={healthStyles.meta}>• {item}</Text>)}
        </Card>
      ) : null}
      {article.signs?.length ? (
        <Card style={healthStyles.cardGap}>
          <Text style={healthStyles.cardTitle}>Signs</Text>
          {article.signs.map((item) => <Text key={item} style={healthStyles.meta}>• {item}</Text>)}
        </Card>
      ) : null}
      {article.steps?.length ? (
        <Card style={healthStyles.cardGap}>
          <Text style={healthStyles.cardTitle}>What to do</Text>
          {article.steps.map((item, index) => (
            <Text key={item} style={healthStyles.meta}>{index + 1}. {item}</Text>
          ))}
        </Card>
      ) : (
        <Card style={healthStyles.cardGap}>
          {article.body.split('\n').map((paragraph, index) => (
            paragraph.trim() ? <Text key={index} style={healthStyles.meta}>{paragraph}</Text> : null
          ))}
        </Card>
      )}
      {article.whenToSeekVet ? (
        <View style={healthStyles.danger}>
          <Ionicons name="medkit-outline" size={22} color={colors.error} />
          <Text style={[healthStyles.meta, { flex: 1 }]}>{article.whenToSeekVet}</Text>
        </View>
      ) : null}
      <Disclaimer emergency={article.emergency} />
    </Screen>
  );
}

function categoryName(category: GuidanceCategory) {
  if (category === 'first-aid') return 'First Aid';
  if (category === 'pet-care') return 'Daily Care';
  return capitalize(category);
}
