import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, Label, PressScale, ProgressBar, Ring, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { locale, tx } from '@/lib/i18n';
import type { Macros } from '@/lib/macros';
import { useColors } from '@/lib/theme';

// Günün özeti: büyük sayı "ne kadar kaldı" der; makrolar da kalanı söyler. Aşımda uyarı rengi yok.
export function Summary({ totals, goals, past }: { totals: Macros; goals: Macros; past: boolean }) {
  const colors = useColors();
  const n = (v: number) => Math.round(v).toLocaleString(locale());
  const left = goals.kcal - totals.kcal;
  const rows = [
    { label: 'Protein', eaten: totals.protein, goal: goals.protein, color: colors.protein },
    { label: 'Karbonhidrat', eaten: totals.carb, goal: goals.carb, color: colors.carb },
    { label: 'Yağ', eaten: totals.fat, goal: goals.fat, color: colors.fat },
  ];
  return (
    <Card glow>
      <Row gap={spacing.md}>
        <Ring value={totals.kcal / goals.kcal} size={124} stroke={10}>
          <Text raw style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 39, color: colors.text }}>
            {past ? n(totals.kcal) : left < 0 ? `+${n(-left)}` : n(left)}
          </Text>
          <Label>{past ? 'kcal yendi' : left < 0 ? 'hedefin üstü' : 'kcal kaldı'}</Label>
        </Ring>
        <View style={{ flex: 1, gap: 12 }}>
          {rows.map((r) => {
            const rest = Math.round(r.goal - r.eaten);
            return (
              <View key={r.label} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between', gap: 4 }}>
                  <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, flexShrink: 1 }}>
                    {r.label}
                  </Text>
                  <Text raw numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text }}>
                    {past ? `${n(r.eaten)} g` : rest < 0 ? tx('+{0} g', [-rest]) : tx('{0} g kaldı', [rest])}
                  </Text>
                </Row>
                <ProgressBar value={r.eaten / r.goal} color={r.color} height={5} />
              </View>
            );
          })}
        </View>
      </Row>
      <PressScale
        onPress={() => router.push('/goals')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
          {tx('Yenen {0} · Hedef {1} kcal, {2} g protein', [n(totals.kcal), n(goals.kcal), goals.protein])}
        </Text>
        <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textDim} />
      </PressScale>
    </Card>
  );
}
