// Bugün ekranının özeti: kalan kalori halkası, kalan protein/karbonhidrat/yağ ve altta bugünün kilosu,
// kilo, antrenman, su ve seri kutuları (2x2, her biri değer + kısa not). Hedef aşılınca renk nötr kalır, dil suçlamaz.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, IconBox, PressScale, ProgressBar, Ring, Row, type IconName } from '@/components/ui';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { useCelebrate } from '@/lib/celebrate';
import { mealForNow, useDaily } from '@/lib/daily';
import { GLASS_ML, remaining } from '@/lib/goals';
import { locale, tx } from '@/lib/i18n';
import { isTrainingDay, todaysDayIndex } from '@/lib/program';
import { starterDay, starterProgress } from '@/lib/starter';
import { useProgress } from '@/lib/progress';
import { dayKey, useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { doneSets, useWorkouts } from '@/lib/workouts';

export function TodaySummary() {
  const colors = useColors();
  const styles = useStyles();
  const celebrate = useCelebrate();
  const { session, tier } = useAuth();
  const { totals, goals, water, waterGoal, setWater } = useDaily();
  const { history, active, program, assigned } = useWorkouts();
  const { stats, activity } = useProgress();
  const { today: todayWeight, last: lastWeight } = useWeights();
  const [weightOpen, setWeightOpen] = useState(false);
  const [celebrated, setCelebrated] = useStored<string>('rings-done', '');
  const today = dayKey();
  const n = (v: number) => v.toLocaleString(locale());

  const kcal = remaining(totals.kcal, goals.kcal);
  const trainedToday = history.some((s) => s.endedAt && dayKey(new Date(s.endedAt)) === today);
  const restDay = !isTrainingDay(program);
  // Ücretsiz üyenin belli günü yok; dinlenme yerine sıradaki antrenmanı gösterilir.
  const freeStart = !hasFeature(tier, 'training_programs') && !assigned;
  const liters = (glasses: number) => n((glasses * GLASS_ML) / 1000);

  // Antrenman kutusu: bugünün durumu ve bir sonraki adım, kısaltmadan.
  const workout = trainedToday
    ? { value: tx('Tamamlandı'), note: tx('Bugünkü antrenman bitti') }
    : active
      ? { value: tx('Sürüyor'), note: tx('{0} set yapıldı · devam et', [doneSets(active)]) }
      : restDay && !freeStart
        ? { value: tx('Dinlenme'), note: tx('Bugün dinlenme günü') }
        : { value: tx(todayFocus()), note: tx(freeStart ? 'Sıradaki antrenman' : 'Antrenman günü · başla') };

  // Ücretsiz üye örnek programı değil başlangıç programının sıradaki gününü yapar.
  function todayFocus() {
    if (freeStart) {
      const s = starterProgress(history);
      return s.next ? starterDay(s.next, s.week).focus : 'Serbest antrenman';
    }
    return program.days[todaysDayIndex(program)]?.focus ?? 'Serbest antrenman';
  }

  // Kilo kutusu: bugünkü ya da son tartı; hiç yoksa ilk tartıya çağır.
  const daysSince = lastWeight ? Math.round((new Date(`${today}T12:00:00`).getTime() - new Date(`${lastWeight.day}T12:00:00`).getTime()) / 86400000) : 0;
  const weightValue = lastWeight ? `${n(lastWeight.kg)} kg` : tx('+ Kilo gir');
  const weightNote = todayWeight ? tx('Bugün girildi') : lastWeight ? tx('{0} gün önce · güncelle', [daysSince]) : tx('İlk tartını ekle');

  // Seri kutusu: bugün sayıldı mı (öğün ya da antrenman girildiyse sayılır).
  const t = activity[today];
  const countedToday = Boolean(t && ((t.m ?? 0) > 0 || (t.w ?? 0) > 0));
  const streakNote = countedToday ? tx('Bugün sayıldı') : stats.streak > 0 ? tx('Bugün bir kayıt gir') : tx('Bugün kayıtla başla');

  // Kalori, protein, su ve antrenman birlikte dolunca günde bir kez kutlama.
  const allDone =
    totals.kcal >= goals.kcal && totals.protein >= goals.protein && water >= waterGoal && (trainedToday || restDay || (!!active && doneSets(active) > 0));
  useEffect(() => {
    if (!session || !allDone || celebrated === today) return;
    setCelebrated(today);
    celebrate({ title: 'Bugünün halkaları tamam!', subtitle: 'Kalori, protein, su ve antrenman hedefini doldurdun.', emoji: '🎯' });
  }, [session, allDone, celebrated, today, setCelebrated, celebrate]);

  const macros = [
    { label: 'Protein', eaten: totals.protein, goal: goals.protein, color: colors.protein },
    { label: 'Karbonhidrat', eaten: totals.carb, goal: goals.carb, color: colors.carb },
    { label: 'Yağ', eaten: totals.fat, goal: goals.fat, color: colors.fat },
  ];

  return (
    <Card>
      <PressScale onPress={() => router.push('/macros')} accessibilityLabel={tx('Beslenmeye git')}>
        <Row gap={spacing.lg} style={{ alignItems: 'center' }}>
          <Ring
            value={totals.kcal / goals.kcal}
            size={140}
            stroke={13}
            color={colors.textMuted}
            gradient={kcal.over ? undefined : [colors.accent, colors.water]}>
            <Text raw maxFontSizeMultiplier={1.2} style={styles.big}>
              {n(kcal.over ? kcal.over : kcal.left)}
            </Text>
            <Text style={styles.small}>{kcal.over ? 'kcal fazla' : 'kcal kaldı'}</Text>
            <Text raw maxFontSizeMultiplier={1.2} style={styles.ringSub}>
              {`${n(Math.round(totals.kcal))} / ${n(goals.kcal)}`}
            </Text>
          </Ring>
          <View style={{ flex: 1, gap: spacing.sm }}>
            {macros.map((m) => {
              const r = remaining(m.eaten, m.goal);
              return (
                <View key={m.label} style={{ gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row gap={6}>
                      <View style={[styles.dot, { backgroundColor: m.color }]} />
                      <Text style={styles.macroLabel}>{m.label}</Text>
                    </Row>
                    <Text raw style={styles.macroValue}>
                      {r.over ? tx('+{0} g', [r.over]) : tx('{0} g kaldı', [r.left])}
                    </Text>
                  </Row>
                  <ProgressBar value={m.eaten / m.goal} color={r.over ? colors.textMuted : m.color} height={8} />
                </View>
              );
            })}
          </View>
        </Row>
      </PressScale>
      <View style={styles.rule} />
      <View style={styles.grid}>
        {/* Yan yana kutular aynı yükseklikte (su kutusunda çubuk, seri kutusunda not var). */}
        <Row gap={spacing.sm} style={styles.tileRow}>
          <Tile
            icon={{ ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' }}
            label="Kilo"
            tint={colors.silver}
            value={weightValue}
            accent={!lastWeight}
            note={weightNote}
            onPress={() => (session ? setWeightOpen(true) : askAccount())}
          />
          <Tile
            icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }}
            label="Antrenman"
            tint={trainedToday ? colors.success : colors.accentBright}
            value={workout.value}
            note={workout.note}
            onPress={() => router.push(active ? '/workout' : '/training')}
          />
        </Row>
        <Row gap={spacing.sm} style={styles.tileRow}>
          <Tile
            icon={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }}
            label="Su"
            tint={colors.water}
            value={`${liters(water)} / ${liters(waterGoal)} L`}
            fill={water / waterGoal}
            badge={tx('+{0} ml', [GLASS_ML])}
            onPress={() => setWater(water + 1)}
            onLongPress={() => water > 0 && setWater(water - 1)}
            a11y={tx('Su: {0} / {1} litre. Dokun: +{2} ml, basılı tut: geri al', [liters(water), liters(waterGoal), GLASS_ML])}
          />
          <Tile
            icon={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
            label="Seri"
            tint={colors.gold}
            value={tx('{0} gün', [stats.streak])}
            note={streakNote}
            done={countedToday}
            onPress={() => router.push('/progress')}
          />
        </Row>
      </View>
      {/* Öğün eklemenin iki hızlı yolu: barkod ve arama (bu saatin öğününe eklenir). */}
      <Row gap={spacing.sm}>
        <FoodButton
          icon={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }}
          label="Barkod okut"
          onPress={() => (session ? router.push({ pathname: '/food/scan', params: { meal: mealForNow() } }) : askAccount('macros'))}
        />
        <FoodButton
          icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          label="Yazarak ekle"
          onPress={() => (session ? router.push({ pathname: '/food/search', params: { meal: mealForNow() } }) : askAccount('macros'))}
        />
      </Row>
      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
    </Card>
  );
}

function FoodButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <PressScale flex onPress={onPress} style={styles.food}>
      <Icon name={icon} size={17} color={colors.text} />
      <Text numberOfLines={1} style={styles.foodText}>
        {label}
      </Text>
    </PressScale>
  );
}

