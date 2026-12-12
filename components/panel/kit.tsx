// Panel bölümlerinin ortak parçaları: başlık + aralık seçici, özet sayı şeridi, yatay çubuk.
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Chip, Row } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useColors } from '@/lib/theme';

export const fmt = (n: number) => n.toLocaleString('tr-TR');
export const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : 0);
export function money(n: number, currency = 'TRY') {
  return n.toLocaleString('tr-TR', { style: 'currency', currency, maximumFractionDigits: n >= 1000 ? 0 : 2 });
}

export function SectionTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const colors = useColors();
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}>
      <View style={{ flexShrink: 1 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.text }}>{title}</Text>
        {sub && <Body muted style={{ fontSize: 13 }}>{sub}</Body>}
      </View>
      {right}
    </Row>
  );
}

export function RangeChips<T extends number>({ ranges, value, onChange, loading }: { ranges: readonly T[]; value: T; onChange: (v: T) => void; loading?: boolean }) {
  const colors = useColors();
  return (
    <Row style={{ gap: spacing.xs, alignItems: 'center' }}>
      {ranges.map((r) => (
        <Chip key={r} label={`${r} gün`} active={value === r} onPress={() => onChange(r)} />
      ))}
      {loading && <ActivityIndicator color={colors.accent} style={{ marginLeft: 6 }} />}
    </Row>
  );
}

// Kartlara bölünmeyen, ayraçlı tek şerit. Bilgisayarda tek satır, telefonda 3'erli.
export function KpiStrip({ items, wide }: { items: [string, string, string][]; wide: boolean }) {
  const colors = useColors();
  const perRow = wide ? items.length : 3;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}>
      {items.map(([label, value, sub], i) => (
        <View
          key={label}
          style={{
            flexGrow: 1,
            flexBasis: `${100 / perRow - 1}%`,
            minWidth: 110,
            padding: spacing.md,
            borderLeftWidth: i % perRow === 0 ? 0 : 1,
            borderTopWidth: i >= perRow ? 1 : 0,
            borderColor: colors.border,
            gap: 2,
          }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{label}</Text>
          <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.text }} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim }}>{sub}</Text>
        </View>
      ))}
    </View>
  );
}

export function Bar({ value, max, color, height = 8 }: { value: number; max: number; color: string; height?: number }) {
  const colors = useColors();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.surfaceHigh, overflow: 'hidden' }}>
      <View style={{ width: `${max > 0 ? Math.max(value > 0 ? 2 : 0, (100 * value) / max) : 0}%`, height: '100%', borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}
