// Bugün ekranının özeti. Üstte beslenme kartı: kalan kalori halkası, kalan makrolar ve yemek yazma satırı.
// Altta iki canlı kutu: kilo (son tartıların çizgisi) ve su (bardak gibi dolar). Hedef aşılınca renk
// nötr kalır, dil suçlamaz.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { AddFoodSheet } from '@/components/AddFoodSheet';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Card, Icon, PressScale, ProgressBar, Ring, Row, tap } from '@/components/ui';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { useCelebrate } from '@/lib/celebrate';
import { mealForNow, useDaily } from '@/lib/daily';
import { GLASS_ML, remaining } from '@/lib/goals';
import { locale, tx } from '@/lib/i18n';
import { isTrainingDay } from '@/lib/program';
import { dayKey, useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { sparkline } from '@/lib/weight';
import { doneSets, useWorkouts } from '@/lib/workouts';

const n = (v: number) => v.toLocaleString(locale());

export function TodaySummary() {
  const colors = useColors();
  const styles = useStyles();
  const celebrate = useCelebrate();
  const { session } = useAuth();
  const { totals, goals, water, waterGoal } = useDaily();
  const { history, active, program } = useWorkouts();
  const [foodOpen, setFoodOpen] = useState(false);
  const [celebrated, setCelebrated] = useStored<string>('rings-done', '');
  const today = dayKey();

  const kcal = remaining(totals.kcal, goals.kcal);
  const trainedToday = history.some((s) => s.endedAt && dayKey(new Date(s.endedAt)) === today);
  const restDay = !isTrainingDay(program);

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
    <View style={{ gap: spacing.sm + 4 }}>
      <Card>
        <PressScale onPress={() => router.push('/macros')} accessibilityLabel={tx('Beslenmeye git')}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={styles.head}>Beslenme</Text>
            <Row gap={2}>
              <Text raw style={styles.headSide}>
                {tx('{0} / {1} kcal', [n(Math.round(totals.kcal)), n(goals.kcal)])}
              </Text>
              <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textMuted} />
            </Row>
          </Row>
          <Row gap={spacing.md + 2} style={{ alignItems: 'center' }}>
            <Ring value={totals.kcal / goals.kcal} size={128} stroke={13} color={colors.textMuted} gradient={kcal.over ? undefined : [colors.accent, colors.water]}>
              <Text raw maxFontSizeMultiplier={1.1} style={styles.big}>
                {n(kcal.over ? kcal.over : kcal.left)}
              </Text>
              <Text maxFontSizeMultiplier={1.1} style={styles.small}>{kcal.over ? 'kcal fazla' : 'kcal kaldı'}</Text>
            </Ring>
            <View style={{ flex: 1, gap: 12 }}>
              {macros.map((m) => {
                const r = remaining(m.eaten, m.goal);
                return (
                  <View key={m.label} style={{ gap: 5 }}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' }}>
                      <Text numberOfLines={1} style={styles.macroLabel}>{m.label}</Text>
                      <Text raw numberOfLines={1} style={styles.macroValue}>
                        {r.over ? tx('+{0} g', [r.over]) : tx('{0} g kaldı', [r.left])}
                      </Text>
                    </Row>
                    <ProgressBar value={m.eaten / m.goal} color={r.over ? colors.textMuted : m.color} height={7} />
                  </View>
                );
              })}
            </View>
          </Row>
        </PressScale>
        {/* Öğün eklemenin iki yolu tek satırda: yazmak ve barkod (bu saatin öğününe eklenir). */}
        <Row gap={spacing.sm}>
          <PressScale
            flex
            accessibilityLabel={tx('Yazarak ekle')}
            onPress={() => (session ? setFoodOpen(true) : askAccount('macros'))}
            style={styles.write}>
            <View style={styles.writeIcon}>
              <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} color={colors.accentBright} />
            </View>
            <Text numberOfLines={1} style={styles.writeText}>Ne yedin?</Text>
          </PressScale>
          <PressScale
            accessibilityLabel={tx('Barkod okut')}
            onPress={() => (session ? router.push({ pathname: '/food/scan', params: { meal: mealForNow() } }) : askAccount('macros'))}
            style={styles.scan}>
            <Icon name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }} size={20} color={colors.text} />
            <Text style={styles.scanText}>Barkod</Text>
          </PressScale>
        </Row>
        {/* Antrenman bittiyse paylaşma düğmesi zaten üstteki kartta. */}
        {session && kcal.left === 0 && !trainedToday && (
          <PressScale onPress={() => router.push({ pathname: '/share', params: { kind: 'day' } })} style={styles.share}>
            <Text style={styles.shareText}>Günü hikâyede paylaş</Text>
          </PressScale>
        )}
        <AddFoodSheet visible={foodOpen} onClose={() => setFoodOpen(false)} />
      </Card>

      <Row gap={spacing.sm + 4} style={{ alignItems: 'stretch' }}>
        <WeightTile />
        <WaterTile />
      </Row>
    </View>
  );
}