// Bugün kutusu: solda tek tip ikon, sağda etiket, değer ve kısa not. Değer kısaltılmaz.
function Tile({
  icon,
  label,
  value,
  note,
  tint,
  fill,
  badge,
  accent,
  done,
  onPress,
  onLongPress,
  a11y,
}: {
  icon: IconName;
  label: string;
  value: string;
  note?: string;
  tint: string;
  /** Verilirse değerin altında ince bir ilerleme çubuğu çizilir (0-1). */
  fill?: number;
  /** Sağ üstte küçük hızlı eylem etiketi (ör. +250 ml). */
  badge?: string;
  /** Değer bir eylemse (ör. "+ Kilo gir") vurgulu renkte yazılır. */
  accent?: boolean;
  /** Not yeşil tik ile gösterilir. */
  done?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  a11y?: string;
}) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <PressScale
      flex
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.tile}
      accessibilityLabel={a11y ?? [tx(label), value, note].filter(Boolean).join(', ')}>
      <Row style={{ justifyContent: 'space-between' }}>
        <IconBox name={icon} size={32} color={tint} bg={tint + '1F'} />
        {badge && (
          <View style={[styles.badge, { borderColor: tint + '55' }]}>
            <Text raw style={[styles.badgeText, { color: tint }]}>
              {badge}
            </Text>
          </View>
        )}
      </Row>
      <View style={{ gap: 2 }}>
        <Text raw style={styles.tileLabel}>{tx(label)}</Text>
        <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.tileValue, accent && { color: colors.accentBright }]}>
          {value}
        </Text>
      </View>
      {fill !== undefined && <ProgressBar value={fill} color={tint} height={5} />}
      {note && (
        <Row gap={4}>
          {done && <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={12} color={colors.success} />}
          <Text raw numberOfLines={1} style={[styles.tileNote, done && { color: colors.success }]}>
            {note}
          </Text>
        </Row>
      )}
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  big: { fontFamily: fonts.display, fontSize: 34, lineHeight: 44, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  ringSub: { fontFamily: fonts.mono, fontSize: 11, color: colors.textDim, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  macroValue: { fontFamily: fonts.mono, fontSize: 12, color: colors.text },
  rule: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  grid: { gap: spacing.sm },
  tileRow: { alignItems: 'stretch' },
  tile: {
    flexGrow: 1,
    gap: 8,
    padding: spacing.sm + 2,
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sheen,
  },
  tileLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  tileNote: { flexShrink: 1, fontFamily: fonts.body, fontSize: 12, color: colors.textDim },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11 },
  food: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
  },
  foodText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  tileValue: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
}));
