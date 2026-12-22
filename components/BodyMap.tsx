import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { type BodyPart, type Slug } from 'react-native-body-highlighter';
import { bodyBack } from 'react-native-body-highlighter/dist/assets/bodyBack';
import { bodyFront } from 'react-native-body-highlighter/dist/assets/bodyFront';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/T';

import { fonts, spacing } from '@/constants/theme';
import type { Muscle } from '@/lib/exercises';
import { useColors } from '@/lib/theme';

// Ön ve arka anatomik kas haritası (react-native-body-highlighter çizimleri, MIT). Çizimleri kendimiz
// basıyoruz: paketin bileşeni her parçaya dokunma işleyicisi ekliyor, web'de uyarı veriyor.
// Bizim kas adlarımız çizimdeki bölgelere eşlenir; omuz ön tarafta ön/yan, arka tarafta arka/yan omuzdur.
const FRONT: Record<Muscle, Slug | null> = {
  chest: 'chest',
  front_delts: 'deltoids',
  side_delts: 'deltoids',
  rear_delts: null,
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearm',
  abs: 'abs',
  obliques: 'obliques',
  traps: 'trapezius',
  lats: null,
  lower_back: null,
  glutes: null,
  quads: 'quadriceps',
  hamstrings: null,
  adductors: 'adductors',
  calves: 'calves',
};

const BACK: Record<Muscle, Slug | null> = {
  chest: null,
  front_delts: null,
  side_delts: 'deltoids',
  rear_delts: 'deltoids',
  biceps: null,
  triceps: 'triceps',
  forearms: 'forearm',
  abs: null,
  obliques: null,
  traps: 'trapezius',
  lats: 'upper-back',
  lower_back: 'lower-back',
  glutes: 'gluteal',
  quads: null,
  hamstrings: 'hamstring',
  adductors: 'adductors',
  calves: 'calves',
};

export function BodyMap({
  primary = [],
  secondary = [],
  heat,
  height = 260,
  labels = true,
  base,
  stroke,
}: {
  primary?: Muscle[];
  secondary?: Muscle[];
  heat?: Partial<Record<Muscle, number>>;
  height?: number;
  labels?: boolean;
  // Paylaşım kartı gibi kendi renkleri olan yerlerde boş kas ve kenar rengi.
  base?: string;
  stroke?: string;
}) {
  const c = useColors();
  const maxHeat = heat ? Math.max(1, ...Object.values(heat).map((v) => v ?? 0)) : 1;

  // Her bölge için renk: haritada en çok çalışan kası, egzersizde ana kası öne alır.
  function colors(map: Record<Muscle, Slug | null>): Map<Slug, string> {
    const rank = new Map<Slug, number>();
    for (const [m, slug] of Object.entries(map) as [Muscle, Slug | null][]) {
      if (!slug) continue;
      const v = heat ? (heat[m] ?? 0) / maxHeat : primary.includes(m) ? 2 : secondary.includes(m) ? 1 : 0;
      if (v > (rank.get(slug) ?? 0)) rank.set(slug, v);
    }
    return new Map(
      [...rank].map(([slug, v]) => [
        slug,
        // Az çalışan kas mavi, çok çalışan kas turuncu.
        heat ? (v > 0.66 ? c.fat : v > 0.33 ? c.accentBright : c.accent) : v === 2 ? c.accentBright : `${c.accent}AA`,
      ]),
    );
  }

  function figure(parts: BodyPart[], fills: Map<Slug, string>, viewBox: string) {
    return (
      <Svg viewBox={viewBox} width={height / 2} height={height}>
        {parts.flatMap((p) =>
          [...(p.path?.common ?? []), ...(p.path?.left ?? []), ...(p.path?.right ?? [])].map((d) => (
            <Path key={d} d={d} fill={(p.slug && fills.get(p.slug)) || base || c.surfaceHigh} stroke={stroke ?? c.background} strokeWidth={1} />
          )),
        )}
      </Svg>
    );
  }

  const label = (text: string) =>
    labels && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: c.textMuted }}>{text}</Text>;

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
      <View style={{ alignItems: 'center' }}>
        {figure(bodyFront, colors(FRONT), '0 0 724 1448')}
        {label('Ön')}
      </View>
      <View style={{ alignItems: 'center' }}>
        {figure(bodyBack, colors(BACK), '724 0 724 1448')}
        {label('Arka')}
      </View>
    </View>
  );
}

// Ana kasın arkadan göründüğü hareketlerde tek figür arka yüzü gösterir.
const BACK_FIRST: Muscle[] = ['rear_delts', 'triceps', 'traps', 'lats', 'lower_back', 'glutes', 'hamstrings', 'calves'];
const LOWER: Muscle[] = ['glutes', 'quads', 'hamstrings', 'adductors', 'calves'];

const paths = (p: BodyPart) => [...(p.path?.common ?? []), ...(p.path?.left ?? []), ...(p.path?.right ?? [])];

// Videosu olmayan hareketin görseli: çalışan kaslar parlar. Küçük boyda ilgili gövde yarısına yakınlaşır;
// büyük boyda ön ve arka yan yana durur ve ana kas nabız gibi atar.
export function MuscleFigure({ primary, secondary = [], size }: { primary: Muscle[]; secondary?: Muscle[]; size: number }) {
  const c = useColors();
  const big = size >= 160;
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!big) return;
    let loop: Animated.CompositeAnimation | null = null;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || gone) return;
      const step = (toValue: number) => Animated.timing(pulse, { toValue, duration: 900, useNativeDriver: Platform.OS !== 'web' });
      loop = Animated.loop(Animated.sequence([step(0.6), step(1)]));
      loop.start();
    });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [big, pulse]);

  const back = BACK_FIRST.includes(primary[0]);
  const lower = LOWER.includes(primary[0]);
  const height = big ? size : size * 0.94;

  function figure(isBack: boolean) {
    const map = isBack ? BACK : FRONT;
    const main = new Set(primary.map((m) => map[m]));
    const help = new Set(secondary.map((m) => map[m]));
    const parts = isBack ? bodyBack : bodyFront;
    const x = isBack ? 724 : 0;
    const viewBox = big ? `${x} 0 724 1448` : `${x + 62} ${lower ? 660 : 180} 600 ${lower ? 720 : 600}`;
    const width = big ? height / 2 : height;
    return (
      <View style={{ width, height }}>
        <Svg viewBox={viewBox} width={width} height={height}>
          {parts.flatMap((p) =>
            paths(p).map((d) => (
              <Path key={d} d={d} fill={p.slug && help.has(p.slug) ? `${c.accent}88` : c.surfaceHigh} stroke={c.textDim} strokeOpacity={0.35} strokeWidth={big ? 2 : 4} />
            )),
          )}
        </Svg>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity: pulse }}>
          <Svg viewBox={viewBox} width={width} height={height}>
            {parts
              .filter((p) => p.slug && main.has(p.slug))
              .flatMap((p) =>
                paths(p).map((d) => (
                  // Geniş yarı saydam kenar kasın çevresinde ışıma verir.
                  <Path key={d} d={d} fill={c.accentBright} stroke={c.accentBright} strokeOpacity={0.3} strokeWidth={big ? 16 : 10} strokeLinejoin="round" />
                )),
              )}
          </Svg>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, width: big ? undefined : size, height: size, overflow: 'hidden' }}>
      {big ? (
        <>
          {figure(false)}
          {figure(true)}
        </>
      ) : (
        figure(back)
      )}
    </View>
  );
}
