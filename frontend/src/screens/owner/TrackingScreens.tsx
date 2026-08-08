import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, ListRow, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import { colors, radii, spacing, typography } from '../../theme';

type Props<T extends keyof OwnerStackParamList> = NativeStackScreenProps<OwnerStackParamList, T>;

export function TrackingScreen({ route, navigation }: Props<'Tracking'>) {
  const { user } = useAuth(); const { data } = useData(); const pets = data?.pets.filter((p) => p.ownerId === user?.id) ?? [];
  const [petId, setPetId] = useState(pets.some((p) => p.id === route.params.petId) ? route.params.petId : pets[0]?.id || ''); const [mode, setMode] = useState<'ready' | 'offline' | 'stale'>('ready'); const [permission, setPermission] = useState(false);
  const pet = pets.find((p) => p.id === petId); const latest = data?.tracking.filter((t) => t.petId === petId).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
  if (!pets.length) return <Screen scroll={false}><StateView title="No pets to track" message="Add a pet before opening demo tracking." /></Screen>;
  return <Screen contentStyle={s.page}>
    <View style={s.notice}><Ionicons name="information-circle" size={20} color={colors.info} /><Text style={s.noticeText}>Demo positions only — not live GPS or wearable data.</Text></View>
    <View style={s.petRow}>{pets.map((p) => <Pressable key={p.id} onPress={() => setPetId(p.id)} style={[s.petChip, p.id === petId && s.petOn]}><Text style={[s.petText, p.id === petId && s.petTextOn]}>{p.name}</Text></Pressable>)}</View>
    <View style={s.map}><View style={s.roadA} /><View style={s.roadB} /><View style={s.zone}><Ionicons name="home" size={18} color={colors.success} /></View><View style={s.pin}><Ionicons name="paw" size={22} color={colors.white} /></View><Text style={s.mapLabel}>Illustrative neighbourhood map</Text></View>
    <Card><View style={s.between}><View><Text style={s.title}>{pet?.name} is near home</Text><Text style={s.note}>{mode === 'ready' ? 'Demo update available' : mode === 'offline' ? 'Offline — showing saved demo point' : 'Stale demo point · last known only'}</Text></View><Badge label={mode.toUpperCase()} tone={mode === 'ready' ? 'success' : 'warning'} /></View></Card>
    {!permission ? <Card><Text style={s.heading}>Location demo permission</Text><Text style={s.body}>This only unlocks simulated screens. Device location is not requested.</Text><Pressable onPress={() => setPermission(true)} style={s.action}><Text style={s.actionText}>Allow demo access</Text></Pressable></Card> : null}
    <SegmentedControl value={mode} onChange={setMode} options={[{ label: 'Available', value: 'ready' }, { label: 'Offline', value: 'offline' }, { label: 'Stale', value: 'stale' }]} />
    <Card><ListRow icon="navigate-outline" title="Live Location" subtitle="Simulated near-home position" onPress={() => navigation.navigate('LiveLocation', { petId })} /><ListRow icon="time-outline" title="Location History" subtitle="Derived demo timeline" onPress={() => navigation.navigate('LocationHistory', { petId })} /><ListRow icon="shield-checkmark-outline" title="Safe Zones" subtitle="Home and park demo zones" onPress={() => navigation.navigate('SafeZones', { petId })} /><ListRow icon="map-outline" title="Activity Map" subtitle={latest ? `Latest ${latest.kind}: ${latest.value} ${latest.unit}` : 'No activity records'} onPress={() => navigation.navigate('ActivityMap', { petId })} /></Card>
  </Screen>;
}

export function LiveLocationScreen({ route }: Props<'LiveLocation'>) {
  const { user } = useAuth(); const { data } = useData(); const pet = data?.pets.find((p) => p.id === route.params.petId && p.ownerId === user?.id); const [state, setState] = useState<'available' | 'unavailable'>('available');
  if (!pet) return <Screen scroll={false}><StateView title="Pet not found" /></Screen>;
  return <Screen contentStyle={s.page}><DemoMap /><Card><View style={s.between}><Text style={s.title}>{pet?.name} · near home</Text><Badge label={state === 'available' ? 'DEMO' : 'UNAVAILABLE'} tone={state === 'available' ? 'info' : 'warning'} /></View><Text style={s.body}>{state === 'available' ? 'Illustrative point updated just now.' : 'Demo location is unavailable. No live device location is being read.'}</Text></Card><Pressable style={s.action} onPress={() => setState(state === 'available' ? 'unavailable' : 'available')}><Text style={s.actionText}>Simulate {state === 'available' ? 'unavailable' : 'available'} state</Text></Pressable></Screen>;
}

export function LocationHistoryScreen({ route }: Props<'LocationHistory'>) {
  const { user } = useAuth(); const { data } = useData(); const pet = data?.pets.find((p) => p.id === route.params.petId && p.ownerId === user?.id); const records = pet ? data?.tracking.filter((t) => t.petId === pet.id).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)) ?? [] : [];
  if (!pet) return <Screen scroll={false}><StateView title="Pet not found" /></Screen>;
  return <Screen contentStyle={s.page}><Text style={s.disclaimer}>Illustrative location labels derived from {pet?.name}’s local tracking records.</Text>{records.length ? records.map((r, i) => <Card key={r.id}><ListRow icon={i % 2 ? 'leaf-outline' : 'home-outline'} title={i % 2 ? 'Neighbourhood park (demo)' : 'Home safe zone (demo)'} subtitle={`${new Date(r.recordedAt).toLocaleString()} · ${r.kind}: ${r.value} ${r.unit}`} /></Card>) : <StateView title="No location history" message="Demo history appears when tracking records exist." icon="time-outline" />}</Screen>;
}

