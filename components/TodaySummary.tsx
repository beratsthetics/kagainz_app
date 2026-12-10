// Bugün ekranının özeti: kalan kalori halkası, kalan protein/karbonhidrat/yağ ve altta bugünün kilosu,
// antrenman durumu, su ve seri. Hedef aşılınca renk nötr kalır, dil suçlamaz.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, ProgressBar, Ring, Row, type IconName } from '@/components/ui';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useCelebrate } from '@/lib/celebrate';
import { useDaily } from '@/lib/daily';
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
        ? tx('Dinlenme günü')
        : tx('{0} günü', [tx(program.days[todaysDayIndex(program)].focus)]);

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
          icon={{ ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' }}
          label="Kilo"
          tint={colors.silver}
          value={todayWeight ? `${n(todayWeight.kg)} kg` : tx('Gir')}
          onPress={() => (session ? setWeightOpen(true) : router.push('/auth'))}
        />
        <Tile
          icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }}
          label="Antrenman"
          tint={trainedToday ? colors.success : colors.accentBright}
          value={workoutText}
          onPress={() => router.push(active ? '/workout' : '/training')}
        />
        <Tile
          icon={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }}
          label="Su"
          tint={colors.water}
          fill={water / waterGoal}
          value={`${n((water * GLASS_ML) / 1000)}/${n((waterGoal * GLASS_ML) / 1000)} L`}
          onPress={() => setWater(water + 1)}
          a11y={tx('+1 bardak su')}
        />
        <Tile
          icon={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
          label="Seri"
          tint={colors.gold}
          value={tx('{0} gün', [stats.streak])}
          onPress={() => router.push('/progress')}
        />
      </Row>
      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
    </Card>
  );
}

function Tile({
  icon,
  label,
  value,
  tint,
  fill,
  onPress,
  a11y,
}: {
  icon: IconName;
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
      <Icon name={icon} size={16} color={tint} />
    </View>
  );
  return (
    <PressScale flex onPress={onPress} style={styles.tile} accessibilityLabel={a11y ?? `${tx(label)}: ${value}`}>
      {fill === undefined ? (
        chip
      ) : (
        <Ring value={fill} size={36} stroke={3} color={tint}>
          <Icon name={icon} size={16} color={tint} />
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
  ringSub: { fontFamily: fonts.mono, fontSize: 10.5, color: colors.textDim, marginTop: 2 },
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
  chip: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
  tileValue: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.text },
}));