// Kilo: son tartı ve son 14 tartının çizgisi. Dokununca tartı penceresi açılır.
function WeightTile() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { weights, today: todayWeight, last } = useWeights();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const daysSince = last ? Math.round((new Date(`${dayKey()}T12:00:00`).getTime() - new Date(`${last.day}T12:00:00`).getTime()) / 86400000) : 0;
  const note = todayWeight ? tx('Bugün girildi') : last ? tx('{0} gün önce · güncelle', [daysSince]) : tx('İlk tartını ekle');
  const recent = weights.slice(-14).map((w) => w.kg);
  const line = size.w > 0 ? sparkline(recent, size.w, size.h, 6) : null;
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <>
      <PressScale
        flex
        onPress={() => (session ? setOpen(true) : askAccount())}
        accessibilityLabel={[tx('Kilo'), last ? `${n(last.kg)} kg` : null, note].filter(Boolean).join(', ')}
        style={styles.tile}>
        <Row gap={6}>
          <Emoji char="⚖" size={26} />
          <Text style={styles.tileLabel}>Kilo</Text>
        </Row>
        <View>
          {last ? (
            <Text raw numberOfLines={1} style={styles.tileValue}>
              {n(last.kg)}
              <Text raw style={styles.tileUnit}> kg</Text>
            </Text>
          ) : (
            <Text style={[styles.tileCall, { color: colors.accentBright }]}>+ Kilo gir</Text>
          )}
          <Text raw numberOfLines={1} style={[styles.tileNote, !!last && !todayWeight && { color: colors.accentBright }]}>
            {note}
          </Text>
        </View>
        <View style={styles.chart} onLayout={onLayout}>
          {/* Tek tartıda çizgi yoktur: başlangıç noktası ve önündeki kesik yol görünür. */}
          {!line && last && size.w > 0 && (
            <Svg width={size.w} height={size.h}>
              <Path d={`M 18 ${size.h / 2} L ${size.w} ${size.h / 2}`} stroke={colors.borderStrong} strokeWidth={2} strokeDasharray="4 6" />
              <Circle cx={18} cy={size.h / 2} r={4} fill={colors.text} />
            </Svg>
          )}
          {line && (
            <Svg width={size.w} height={size.h}>
              <Defs>
                <LinearGradient id="kilo" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.silver} stopOpacity={0.28} />
                  <Stop offset="1" stopColor={colors.silver} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Path d={`${line.path} L ${line.end.x} ${size.h} L 0 ${size.h} Z`} fill="url(#kilo)" />
              <Path d={line.path} stroke={colors.silver} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              <Circle cx={line.end.x} cy={line.end.y} r={4} fill={colors.text} />
            </Svg>
          )}
        </View>
      </PressScale>
      <WeightSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

