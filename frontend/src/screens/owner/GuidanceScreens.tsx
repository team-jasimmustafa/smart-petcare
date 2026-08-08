import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, Screen, StateView } from '../../components';
import { useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { GuidanceCategory } from '../../types';
import { colors } from '../../theme';
import { capitalize } from './OwnerTabs';
import { Disclaimer, healthStyles, LabeledInput } from './HealthUI';

type ListProps = NativeStackScreenProps<OwnerStackParamList, 'Guidance'>;
type ArticleProps = NativeStackScreenProps<OwnerStackParamList, 'GuidanceArticle'>;
const categories: Array<{ value: 'all' | GuidanceCategory; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { value: 'all', label: 'All guides', icon: 'library-outline' },
  { value: 'first-aid', label: 'First aid', icon: 'medkit-outline' },
  { value: 'pet-care', label: 'General care', icon: 'paw-outline' },
  { value: 'vaccination', label: 'Vaccinations', icon: 'shield-checkmark-outline' },
  { value: 'nutrition', label: 'Nutrition', icon: 'restaurant-outline' },
  { value: 'behavior', label: 'Behavior', icon: 'happy-outline' },
];

export function GuidanceScreen({ navigation }: ListProps) {
  const { data, isLoading, error, reload } = useData();
  const [category, setCategory] = useState<'all' | GuidanceCategory>('all');
  const [query, setQuery] = useState('');
  const articles = useMemo(() => (data?.guidance ?? []).filter((item) => (category === 'all' || item.category === category) && `${item.title} ${item.summary} ${item.body}`.toLowerCase().includes(query.trim().toLowerCase())), [category, data?.guidance, query]);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading offline guides" /></Screen>;
  if (error && !data) return <Screen scroll={false} safeTop={false}><StateView title="Could not load guidance" message={error} actionLabel="Try Again" onAction={() => void reload()} /></Screen>;
  return <Screen safeTop={false} contentStyle={healthStyles.content}><View><Text style={healthStyles.title}>Offline Guidance</Text><Text style={healthStyles.subtitle}>Bundled pet-care information, available without internet.</Text></View><Pressable accessibilityRole="button" onPress={() => navigation.navigate('GuidanceArticle', { articleId: 'guide-emergency' })} style={healthStyles.danger}><Ionicons name="warning" size={24} color={colors.error} /><View style={{ flex: 1 }}><Text style={healthStyles.cardTitle}>Emergency warning signs</Text><Text style={healthStyles.meta}>Know when to seek urgent veterinary care.</Text></View></Pressable><LabeledInput label="Search guides" placeholder="Search first aid, care, vaccines…" value={query} onChangeText={setQuery} /><View style={healthStyles.chips}>{categories.map((item) => <Pressable key={item.value} onPress={() => setCategory(item.value)} style={[healthStyles.chip, category === item.value && healthStyles.chipActive]}><Text style={[healthStyles.chipText, category === item.value && healthStyles.chipTextActive]}>{item.label}</Text></Pressable>)}</View>{articles.length ? articles.map((article) => <Card key={article.id} onPress={() => navigation.navigate('GuidanceArticle', { articleId: article.id })} style={healthStyles.cardGap}><View style={healthStyles.between}><View style={healthStyles.row}><Ionicons name={categories.find((item) => item.value === article.category)?.icon ?? 'book-outline'} size={22} color={article.emergency ? colors.error : colors.primary} /><Text style={[healthStyles.cardTitle, { flex: 1 }]}>{article.title}</Text></View>{article.emergency ? <Badge label="Urgent" tone="error" /> : null}</View><Text style={healthStyles.meta}>{article.summary}</Text></Card>) : <StateView title="No guides found" message="Try another search or category." icon="search-outline" />}<Disclaimer /></Screen>;
}

export function GuidanceArticleScreen({ route, navigation }: ArticleProps) {
  const { data, isLoading } = useData();
  const article = data?.guidance.find((item) => item.id === route.params.articleId);
  if (isLoading && !data) return <Screen scroll={false} safeTop={false}><StateView loading title="Loading guide" /></Screen>;
  if (!article) return <Screen scroll={false} safeTop={false}><StateView title="Guide not found" actionLabel="Browse Guides" onAction={() => navigation.replace('Guidance')} /></Screen>;
  return <Screen safeTop={false} contentStyle={healthStyles.content}>{article.emergency ? <View style={healthStyles.danger}><Ionicons name="warning" size={24} color={colors.error} /><Text style={[healthStyles.cardTitle, { flex: 1 }]}>Emergency guidance</Text></View> : null}<View><Text style={healthStyles.title}>{article.title}</Text><Text style={healthStyles.subtitle}>{article.summary}</Text></View><Badge label={categoryName(article.category)} tone={article.emergency ? 'error' : 'primary'} /><Card style={healthStyles.cardGap}>{article.body.split('\n').map((paragraph, index) => paragraph.trim() ? <Text key={index} style={healthStyles.meta}>{paragraph}</Text> : null)}</Card><Disclaimer emergency={article.emergency} /></Screen>;
}

function categoryName(category: GuidanceCategory) {
  if (category === 'first-aid') return 'First Aid';
  if (category === 'pet-care') return 'General Pet Care';
  return capitalize(category);
}
