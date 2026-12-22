import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';
import Animated, {
  Easing,
  FadeInRight,
  FadeOutLeft,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedLogo } from '@/components/AnimatedLogo';
import { AuthShell } from '@/components/AuthShell';
import { GoalPath } from '@/components/GoalPath';
import { Body, Button, Eyebrow, Hero, Input, PressScale, Row, Segmented, Stepper } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDaily } from '@/lib/daily';
import { ACTIVITY, calculateGoals, GOALS, targetRange, weeklyPace, weeksToTarget, type Activity, type BodyProfile, type GoalType, type WeightLog } from '@/lib/goals';
import { dayKey, useStored } from '@/lib/store';
import { redeemCode } from '@/lib/refcode';
import { isSupabaseConfigured } from '@/lib/supabase';
import { makeStyles, useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';
import { useWorkouts } from '@/lib/workouts';
import { track } from '@/lib/analytics';

// Kayıttan hemen sonra 3 soru: hedef, boy ve kilo, haftada kaç gün antrenman; sonra hesaplanan planın özeti.
// Bitince hedefler, ilk kilo kaydı ve program gün sayısı yazılır; Bugün ya da (ücretsizde) paketler açılır.
const GOAL_EMOJI: Record<GoalType, string> = { cut: '🔥', recomp: '⚡', maintain: '⚖️', bulk: '💪' };
const GOAL_ORDER: GoalType[] = ['cut', 'recomp', 'maintain', 'bulk'];
const STEPS = 4;
// Haftalık antrenman günü, kalori hesabındaki hareket düzeyini belirler.
const DAYS: { days: number; label: string; activity: Activity }[] = [
  { days: 0, label: 'Henüz başlamadım', activity: 'sedentary' },
  { days: 2, label: '1-2 gün', activity: 'light' },
  { days: 3, label: '3 gün', activity: 'moderate' },
  { days: 4, label: '4 gün', activity: 'moderate' },
  { days: 5, label: '5 gün', activity: 'active' },
  { days: 6, label: '6 gün ve üstü', activity: 'active' },
];

export default function Onboarding() {
  const styles = useStyles();
  const colors = useColors();
  const { profile, tier } = useAuth();
  const { body, setBody } = useDaily();
  const [, setWeights] = useStored<WeightLog[]>('weights', []);
  const [, setOnboarded] = useStored<boolean>('onboarded', false);
  const { setTemplateDays } = useWorkouts();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<BodyProfile>(body ?? { sex: 'male', age: 25, heightCm: 178, weightKg: 75, activity: 'moderate', goal: 'recomp' });
  const [days, setDays] = useState(() => DAYS.find((d) => d.activity === p.activity)?.days ?? 6);
  const goals = useMemo(() => calculateGoals(p), [p]);
  // Hedef kilo yalnız yağ yakarken ve kas kazanırken sorulur; aralık sağlıklı sınırlarda kalır.
  const range = targetRange(p);
  const targetKg = range ? Math.min(range.max, Math.max(range.min, p.targetKg ?? range.start)) : undefined;
  const weeks = targetKg != null ? weeksToTarget(p, targetKg, goals.kcal) : null;
  const pace = Math.abs(weeklyPace(p, goals.kcal));
  const set = <K extends keyof BodyProfile>(k: K, v: BodyProfile[K]) => setP((prev) => ({ ...prev, [k]: v }));

  function finish(plans = false) {
    setBody({ ...p, targetKg }, goals);
    setWeights((prev) => [...prev.filter((w) => w.day !== dayKey()), { day: dayKey(), kg: p.weightKg }].slice(-365));
    // Koçun 3-6 günlük şablonlarından uyanı (Pro ve üstünde görünür).
    if (days >= 3) setTemplateDays(days);
    setOnboarded(true);
    track('onboarding');
    router.dismissAll();
    if (plans) router.push({ pathname: '/plans', params: { from: 'onboarding' } });
  }

  function skip() {
    setOnboarded(true);
    track('onboarding');
    router.dismissAll();
  }

  const footer =
    step < STEPS - 1 ? (
      <View style={{ gap: spacing.sm }}>
        <Button title="Devam" arrow onPress={() => setStep((s) => s + 1)} />
        {step === 0 && (
          <PressScale onPress={skip}>
            <Text style={styles.skip}>Şimdilik geç</Text>
          </PressScale>
        )}
      </View>
    ) : tier === 'free' ? (
      <View style={{ gap: spacing.sm }}>
        <Button title="Planımı gör" arrow onPress={() => finish(true)} />
      </View>
    ) : (
      <Button title="Başlayalım" arrow onPress={() => finish()} />
    );

  return (
    <AuthShell brand={step === 0} step={step} steps={STEPS} footer={footer} onBack={() => (step > 0 ? setStep(step - 1) : skip())}>
      <Animated.View key={step} entering={FadeInRight.duration(260)} exiting={FadeOutLeft.duration(160)} style={{ gap: spacing.lg }}>
        {step === 0 && (
          <>
            <View>
              <Row gap={spacing.sm} style={{ marginBottom: spacing.md }}>
                <AnimatedLogo height={36} color={colors.text} />
                <Eyebrow>{profile?.username ? tx('Hoş geldin @{0}', [profile.username]) : 'Hoş geldin'}</Eyebrow>
              </Row>
              <Hero lines={['Hedefin', 'ne?']} size={48} />
            </View>
            <Body muted>Seçimine göre kalori ve protein hedefini hesaplayacağız. Sonra istediğin zaman değiştirebilirsin.</Body>
            <View style={styles.grid}>
              {GOAL_ORDER.map((g) => {
                const active = p.goal === g;
                return (
                  <View key={g} style={styles.goalCell}>
                    <PressScale flex onPress={() => set('goal', g)} style={[styles.goal, active && styles.goalActive]}>
                      <Text style={{ fontSize: 30 }}>{GOAL_EMOJI[g]}</Text>
                      <Text style={[styles.goalTitle, active && { color: colors.accentBright }]}>{GOALS[g].label}</Text>
                      <Text style={styles.hint}>{GOALS[g].hint}</Text>
                    </PressScale>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <Hero lines={['Biraz', 'seni tanıyalım']} size={44} />
            <Segmented
              options={[
                { value: 'male', label: 'Erkek' },
                { value: 'female', label: 'Kadın' },
              ]}
              value={p.sex}
              onChange={(v) => set('sex', v)}
            />
            <View style={styles.metrics}>
              <Metric label="Yaş">
                <Stepper value={p.age} onChange={(v) => set('age', v)} min={14} max={90} />
              </Metric>
              <Metric label="Boy">
                <Stepper value={p.heightCm} onChange={(v) => set('heightCm', v)} min={130} max={230} suffix="cm" />
              </Metric>
              <Metric label="Kilo" last>
                <Stepper value={p.weightKg} onChange={(v) => set('weightKg', v)} step={0.5} min={35} max={250} suffix="kg" />
              </Metric>
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Hero lines={['Haftada', 'kaç gün?']} size={44} />
            <Body muted>Kaç gün antrenman yaptığına göre kalori hedefini ve programını ayarlayacağız.</Body>
            <View style={{ gap: spacing.sm }}>
              {DAYS.map((d) => {
                const active = days === d.days;
                return (
                  <PressScale
                    key={d.days}
                    onPress={() => {
                      setDays(d.days);
                      set('activity', d.activity);
                    }}
                    style={[styles.choice, active && styles.goalActive]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.choiceTitle, active && { color: colors.accentBright }]}>{d.label}</Text>
                      <Text style={styles.hint}>{ACTIVITY[d.activity].label}</Text>
                    </View>
                    <View style={[styles.radio, active && { borderColor: colors.accent }]}>{active && <View style={styles.radioDot} />}</View>
                  </PressScale>
                );
              })}
            </View>
            {isSupabaseConfigured && !profile?.invited_by && !profile?.ref_code && <InviteCode />}
          </>
        )}

        {step === 3 && (
          <>
            <Hero lines={['Planın', 'hazır']} size={48} />
            <PlanReveal kcal={goals.kcal} protein={goals.protein} carb={goals.carb} fat={goals.fat}>
              <Metric label="Antrenman" last>
                <Text style={styles.value}>{days >= 3 ? tx('Haftada {0} gün', [days]) : 'Serbest'}</Text>
              </Metric>
            </PlanReveal>
            {range && targetKg != null ? (
              <View style={[styles.metrics, { paddingBottom: spacing.md }]}>
                <Metric label="Hedef kilon">
                  <Stepper value={targetKg} onChange={(v) => set('targetKg', v)} step={0.5} min={range.min} max={range.max} suffix="kg" />
                </Metric>
                {weeks != null && (
                  <View style={{ gap: spacing.sm, paddingTop: spacing.sm }}>
                    <GoalPath from={p.weightKg} to={targetKg} weeks={weeks} />
                    <Text style={styles.hint}>{tx('Haftada yaklaşık {0} kg. Tahmindir; kilonu girdikçe hedefin güncellenebilir.', [pace.toLocaleString(locale(), { maximumFractionDigits: 1 })])}</Text>
                  </View>
                )}
              </View>
            ) : (
              <Body muted>{tx('Hedef: {0}. {1}', [tx(GOALS[p.goal].label), tx(GOALS[p.goal].hint)])}</Body>
            )}
            {tier === 'free' && (
              <View style={styles.pitch}>
                <Text style={styles.choiceTitle}>Pro ile bu plan seninle büyür</Text>
                {[
                  days >= 3 ? tx('Haftada {0} günlük hazır antrenman programı', [days]) : 'Hazır antrenman programları',
                  'Kilona göre her hafta güncellenen kalori hedefi',
                  'Hedefine göre haftalık yemek planı',
                  'Her antrenmanda ağırlık önerisi',
                ].map((t) => (
                  <Row key={t} gap={8}>
                    <Text style={{ color: colors.accentBright }}>✓</Text>
                    <Body style={{ flex: 1, fontSize: 14 }}>{t}</Body>
                  </Row>
                ))}
              </View>
            )}
          </>
        )}
      </Animated.View>
    </AuthShell>
  );
}

// Davet kodu (isteğe bağlı). Sonra profilden de girilebilir.
function InviteCode() {
  const colors = useColors();
  const { refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function apply() {
    if (busy) return;
    setBusy(true);
    // Influencer kodu da arkadaşın kullanıcı adı da girilebilir (davet ekranıyla aynı yol).
    const { data, error } = await redeemCode(code);
    setBusy(false);
    if (error || !data) return setMsg({ ok: false, text: error ?? 'Davet kodu şu an kullanılamıyor.' });
    setMsg({ ok: true, text: data.kind === 'ref' ? data.bonus_days > 0 ? tx('{0} koduyla katıldın. {1} gün Pro hediye!', [data.name, data.bonus_days]) : tx('{0} koduyla katıldın. Hoş geldin!', [data.name]) : tx('@{0} davetiyle katıldın 🎉', [data.name]) });
    refreshProfile();
  }

  if (msg?.ok) return <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.success }}>{msg.text}</Text>;
  return (
    <View style={{ gap: spacing.xs }}>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Input value={code} onChangeText={setCode} placeholder="Davet kodun varsa" autoCapitalize="none" autoCorrect={false} />
        </View>
        <Button title="Uygula" variant="outline" loading={busy} disabled={code.trim().length < 3} onPress={apply} />
      </Row>
      {msg && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.danger }}>{msg.text}</Text>}
    </View>
  );
}

// "Planın hazır" anı: kalori sayarak yükselir, makro dağılımı çubuğu dolar.
function PlanReveal({ kcal, protein, carb, fat, children }: { kcal: number; protein: number; carb: number; fat: number; children: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  const reduced = useReducedMotion();
  const shown = useCountUp(kcal, reduced ? 0 : 1100);
  const grow = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) grow.value = withDelay(350, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [reduced, grow]);
  const parts = [
    { label: 'Protein', g: protein, kcal: protein * 4, color: colors.protein },
    { label: 'Karbonhidrat', g: carb, kcal: carb * 4, color: colors.carb },
    { label: 'Yağ', g: fat, kcal: fat * 9, color: colors.fat },
  ];
  const total = parts.reduce((a, p) => a + p.kcal, 0) || 1;
  return (
    <View style={[styles.metrics, styles.reveal]}>
      <Text style={styles.metricLabel}>Günlük kalori hedefin</Text>
      <Row gap={8} style={{ alignItems: 'flex-end' }}>
        <Text raw maxFontSizeMultiplier={1} style={styles.big}>{shown.toLocaleString(locale())}</Text>
        <Text style={styles.unit}>kcal</Text>
      </Row>
      <View style={styles.split}>
        {parts.map((p) => (
          <Segment key={p.label} share={p.kcal / total} color={p.color} grow={grow} />
        ))}
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        {parts.map((p) => (
          <View key={p.label} style={{ gap: 2 }}>
            <Row gap={6}>
              <View style={[styles.dot, { backgroundColor: p.color }]} />
              <Text style={styles.hint}>{p.label}</Text>
            </Row>
            <Text raw style={styles.value}>{`${p.g} g`}</Text>
          </View>
        ))}
      </Row>
      <View style={styles.revealFoot}>{children}</View>
    </View>
  );
}

function Segment({ share, color, grow }: { share: number; color: string; grow: { value: number } }) {
  const style = useAnimatedStyle(() => ({ width: `${share * grow.value * 100}%` }));
  return <Animated.View style={[{ height: '100%', backgroundColor: color }, style]} />;
}

// Sayıyı 0'dan hedefe yumuşakça sayar (ms = 0 ise direkt gösterir).
function useCountUp(target: number, ms: number) {
  const [n, setN] = useState(ms ? 0 : target);
  useEffect(() => {
    if (!ms) return setN(target);
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

function Metric({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  const styles = useStyles();
  return (
    <Row style={[styles.metric, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.metricLabel}>{label}</Text>
      {children}
    </Row>
  );
}

const useStyles = makeStyles((colors) => ({
  skip: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  goalCell: { width: '47%', flexGrow: 1 },
  goal: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 8,
  },
  goalActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  goalTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted },
  metrics: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  metric: { justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  metricLabel: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceTitle: { fontFamily: fonts.bodyBold, fontSize: 15.5, color: colors.text },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.accent },
  value: { fontFamily: fonts.mono, fontSize: 15, color: colors.text },
  reveal: { paddingTop: spacing.md, gap: spacing.sm, borderColor: colors.accent },
  big: { fontFamily: fonts.display, fontSize: 64, lineHeight: 64 * 1.3, color: colors.text },
  unit: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.textMuted, marginBottom: 20 },
  split: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.surfaceAlt, gap: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  revealFoot: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.xs },
  pitch: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.accentSoft },
}));
