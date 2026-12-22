import { View } from 'react-native';

import { Text } from '@/components/T';
import { PressScale, Ring } from '@/components/ui';
import { fonts, radius } from '@/constants/theme';
import { totalOf } from '@/lib/daily';
import { locale } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

import type { LoggedDay } from './useWeekLog';

// Son 7 gün: her günün halkası o gün hedefin ne kadarının yendiğini gösterir. Güne dokununca günlüğü açılır,
// unutulan öğün sonradan girilebilir.
export function DayStrip({ days, selected, goal, onSelect }: { days: LoggedDay[]; selected: string; goal: number; onSelect: (day: string) => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 4, minHeight: 64 }}>
      {days.map((d) => {
        const on = d.day === selected;
        return (
          <PressScale
            key={d.day}
            flex
            accessibilityLabel={d.date.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}
            onPress={() => onSelect(d.day)}
            style={{
              alignItems: 'center',
              gap: 4,
              paddingVertical: 8,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: on ? colors.borderStrong : 'transparent',
              backgroundColor: on ? colors.surfaceAlt : 'transparent',
            }}>
            <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: on ? colors.text : colors.textDim }}>
              {d.date.toLocaleDateString(locale(), { weekday: 'short' })}
            </Text>
            <Ring value={totalOf(d.entries).kcal / goal} size={34} stroke={3}>
              <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: on ? colors.text : colors.textMuted }}>
                {String(d.date.getDate())}
              </Text>
            </Ring>
          </PressScale>
        );
      })}
    </View>
  );
}
