import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Badge, Card, ListRow, PrimaryButton, Screen, SegmentedControl, StateView } from '../../components';
import { useAuth, useData } from '../../contexts';
import type { OwnerStackParamList } from '../../navigation/types';
import type { Payment, PaymentStatus } from '../../types';
import { makeId } from '../../services';
import { colors, radii, spacing, typography } from '../../theme';

type Props<T extends keyof OwnerStackParamList> = NativeStackScreenProps<OwnerStackParamList, T>;
const pkr = (amount: number) => `PKR ${(amount / 100).toLocaleString()}`;
const tone = (status: PaymentStatus) => status === 'paid' ? 'success' : status === 'pending' ? 'warning' : status === 'refunded' ? 'info' : 'error';

export function PaymentsScreen({ navigation }: Props<'Payments'>) {
  const { user } = useAuth(); const { data } = useData(); const [tab, setTab] = useState<'history' | 'wallet'>('history');
  const payments = (data?.payments.filter((p) => p.userId === user?.id) ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const paid = payments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amountCents, 0);
  return <Screen contentStyle={s.page}>
    <Card style={s.wallet}><Text style={s.light}>Demo wallet activity</Text><Text style={s.balance}>{pkr(paid)}</Text><Text style={s.light}>Recorded payments · no stored-value balance</Text></Card>
    <PrimaryButton title="Make a payment" onPress={() => navigation.navigate('Checkout', {})} />
    <SegmentedControl value={tab} onChange={setTab} options={[{ label: 'Payment history', value: 'history' }, { label: 'Wallet & methods', value: 'wallet' }]} />
    {tab === 'history' ? payments.length ? payments.map((payment) => <PaymentRow key={payment.id} payment={payment} onPress={() => navigation.navigate('PaymentDetails', { paymentId: payment.id })} />) : <StateView title="No payments yet" message="Demo payments will appear here." icon="receipt-outline" /> : <>
      <Card><Text style={s.heading}>Payment methods</Text><ListRow icon="phone-portrait-outline" title="EasyPaisa" subtitle="Enter at checkout · not saved" /><ListRow icon="phone-portrait-outline" title="JazzCash" subtitle="Enter at checkout · not saved" /></Card>
      <Card><Text style={s.heading}>Subscriptions</Text><Text style={s.body}>No active subscriptions</Text><Text style={s.note}>Plans shown here are mock sections only. SmartPetCare will not charge you automatically.</Text></Card>
    </>}
  </Screen>;
}

function PaymentRow({ payment, onPress }: { payment: Payment; onPress: () => void }) {
  return <Card onPress={onPress}><View style={s.between}><View><Text style={s.heading}>{pkr(payment.amountCents)}</Text><Text style={s.note}>{payment.methodLabel} · {new Date(payment.createdAt).toLocaleDateString()}</Text></View><Badge label={payment.status.toUpperCase()} tone={tone(payment.status)} /></View></Card>;
}

export function CheckoutScreen({ route, navigation }: Props<'Checkout'>) {
  const { user } = useAuth(); const { data, savePayment, saveNotification } = useData();
  const unpaid = data?.consultations.filter((c) => c.ownerId === user?.id && !data.payments.some((p) => p.consultationId === c.id && p.status === 'paid')) ?? [];
  const [consultationId, setConsultationId] = useState(route.params?.consultationId ?? unpaid[0]?.id ?? '');
  const [method, setMethod] = useState<'EasyPaisa' | 'JazzCash'>('EasyPaisa'); const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1); const [error, setError] = useState(''); const [created, setCreated] = useState('');
  const consultation = unpaid.find((c) => c.id === consultationId);
  const proceed = () => { if (step === 1 && !consultation) return setError('Select an unpaid consultation.'); setError(''); setStep((step + 1) as 2 | 3 | 4); };
  useEffect(() => {
    if (step !== 4 || !consultation || !user) return;
    let alive = true;
    const timer = setTimeout(async () => {
      if (data?.payments.some((p) => p.consultationId === consultation.id && p.status === 'paid')) {
        if (alive) {
          setError('This consultation has already been paid.');
          setStep(1);
        }
        return;
      }
      const payment: Payment = { id: makeId('payment'), userId: user.id, consultationId: consultation.id, amountCents: consultation.feeCents, currency: 'PKR', methodLabel: `${method} demo`, status: 'paid', createdAt: new Date().toISOString() };
      try { await savePayment(payment); await saveNotification({ id: makeId('notification'), ownerId: user.id, kind: 'payment', title: 'Demo payment recorded', message: `${pkr(payment.amountCents)} was recorded via ${method}.`, paymentId: payment.id, consultationId: consultation.id, createdAt: new Date().toISOString() }); if (alive) { setCreated(payment.id); setStep(5); } }
      catch { if (alive) setError('The demo payment could not be saved. Try again.'); }
    }, 1000);
    return () => { alive = false; clearTimeout(timer); };
  }, [consultation, data?.payments, method, saveNotification, savePayment, step, user]);
  return <Screen contentStyle={s.page}>
    <View style={s.steps}>{[1, 2, 3, 4, 5].map((n) => <View key={n} style={[s.step, n <= step && s.stepOn]} />)}</View>
    <Text style={s.title}>{['', 'Select service', 'Review payment', 'Payment method', 'Processing', 'Payment saved'][step]}</Text>
    {step === 1 ? unpaid.length ? unpaid.map((c) => { const pet = data?.pets.find((p) => p.id === c.petId); return <Pressable key={c.id} onPress={() => setConsultationId(c.id)} style={[s.option, consultationId === c.id && s.optionOn]}><Ionicons name={consultationId === c.id ? 'radio-button-on' : 'radio-button-off'} size={21} color={colors.primary} /><View style={s.flex}><Text style={s.heading}>{pet?.name} consultation</Text><Text style={s.note}>{c.reason}</Text></View><Text style={s.heading}>{pkr(c.feeCents)}</Text></Pressable>; }) : <StateView title="Nothing to pay" message="Book a consultation or review payment history." icon="checkmark-circle-outline" /> : null}
    {step === 2 && consultation ? <Card><ListRow title="Consultation" subtitle={consultation.reason} icon="medical-outline" /><View style={s.between}><Text style={s.heading}>Total</Text><Text style={s.total}>{pkr(consultation.feeCents)}</Text></View><Text style={s.note}>This records a local demo payment only. No money will be transferred.</Text></Card> : null}
    {step === 3 ? <><Choice label="EasyPaisa" selected={method === 'EasyPaisa'} onPress={() => setMethod('EasyPaisa')} /><Choice label="JazzCash" selected={method === 'JazzCash'} onPress={() => setMethod('JazzCash')} /><Text style={s.note}>No account number is requested or transmitted in this demo.</Text></> : null}
    {step === 4 ? <StateView loading title={error ? 'Could not save payment' : 'Recording demo payment'} message={error || 'Please keep this screen open.'} actionLabel={error ? 'Try again' : undefined} onAction={error ? () => { setError(''); setStep(3); } : undefined} /> : null}
    {step === 5 ? <View style={s.success}><Ionicons name="checkmark-circle" size={72} color={colors.success} /><Text style={s.title}>Payment recorded</Text><Text style={s.body}>A local receipt is ready. This is not a bank or wallet transaction.</Text><PrimaryButton title="View receipt" onPress={() => navigation.replace('PaymentDetails', { paymentId: created })} /></View> : null}
    {error && step !== 4 ? <Text style={s.error}>{error}</Text> : null}
    {step < 4 && !(step === 1 && !unpaid.length) ? <PrimaryButton title={step === 3 ? `Record ${method} payment` : 'Continue'} onPress={proceed} /> : null}
  </Screen>;
}

