// Bugün ekranının özeti: kalan kalori halkası, kalan protein/karbonhidrat/yağ ve altta bugünün kilosu,
// antrenman durumu, su ve seri. Hedef aşılınca renk nötr kalır, dil suçlamaz.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Card, Icon, PressScale, ProgressBar, Ring, Row, type IconName } from '@/components/ui';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { useCelebrate } from '@/lib/celebrate';
import { mealForNow, useDaily } from '@/lib/daily';
import { GLASS_ML, remaining } from '@/lib/goals';
import { locale, tx } from '@/lib/i18n';
import { isTrainingDay, todaysDayIndex } from '@/lib/program';
import { useProgress } from '@/lib/progress';
import { dayKey, useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { doneSets, useWorkouts } from '@/lib/workouts';

export function TodaySummary() {
  const colors = useColors();
  const styles = useStyles();
  const celebrate = useCelebrate();
  const { session } = useAuth();
  const { totals, goals, water, waterGoal, setWater } = useDaily();
  const { history, active, program } = useWorkouts();
  const { stats } = useProgress();
  const { today: todayWeight } = useWeights();
  const [weightOpen, setWeightOpen] = useState(false);
  const [celebrated, setCelebrated] = useStored<string>('rings-done', '');
  const today = dayKey();
  const n = (v: number) => v.toLocaleString(locale());

  const kcal = remaining(totals.kcal, goals.kcal);
  const trainedToday = history.some((s) => s.endedAt && dayKey(new Date(s.endedAt)) === today);
  const restDay = !isTrainingDay(program);
  const workoutText = trainedToday
    ? tx('Tamamlandı')
    : active
      ? tx('Devam ediyor')
      : restDay
        ? tx('Dinlenme')
        : tx(program.days[todaysDayIndex(program)].focus);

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
    { label: 'Karb.', eaten: totals.carb, goal: goals.carb, color: colors.carb },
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
      <Row gap={spacing.xs}>
        <Tile
          emoji="⚖"
          label="Kilo"
          tint={colors.silver}
          value={todayWeight ? `${n(todayWeight.kg)} kg` : tx('Gir')}
          onPress={() => (session ? setWeightOpen(true) : askAccount())}
        />
        <Tile
          emoji="🏋"
          label="Antrenman"
          tint={trainedToday ? colors.success : colors.accentBright}
          value={workoutText}
          onPress={() => router.push(active ? '/workout' : '/training')}
        />
        <Tile
          emoji="💧"
          label="Su"
          tint={colors.water}
          fill={water / waterGoal}
          value={`${n((water * GLASS_ML) / 1000)}/${n((waterGoal * GLASS_ML) / 1000)} L`}
          onPress={() => setWater(water + 1)}
          a11y={tx('+1 bardak su')}
        />
        <Tile
          emoji="🔥"
          label="Seri"
          tint={colors.gold}
          value={tx('{0} gün', [stats.streak])}
          onPress={() => router.push('/progress')}
        />
      </Row>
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

function Tile({
  emoji,
  label,
  value,
  tint,
  fill,
  onPress,
  a11y,
}: {
  emoji: string;
  label: string;
  value: string;
  tint: string;
  /** Verilirse ikonun etrafında küçük bir ilerleme halkası çizilir (0-1). */
  fill?: number;
  onPress: () => void;
  a11y?: string;
}) {
  const styles = useStyles();
  const chip = (
    <View style={[styles.chip, { backgroundColor: tint + '22' }]}>
      <Emoji char={emoji} size={24} />
    </View>
  );
  return (
    <PressScale flex onPress={onPress} style={styles.tile} accessibilityLabel={a11y ?? `${tx(label)}: ${value}`}>
      {fill === undefined ? (
        chip
      ) : (
        <Ring value={fill} size={40} stroke={3} color={tint}>
          <Emoji char={emoji} size={22} />
        </Ring>
      )}
      <Text style={styles.tileLabel}>{label}</Text>
      <Text raw numberOfLines={1} adjustsFontSizeToFit style={styles.tileValue}>
        {value}
      </Text>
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
  tile: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
    minHeight: 84,
    borderRadius: 14,
    backgroundColor: colors.sheen,
  },
  chip: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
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
  tileValue: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
}));
