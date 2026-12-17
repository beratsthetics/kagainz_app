import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/T';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

import { fonts } from '@/constants/theme';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

// Tek serili, sade grafikler: ince işaretler, silik ızgara, dokununca değer. Tek seri olduğu için
// lejant yok; başlığı ekran söyler.

export function BarChart({
  values,
  labels,
  titles,
  emptyLabel,
  goal,
  color,
  height = 150,
  unit = '',
  format = (v: number) => Math.round(v).toLocaleString(locale()),
}: {
  values: number[];
  labels: string[];
  /** Üstte seçili gün için uzun ad (ör. "Pazar, 13 Ara"); yoksa labels kullanılır. */
  titles?: string[];
  /** Verilirse 0 olan gün için sayı yerine bu yazı gösterilir (ör. "Kayıt yok"). */
  emptyLabel?: string;
  goal?: number;
  color?: string;
  height?: number;
  unit?: string;
  format?: (v: number) => string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, goal ?? 0, ...values) * 1.1;
  const plotH = height - 22;
  const slot = width / Math.max(1, values.length);
  const barW = Math.min(28, slot * 0.56);
  const y = (v: number) => plotH - (v / max) * plotH;
  const barColor = color ?? c.accent;
  // Aralık 30 günden 7 güne inince eski seçim dizinin dışında kalmasın.
  const active = selected != null && selected < values.length ? selected : values.length - 1;
  // 30 günlük grafikte her gün yazılınca sayılar üst üste biner; bugünden geriye birkaç günde bir ve seçili gün yazılır.
  const step = Math.max(1, Math.ceil((labels.length * 22) / Math.max(1, width)));
  const showLabel = (i: number) => i === active || ((labels.length - 1 - i) % step === 0 && Math.abs(i - active) >= step);

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8, minHeight: 22 }}>
        {values.length && ((values[active] ?? 0) > 0 || !emptyLabel) ? (
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: c.text }}>
            {`${format(values[active] ?? 0)}${unit ? ` ${tx(unit)}` : ''}`}
          </Text>
        ) : (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: c.textMuted }}>{values.length ? (emptyLabel ?? '') : '—'}</Text>
        )}
        <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: c.textMuted }}>{(titles ?? labels)[active]}</Text>
      </View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {[0.5, 1].map((f) => (
              <Line key={f} x1={0} x2={width} y1={y(max * f / 1.1)} y2={y(max * f / 1.1)} stroke={c.border} strokeWidth={1} />
            ))}
            <Line x1={0} x2={width} y1={plotH} y2={plotH} stroke={c.borderStrong} strokeWidth={1} />
            {goal != null && goal > 0 && (
              <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
            )}
            {values.map((v, i) => {
              const h = Math.max(v > 0 ? 3 : 0, plotH - y(v));
              const x = i * slot + (slot - barW) / 2;
              const r = Math.min(4, barW / 2, h);
              // Üst köşeleri 4px yuvarlak, taban düz.
              const d = `M${x},${plotH} L${x},${plotH - h + r} Q${x},${plotH - h} ${x + r},${plotH - h} L${x + barW - r},${plotH - h} Q${x + barW},${plotH - h} ${x + barW},${plotH - h + r} L${x + barW},${plotH} Z`;
              return <Path key={i} d={d} fill={barColor} opacity={i === active ? 1 : 0.55} />;
            })}
          </Svg>
        )}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
          {values.map((_, i) => (
            <Pressable key={i} style={{ flex: 1 }} onPress={() => setSelected(i)} />
          ))}
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 14 }}>
          {labels.map((l, i) =>
            showLabel(i) ? (
              <Text
                key={i}
                numberOfLines={1}
                style={{
                  position: 'absolute',
                  // "26 Kas" gibi etiketler 32 px'e sığmıyordu; kenarlarda taşmasın diye sınırlandı.
                  left: Math.max(0, Math.min(i * slot + slot / 2 - 22, width - 44)),
                  width: 44,
                  textAlign: 'center',
                  fontFamily: fonts.bodyBold,
                  fontSize: 10,
                  color: i === active ? c.text : c.textDim,
                }}>
                {l}
              </Text>
            ) : null,
          )}
        </View>
      </View>
    </View>
  );
}