export function SafeZonesScreen({ route }: Props<'SafeZones'>) {
  const { user } = useAuth(); const { data } = useData(); const pet = data?.pets.find((p) => p.id === route.params.petId && p.ownerId === user?.id); const [home, setHome] = useState(true); const [park, setPark] = useState(false);
  if (!pet) return <Screen scroll={false}><StateView title="Pet not found" /></Screen>;
  return <Screen contentStyle={s.page}><Text style={s.disclaimer}>Safe zones are local demo settings and do not monitor {pet?.name}.</Text><Zone title="Home" radius="150 m demo radius" enabled={home} onPress={() => setHome(!home)} /><Zone title="Neighbourhood park" radius="300 m demo radius" enabled={park} onPress={() => setPark(!park)} /><Card><Text style={s.heading}>No real geofence alerts</Text><Text style={s.body}>These switches demonstrate interface states only; background location and push alerts are not active.</Text></Card></Screen>;
}

export function ActivityMapScreen({ route }: Props<'ActivityMap'>) {
  const { user } = useAuth(); const { data } = useData(); const [kind, setKind] = useState<'activity' | 'all'>('activity');
  const pet = data?.pets.find((p) => p.id === route.params.petId && p.ownerId === user?.id);
  const entries = useMemo(() => (pet ? data?.tracking.filter((t) => t.petId === pet.id && (kind === 'all' || t.kind === 'activity')) ?? [] : []).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)), [data?.tracking, kind, pet]);
  if (!pet) return <Screen scroll={false}><StateView title="Pet not found" /></Screen>;
  const max = Math.max(...entries.map((e) => e.value), 1);
  return <Screen contentStyle={s.page}><Text style={s.disclaimer}>Activity visualization from local demo records — not a route or wearable feed.</Text><SegmentedControl value={kind} onChange={setKind} options={[{ label: 'Activity', value: 'activity' }, { label: 'All records', value: 'all' }]} /><Card><View style={s.chart}>{entries.map((e) => <View key={e.id} style={s.barGroup}><View style={[s.bar, { height: Math.max(12, (e.value / max) * 130) }]} /><Text style={s.barLabel}>{new Date(e.recordedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</Text></View>)}</View></Card>{entries.map((e) => <Card key={`row-${e.id}`}><ListRow title={`${e.kind}: ${e.value} ${e.unit}`} subtitle={new Date(e.recordedAt).toLocaleString()} icon="pulse-outline" /></Card>)}</Screen>;
}

function DemoMap() { return <View style={s.map}><View style={s.roadA} /><View style={s.roadB} /><View style={s.zone}><Ionicons name="home" size={18} color={colors.success} /></View><View style={s.pin}><Ionicons name="paw" size={22} color={colors.white} /></View><Text style={s.mapLabel}>Demo map · no GPS</Text></View>; }
function Zone({ title, radius, enabled, onPress }: { title: string; radius: string; enabled: boolean; onPress: () => void }) { return <Card onPress={onPress}><View style={s.between}><View><Text style={s.heading}>{title}</Text><Text style={s.note}>{radius}</Text></View><Badge label={enabled ? 'ENABLED' : 'OFF'} tone={enabled ? 'success' : 'neutral'} /></View></Card>; }
const s = StyleSheet.create({
  page: { padding: spacing.screen, gap: spacing.lg, paddingBottom: spacing.xxxl }, notice: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.infoSoft }, noticeText: { ...typography.caption, color: colors.info, flex: 1 }, disclaimer: { ...typography.bodySmall, color: colors.textSecondary },
  petRow: { flexDirection: 'row', gap: spacing.sm }, petChip: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radii.round, backgroundColor: colors.surfaceMuted }, petOn: { backgroundColor: colors.primary }, petText: { ...typography.bodySmall, color: colors.textSecondary }, petTextOn: { color: colors.white },
  map: { height: 250, borderRadius: radii.xl, backgroundColor: '#E8E3D5', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, roadA: { position: 'absolute', width: '130%', height: 42, backgroundColor: '#F7F5EF', transform: [{ rotate: '-18deg' }] }, roadB: { position: 'absolute', width: 40, height: '130%', backgroundColor: '#F7F5EF', transform: [{ rotate: '28deg' }] }, zone: { position: 'absolute', left: 38, top: 42, width: 80, height: 80, borderRadius: 40, backgroundColor: '#67C99B44', borderWidth: 2, borderColor: colors.success, alignItems: 'center', justifyContent: 'center' }, pin: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white }, mapLabel: { position: 'absolute', bottom: 12, ...typography.caption, color: colors.textSecondary, backgroundColor: '#FFFFFFDD', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.round },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }, title: { ...typography.h2, color: colors.text }, heading: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text }, body: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.sm }, note: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
  action: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderWidth: 1, borderColor: colors.primary, borderRadius: radii.md, marginTop: spacing.md }, actionText: { ...typography.button, color: colors.primary },
  chart: { minHeight: 180, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: spacing.md }, barGroup: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' }, bar: { width: '70%', maxWidth: 48, borderRadius: radii.sm, backgroundColor: colors.primary }, barLabel: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm },
});
