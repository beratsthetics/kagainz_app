import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Icon, PressScale, ProgressBar, Row } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { GLASS_ML } from '@/lib/goals';
import { useDaily } from '@/lib/daily';
import { useProgress } from '@/lib/progress';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

export function StreakPill() {
  const colors = useColors();
  const { stats } = useProgress();
  const on = stats.streak > 0;
  return (
    <PressScale
      onPress={() => router.push('/badges')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.border,
      }}>
      <Text style={{ fontSize: 12 }}>🔥</Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: on ? colors.text : colors.textMuted }}>{tx('{0} gün', [stats.streak])}</Text>
    </PressScale>
  );
}

// Bardak bardak su takibi.
export function WaterTracker() {
  const colors = useColors();
  const { water, waterGoal, setWater } = useDaily();
  const glasses = Math.max(waterGoal, water);
  // Bardaklar ve + düğmesi tek satıra sığsın diye bardak genişliği satıra göre küçülür.
  const [rowWidth, setRowWidth] = useState(0);
  const glassWidth = rowWidth ? Math.max(18, Math.min(26, Math.floor((rowWidth - 34 - 6 * glasses) / glasses))) : 26;
  return (
    <View style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <Icon name={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }} size={16} color={colors.water} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>Su</Text>
        </Row>
        <Text style={{ fontFamily: fonts.mono, fontSize: 12.5, color: colors.textMuted }}>
          <Text style={{ color: colors.text }}>{((water * GLASS_ML) / 1000).toLocaleString(locale())} L</Text> /{' '}
          {((waterGoal * GLASS_ML) / 1000).toLocaleString(locale())} L
        </Text>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
        {Array.from({ length: glasses }, (_, i) => {
          const full = i < water;
          return (
            <PressScale
              key={i}
              onPress={() => setWater(full && i === water - 1 ? i : i + 1)}
              style={{
                width: glassWidth,
                height: 34,
                borderRadius: 7,
                borderWidth: 1.5,
                borderColor: full ? colors.water : colors.borderStrong,
                backgroundColor: full ? `${colors.water}33` : 'transparent',
                justifyContent: 'flex-end',
                overflow: 'hidden',
              }}>
              {full && <View style={{ height: '70%', backgroundColor: colors.water, opacity: 0.85 }} />}
            </PressScale>
          );
        })}
        <PressScale accessibilityLabel="Ekle"
          onPress={() => setWater(water + 1)}
          style={{
            width: 34,
            height: 34,
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.water} />
        </PressScale>
      </View>
      <ProgressBar value={water / waterGoal} color={colors.water} height={4} />
    </View>
  );
}

export function MacroBar({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>
          {label}
        </Text>
        <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.text }}>
          {Math.round(value)}
          <Text style={{ color: colors.textDim }}>/{goal}g</Text>
        </Text>
      </Row>
      <ProgressBar value={value / goal} color={color} height={5} />
    </View>
  );
}

// Makrolar kısaltmasız yazılır (P/K/Y herkes için anlaşılır değil): renkli nokta + ad + gram.
export function MacroLine({ p, c, f }: { p: number; c: number; f: number }) {
  const colors = useColors();
  const items = [
    { label: 'Protein', value: p, color: colors.protein },
    { label: 'Karbonhidrat', value: c, color: colors.carb },
    { label: 'Yağ', value: f, color: colors.fat },
  ];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2, marginTop: 3 }}>
      {items.map((m) => (
        <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: m.color }} />
          <Text style={{ fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted }}>
            {tx(m.label)} <Text style={{ fontFamily: fonts.bodyBold, color: colors.text }}>{Math.round(m.value)} g</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}