export function PaymentDetailsScreen({ route, navigation }: Props<'PaymentDetails'>) {
  const { user } = useAuth();
  const { data } = useData(); const payment = data?.payments.find((p) => p.id === route.params.paymentId && p.userId === user?.id);
  if (!payment) return <Screen scroll={false}><StateView title="Payment unavailable" /></Screen>;
  const consultation = data?.consultations.find((c) => c.id === payment.consultationId && c.ownerId === user?.id);
  const alreadyPaid = data?.payments.some((p) => p.consultationId === payment.consultationId && p.status === 'paid');
  const retry = () => { if (payment.consultationId && !alreadyPaid) navigation.replace('Checkout', { consultationId: payment.consultationId }); };
  return <Screen contentStyle={s.page}>
    <Card style={s.receipt}><Ionicons name="receipt-outline" size={42} color={colors.primary} /><Text style={s.title}>Demo receipt</Text><Badge label={payment.status.toUpperCase()} tone={tone(payment.status)} /><Text style={s.total}>{pkr(payment.amountCents)}</Text></Card>
    <Card><ListRow title="Method" subtitle={payment.methodLabel} /><ListRow title="Recorded" subtitle={new Date(payment.createdAt).toLocaleString()} /><ListRow title="Reference" subtitle={payment.id} /><ListRow title="Service" subtitle={consultation?.reason ?? 'SmartPetCare service'} /></Card>
    <Text style={s.note}>For demonstration only. This receipt does not prove a real EasyPaisa, JazzCash, card, or bank transaction.</Text>
    {['failed', 'cancelled', 'pending'].includes(payment.status) && !alreadyPaid ? <PrimaryButton title="Retry demo payment" onPress={retry} /> : null}
    {alreadyPaid && payment.status !== 'paid' ? <Badge label="Consultation already paid" tone="success" /> : null}
  </Screen>;
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) { return <Pressable onPress={onPress} style={[s.option, selected && s.optionOn]}><Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} /><Ionicons name="phone-portrait-outline" size={24} color={colors.primary} /><Text style={s.heading}>{label}</Text></Pressable>; }
const s = StyleSheet.create({
  page: { padding: spacing.screen, gap: spacing.lg, paddingBottom: spacing.xxxl }, flex: { flex: 1 }, wallet: { backgroundColor: colors.primary }, light: { ...typography.bodySmall, color: '#ECE8FF' }, balance: { ...typography.h1, color: colors.white, marginVertical: spacing.sm },
  heading: { ...typography.body, fontFamily: 'Poppins_600SemiBold', color: colors.text }, body: { ...typography.body, color: colors.textSecondary }, note: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  steps: { flexDirection: 'row', gap: spacing.xs }, step: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.border }, stepOn: { backgroundColor: colors.primary }, title: { ...typography.h2, color: colors.text, textAlign: 'center' },
  option: { minHeight: 64, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.white }, optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  total: { ...typography.h1, color: colors.primary }, success: { alignItems: 'center', gap: spacing.lg }, error: { ...typography.bodySmall, color: colors.error }, receipt: { alignItems: 'center', gap: spacing.md },
});
