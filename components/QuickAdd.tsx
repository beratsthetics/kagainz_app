import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Emoji } from '@/components/Emoji';
import { Button, PressScale, ProgressBar, Row, Sheet, Stepper, tap } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { MEALS, mealForNow, useDaily } from '@/lib/daily';
import { GLASS_ML } from '@/lib/goals';
import { locale, tx } from '@/lib/i18n';
import { makeStyles, useColors } from '@/lib/theme';
import { useStartWorkout } from '@/lib/startWorkout';
import { useWorkouts } from '@/lib/workouts';
import { useWeights } from '@/components/WeightSheet';

type Tile = { key: string; emoji: string; label: string; sub: string; color: string; fill?: number; onPress: () => void };

// Alt menünün ortasındaki + düğmesinin açtığı pencere: günlük kayıtların hepsi tek dokunuş uzakta.
export function QuickAdd({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { session } = useAuth();
  const { water, waterGoal, setWater } = useDaily();
  const liters = (glasses: number) => ((glasses * GLASS_ML) / 1000).toLocaleString(locale());
  const { active } = useWorkouts();
  const startWorkout = useStartWorkout();
  const { today: todayWeight, prefill, save } = useWeights();
  const [weightOpen, setWeightOpen] = useState(false);
  const [weight, setWeight] = useState(prefill);

  function go(path: Parameters<typeof router.push>[0]) {
    onClose();
    if (session) router.push(path);
    // iOS kapanan pencerenin üstüne yenisini açamaz: hesap penceresi bu kapandıktan sonra gelir.
    else setTimeout(() => askAccount(), 400);
  }

  const tiles: Tile[] = [
    {
      key: 'meal',
      emoji: '🍽',
      label: 'Öğün',
      sub: tx('{0} öğünü', [tx(MEALS[mealForNow()].label)]),
      color: colors.fat,
      onPress: () => go({ pathname: '/macros', params: { meal: mealForNow() } }),
    },
    {
      key: 'set',
      emoji: '🏋',
      label: active ? 'Antrenmana devam' : 'Antrenman',
      sub: active ? tx('Kaldığın yerden') : tx('Programı başlat'),
      color: colors.accentBright,
      onPress: () => {
        onClose();
        startWorkout();
      },
    },
    {
      key: 'water',
      emoji: '💧',
      label: tx('Su ekle +{0} ml', [GLASS_ML]),
      sub: `${liters(water)} / ${liters(waterGoal)} L`,
      fill: water / waterGoal,
      color: colors.water,
      onPress: () => {
        tap();
        setWater(water + 1);
      },
    },
    {
      key: 'weight',
      emoji: '⚖',
      label: 'Kilo',
      sub: todayWeight ? `${todayWeight.kg.toLocaleString(locale())} kg` : tx('Bugün girilmedi'),
      color: colors.silver,
      onPress: () => {
        if (!session) return go('/macros');
        setWeight(prefill);
        setWeightOpen((o) => !o);
      },
    },
  ];

  return (
    <Sheet visible={visible} onClose={onClose} title="Hızlı kayıt">
      <View style={styles.grid}>
        {tiles.map((t) => (
          <PressScale
            key={t.key}
            onPress={t.onPress}
            accessibilityLabel={`${tx(t.label)}, ${t.sub}`}
            style={[styles.tile, { backgroundColor: `${t.color}14` }, t.key === 'weight' && weightOpen && { borderColor: t.color }]}>
            <View style={[styles.emoji, { backgroundColor: `${t.color}24` }]}>
              <Emoji char={t.emoji} size={30} />
            </View>
            <View style={{ gap: 2 }}>
              <Text raw numberOfLines={1} style={styles.tileText}>
                {tx(t.label)}
              </Text>
              <Text raw numberOfLines={1} style={styles.tileSub}>
                {t.sub}
              </Text>
            </View>
            {t.fill !== undefined && <ProgressBar value={t.fill} color={t.color} height={4} />}
          </PressScale>
        ))}
      </View>
      {weightOpen && (
        <Row gap={spacing.sm}>
          <View style={{ flex: 1 }}>
            <Stepper value={weight} onChange={setWeight} step={0.1} min={30} max={300} suffix="kg" />
          </View>
          <Button
            title="Kaydet"
            onPress={() => {
              save(weight);
              setWeightOpen(false);
            }}
          />
        </Row>
      )}
      {todayWeight && !weightOpen ? (
        <Text style={styles.note}>
          {tx('Bugünkü kilon kaydedildi: {0} kg', [todayWeight.kg.toLocaleString(locale())])}
        </Text>
      ) : null}
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // 2x2 kart: solda 3D ikon, altında başlık ve o anki durum (öğün adı, litre, kilo).
  tile: {
    width: '47%',
    flexGrow: 1,
    minHeight: 132,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  emoji: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  tileSub: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted },
  note: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, textAlign: 'center' },
}));
