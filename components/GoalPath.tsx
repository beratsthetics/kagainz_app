import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useState } from 'react';

import { Text } from '@/components/T';
import { Row } from '@/components/ui';
import { fonts } from '@/constants/theme';
import { locale, tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const H = 64;

// Bugünkü kilodan hedefe giden yol: başı bugün, sonu tahmini tarih.
export function GoalPath({ from, to, weeks }: { from: number; to: number; weeks: number }) {
  const colors = useColors();
  const [w, setW] = useState(0);
  const down = to < from;
  const y0 = down ? 8 : H - 8;
  const y1 = down ? H - 8 : 8;
  const end = new Date();
  end.setDate(end.getDate() + weeks * 7);
  const kg = (v: number) => `${v.toLocaleString(locale())} kg`;
  const label = { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text };
  const sub = { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted };
  return (
    <View style={{ gap: 6 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Line x1={6} y1={y1} x2={w - 6} y2={y1} stroke={colors.border} strokeDasharray="4 6" />
          <Path d={`M6 ${y0} C ${w * 0.35} ${y0 + (y1 - y0) * 0.55}, ${w * 0.6} ${y1}, ${w - 6} ${y1}`} stroke={colors.accent} strokeWidth={3} fill="none" strokeLinecap="round" />
          <Circle cx={6} cy={y0} r={5} fill={colors.text} />
          <Circle cx={w - 6} cy={y1} r={6} fill={colors.accent} />
        </Svg>
      )}
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text raw style={label}>{kg(from)}</Text>
          <Text style={sub}>Bugün</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text raw style={label}>{kg(to)}</Text>
          <Text raw style={sub}>{tx('yaklaşık {0}', [end.toLocaleDateString(locale(), { day: 'numeric', month: 'long', ...(weeks > 40 && { year: 'numeric' }) })])}</Text>
        </View>
      </Row>
    </View>
  );
}