// Su: kutunun kendisi bardaktır, içilen kadar dolar. Eksi düğmesi son bardağı geri alır.
function WaterTile() {
  const styles = useStyles();
  const colors = useColors();
  const { water, waterGoal, setWater } = useDaily();
  const liters = (glasses: number) => n((glasses * GLASS_ML) / 1000);
  const level = Math.min(1, water / waterGoal);
  const height = useSharedValue(level);
  const sway = useSharedValue(0);

  useEffect(() => {
    height.set(withTiming(level, { duration: 650 }));
  }, [level, height]);

  function change(by: number) {
    tap();
    setWater(water + by);
    // Bardak eklenince yüzey bir kez çalkalanır.
    sway.set(withSequence(withTiming(-28, { duration: 260 }), withTiming(16, { duration: 320 }), withTiming(0, { duration: 380 })));
  }

  const fill = useAnimatedStyle(() => ({ height: `${height.get() * 100}%`, opacity: height.get() > 0.01 ? 1 : 0 }));
  const wave = useAnimatedStyle(() => ({ transform: [{ translateX: sway.get() }] }));

  return (
    <View style={[styles.tile, { flex: 1 }]} accessibilityLabel={tx('Su: {0} / {1} litre', [liters(water), liters(waterGoal)])}>
      <Animated.View pointerEvents="none" style={[styles.water, fill]}>
        <Animated.View style={[styles.wave, wave]}>
          <Svg width="100%" height={12} viewBox="0 0 240 12" preserveAspectRatio="none">
            <Path d="M0 6 Q 20 0 40 6 T 80 6 T 120 6 T 160 6 T 200 6 T 240 6 V 12 H 0 Z" fill={colors.water} fillOpacity={0.24} />
          </Svg>
        </Animated.View>
        <View style={{ flex: 1, backgroundColor: colors.water, opacity: 0.24 }} />
      </Animated.View>
      <Row gap={6}>
        <Emoji char="💧" size={26} />
        <Text style={styles.tileLabel}>Su</Text>
        {level >= 1 && <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={18} color={colors.success} />}
      </Row>
      <View>
        <Text raw numberOfLines={1} style={styles.tileValue}>
          {liters(water)}
          <Text raw style={[styles.tileUnit, { color: colors.text }]}> L</Text>
        </Text>
        <Text raw numberOfLines={1} style={[styles.tileNote, { color: colors.text }]}>
          {tx('Hedef {0} L', [liters(waterGoal)])}
        </Text>
      </View>
      <Row gap={spacing.sm} style={{ marginTop: 'auto' }}>
        <PressScale accessibilityLabel={tx('Son bardağı geri al')} disabled={water === 0} onPress={() => change(-1)} style={[styles.minus, water === 0 && { opacity: 0.4 }]}>
          <Icon name={{ ios: 'minus', android: 'remove', web: 'remove' }} size={18} color={colors.text} />
        </PressScale>
        <PressScale flex onPress={() => change(1)} style={styles.plus}>
          <Text raw numberOfLines={1} style={styles.plusText}>
            {tx('+{0} ml', [GLASS_ML])}
          </Text>
        </PressScale>
      </Row>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  head: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  headSide: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  big: { fontFamily: fonts.display, fontSize: 34, lineHeight: 45, marginBottom: -4, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  macroLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  macroValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  write: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
  },
  writeIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  writeText: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.textMuted },
  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
  },
  share: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  shareText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentBright },
  scanText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  tile: {
    flexGrow: 1,
    minHeight: 158,
    gap: 6,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  tileLabel: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  tileValue: { fontFamily: fonts.display, fontSize: 28, lineHeight: 39, color: colors.text },
  tileUnit: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  tileCall: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 34 },
  tileNote: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  chart: { flex: 1, minHeight: 34, marginHorizontal: -14, marginBottom: -14 },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  wave: { position: 'absolute', left: -40, right: -40, top: -12, height: 12 },
  minus: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  plus: { minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  plusText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
}));
