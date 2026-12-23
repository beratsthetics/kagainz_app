import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { PressScale, ProgressBar, Row } from '@/components/ui';
import { fonts } from '@/constants/theme';
import { useProgress } from '@/lib/progress';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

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
          <Text style={{ color: colors.textDim }}>/{goal} g</Text>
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
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
            {tx(m.label)} <Text style={{ fontFamily: fonts.bodyBold, color: colors.text }}>{Math.round(m.value)} g</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}