export function LineChart({
  values,
  labels,
  color,
  trend,
  height = 150,
  unit = '',
  format = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 }),
}: {
  values: number[];
  labels: string[];
  color?: string;
  // Verilirse kalın çizgi trendi çizer, ham değerler soluk nokta olarak kalır.
  trend?: number[];
  height?: number;
  unit?: string;
  format?: (v: number) => string;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const lineColor = color ?? c.accentBright;
  const all = trend ? [...values, ...trend] : values;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const pad = Math.max(0.5, (max - min) * 0.2);
  const lo = min - pad;
  const hi = max + pad;
  const plotH = height - 22;
  const px = 8;
  const x = (i: number) => px + (values.length < 2 ? (width - 2 * px) / 2 : (i * (width - 2 * px)) / (values.length - 1));
  const y = (v: number) => 6 + (1 - (v - lo) / (hi - lo)) * (plotH - 12);
  // Veri kısalınca (ör. tartı silindi) eski seçim dizinin dışında kalıp format(undefined) ile çökmesin.
  const active = selected != null && selected < values.length ? selected : values.length - 1;
  const line = trend ?? values;
  const d = line.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const area = line.length > 1 ? `${d} L${x(line.length - 1)},${plotH} L${x(0)},${plotH} Z` : '';
  // Çizginin uzunluğu: soldan sağa çizilerek açılma animasyonu için.
  const length = line.reduce((n, v, i) => (i ? n + Math.hypot(x(i) - x(i - 1), y(v) - y(line[i - 1])) : 0), 0);
  const reduced = useReducedMotion();
  const draw = useSharedValue(reduced ? 1 : 0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!width || reduced) return;
    draw.value = 0;
    draw.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    pulse.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1);
  }, [width, values.length, reduced, draw, pulse]);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value) }));
  const areaProps = useAnimatedProps(() => ({ opacity: draw.value }));
  const haloProps = useAnimatedProps(() => ({ r: 6 + pulse.value * 10, opacity: 0.45 * (1 - pulse.value) }));
  const gid = `lc-${lineColor.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8, minHeight: 22 }}>
        <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: c.text }}>
          {values.length ? `${format(line[active])}${unit ? ` ${unit}` : ''}` : '—'}
        </Text>
        <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: c.textMuted }}>{labels[active]}</Text>
        {trend && values.length > 0 && (
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: c.textDim }}>
            {tx('ortalama · tartı {0} {1}', [format(values[active]), unit])}
          </Text>
        )}
      </View>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && values.length > 0 && (
          <Svg width={width} height={height}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={0} x2={width} y1={6 + f * (plotH - 12)} y2={6 + f * (plotH - 12)} stroke={c.border} strokeWidth={1} />
            ))}
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={lineColor} stopOpacity={0.28} />
                <Stop offset="1" stopColor={lineColor} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {area ? <APath d={area} fill={`url(#${gid})`} animatedProps={areaProps} /> : null}
            <Line x1={x(active)} x2={x(active)} y1={0} y2={plotH} stroke={lineColor} strokeOpacity={0.35} strokeWidth={1} strokeDasharray="3 4" />
            <APath
              d={d}
              stroke={lineColor}
              strokeWidth={2.5}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={`${length} ${length}`}
              animatedProps={lineProps}
            />
            {values.map((v, i) =>
              trend ? (
                <Circle key={i} cx={x(i)} cy={y(v)} r={i === active ? 4 : 2.5} fill={c.textDim} opacity={0.6} />
              ) : (
                <Circle key={i} cx={x(i)} cy={y(v)} r={i === active ? 5 : 3} fill={lineColor} stroke={c.surface} strokeWidth={2} />
              ),
            )}
            {/* Seçili/son nokta: nabız gibi atan hale + beyaz çerçeveli nokta. */}
            <ACircle cx={x(active)} cy={y(line[active])} fill={lineColor} animatedProps={haloProps} />
            <Circle cx={x(active)} cy={y(line[active])} r={6} fill={lineColor} stroke={c.text} strokeWidth={2} />
            <Rect x={0} y={plotH} width={width} height={1} fill={c.borderStrong} />
          </Svg>
        )}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
          {values.map((_, i) => (
            <Pressable key={i} style={{ flex: 1 }} onPress={() => setSelected(i)} />
          ))}
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, color: c.textDim }}>{labels[0]}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, color: c.textDim }}>{labels[labels.length - 1]}</Text>
        </View>
      </View>
    </View>
  );
}
