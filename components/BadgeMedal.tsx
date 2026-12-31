import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Emoji } from '@/components/Emoji';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/T';
import { fonts, radius as radii, readable, tierColors } from '@/constants/theme';
import { BADGE_ART, LEVEL_ART } from '@/lib/badgeArt';
import type { Badge } from '@/lib/progress';
import { tx } from '@/lib/i18n';
import { bandOf, LEVEL_BANDS, levelOf, type LevelBand } from '@/lib/levels';
import { useColors } from '@/lib/theme';
import type { Tier } from '@/lib/tiers';

type Ring = readonly [string, string, ...string[]];

// Madalya efektleri artan sırada: shine parıltı geçer, spin halka döner ve dalga yayar, royal kıvılcım da ekler.
export type MedalFx = 'none' | 'shine' | 'spin' | 'royal';

export const TIER_FX: Record<Tier, MedalFx> = { free: 'none', pro: 'shine', plus: 'spin', max: 'royal' };

function bandRing(band: LevelBand): Ring {
  return (band.flow as unknown as Ring) ?? band.frame ?? [band.color, band.color + '88'];
}

export function Medal({ ring, fx, size = 52, dim, delay = 0, children }: { ring: Ring; fx: MedalFx; size?: number; dim?: boolean; delay?: number; children: ReactNode }) {
  const colors = useColors();
  const round = { width: size, height: size, borderRadius: size / 2 };
  const edge = Math.max(2.5, size * 0.065);
  const spins = !dim && (fx === 'spin' || fx === 'royal');
  return (
    <View style={round}>
      {spins && <Halo size={size} color={ring[0]} delay={delay} />}
      <View style={[round, { overflow: 'hidden' }]}>
        {dim ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.border }]} />
        ) : spins ? (
          <Spin width={size} height={size} ring={ring} duration={3600} />
        ) : (
          <LinearGradient colors={ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        )}
        <View style={[styles.face, { top: edge, left: edge, right: edge, bottom: edge, borderRadius: size / 2, backgroundColor: colors.surfaceHigh }]}>
          <View style={{ opacity: dim ? 0.3 : 1 }}>{children}</View>
          {!dim && fx !== 'none' && <Shine size={size} delay={delay} />}
        </View>
      </View>
      {!dim && fx === 'royal' && <Sparkles size={size} color={ring[ring.length - 1]} delay={delay} />}
    </View>
  );
}

// Dönen renk geçişi: kutunun köşegeninden büyük bir degrade, kutunun arkasında döner.
function Spin({ width, height, ring, duration }: { width: number; height: number; ring: Ring; duration: number }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.value = withRepeat(withTiming(360, { duration, easing: Easing.linear }), -1, false);
  }, [r, duration]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  const big = Math.hypot(width, height);
  return (
    <Animated.View style={[{ position: 'absolute', width: big, height: big, left: (width - big) / 2, top: (height - big) / 2 }, turn]}>
      <LinearGradient colors={[...ring, ring[0]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
    </Animated.View>
  );
}

function Shine({ size, delay }: { size: number; delay: number }) {
  const x = useSharedValue(-1);
  useEffect(() => {
    x.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withDelay(2400, withTiming(-1, { duration: 0 }))),
        -1,
        false,
      ),
    );
  }, [x, delay]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * size }, { rotate: '20deg' }] }));
  return <Animated.View pointerEvents="none" style={[styles.shine, { width: size * 0.26, height: size * 1.6 }, move]} />;
}

function Halo({ size, color, delay }: { size: number; color: string; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2000, easing: Easing.out(Easing.quad) }), -1, false));
  }, [t, delay]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - t.value), transform: [{ scale: 1 + t.value * 0.3 }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }, pulse]}
    />
  );
}

const SPARKS = [
  { x: 0.78, y: -0.08, d: 0 },
  { x: -0.06, y: 0.62, d: 650 },
  { x: 0.84, y: 0.74, d: 1300 },
];

function Sparkles({ size, color, delay }: { size: number; color: string; delay: number }) {
  return (
    <>
      {SPARKS.map((s) => (
        <Spark key={s.d} size={size} color={color} x={s.x} y={s.y} delay={delay + s.d} />
      ))}
    </>
  );
}

function Spark({ size, color, x, y, delay }: { size: number; color: string; x: number; y: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withRepeat(withSequence(withTiming(1, { duration: 450 }), withTiming(0, { duration: 650 }), withDelay(900, withTiming(0, { duration: 0 }))), -1, false),
    );
  }, [t, delay]);
  const twinkle = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.5 + t.value * 0.7 }] }));
  return (
    <Animated.Text pointerEvents="none" style={[{ position: 'absolute', left: x * size, top: y * size, fontSize: size * 0.24, color }, twinkle]}>
      ✦
    </Animated.Text>
  );
}

// Kalkan rozeti: çizim, ışık hüzmesi, kanat ve tacıyla kutudan taşar; kutu yine size × size yer kaplar.
// Max'ta kalkanın üstünde kıvılcımlar oynar. Kazanılmamış rozet gri çizimle, paketi kilitli olan kilit işaretiyle görünür.
const ART_SCALE = 1.36;

export function Shield({ source, size, sparkle, delay = 0, children }: { source: ImageSourcePropType; size: number; sparkle?: string | null; delay?: number; children?: ReactNode }) {
  const art = size * ART_SCALE;
  const off = (art - size) / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Image source={source} style={{ position: 'absolute', width: art, height: art, left: -off, top: -off }} contentFit="contain" />
      {sparkle && <Sparkles size={size} color={sparkle} delay={delay} />}
      {children}
    </View>
  );
}

function LockChip({ size }: { size: number }) {
  const colors = useColors();
  const d = Math.max(18, Math.round(size * 0.36));
  return (
    <View style={[styles.lock, { width: d, height: d, borderRadius: d / 2, backgroundColor: colors.surfaceHigh, borderColor: colors.background }]}>
      <Emoji char="🔒" size={Math.round(d * 0.58)} />
    </View>
  );
}

export function BadgeMedal({ badge, earned, locked, size = 52, delay }: { badge: Badge; earned: boolean; locked?: boolean; size?: number; delay?: number }) {
  const art = BADGE_ART[badge.id];
  if (!art) {
    return (
      <Medal ring={tierColors[badge.tier]} fx={TIER_FX[badge.tier]} size={size} dim={!earned} delay={delay}>
        <Emoji char={locked ? '🔒' : badge.emoji} size={Math.round(size * 0.52)} />
      </Medal>
    );
  }
  return (
    <Shield source={earned ? art.on : art.off} size={size} sparkle={earned && badge.tier === 'max' ? tierColors.max[0] : null} delay={delay}>
      {locked && !earned && <LockChip size={size} />}
    </Shield>
  );
}

// Seviye rozeti: seviye aralığının kalkanı (Acemi, Düzenli, Disiplinli, Canavar, Kagainz).
export function LevelShield({ band, reached = true, size }: { band: LevelBand; reached?: boolean; size: number }) {
  const art = LEVEL_ART[band.from];
  if (!art) return null;
  return <Shield source={reached ? art.on : art.off} size={size} sparkle={reached && band.flow ? band.color : null} />;
}

// Seviye rozetleri: her seviye aralığı bir kalkan; ulaşılanlar renkli, kalanlar gri.
export function LevelMedals({ xp, size = 46 }: { xp: number | null | undefined; size?: number }) {
  const colors = useColors();
  const level = levelOf(xp);
  return (
    <View style={styles.levelRow}>
      {LEVEL_BANDS.map((band) => {
        const reached = level >= band.from;
        return (
          <View key={band.from} style={styles.levelCell}>
            <LevelShield band={band} reached={reached} size={size} />
            <Text numberOfLines={1} style={[styles.levelName, { color: reached ? readable(band.color, colors) : colors.textDim }]}>
              {tx(band.name)}
            </Text>
            <Text raw style={[styles.levelFrom, { color: colors.textMuted }]}>
              LV {band.from}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// Profilde seviye özeti: şu anki rozet büyük, bir sonrakine kaç seviye kaldığı çubukla; altında beş rozetin hepsi.
export function LevelCard({ xp }: { xp: number | null | undefined }) {
  const colors = useColors();
  const level = levelOf(xp);
  const band = bandOf(level);
  const next = LEVEL_BANDS[LEVEL_BANDS.indexOf(band) + 1];
  const tint = readable(band.color, colors);
  const progress = next ? (level - band.from) / (next.from - band.from) : 1;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <LevelShield band={band} size={60} />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: tint }}>{tx(band.name)}</Text>
            <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>{`LV ${level}`}</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceHigh, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(progress * 100)}%`, height: 6, borderRadius: 3, backgroundColor: next ? readable(next.color, colors) : tint }} />
          </View>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
            {next ? tx('{0} rozetine {1} seviye kaldı', [tx(next.name), next.from - level]) : tx('En üst rozete ulaştı')}
          </Text>
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <LevelMedals xp={xp} size={40} />
    </View>
  );
}

// Profil fotoğrafı halkası. Pro, Plus ve Max'ta paket renginde döner (Plus dalga, Max kıvılcım da ekler);
// ücretsizde Lv 10 ve üstü seviye renginde sabit halka. still: uzun listelerde (chat) animasyonsuz.
export function AvatarRing({ tier, xp, size, still, children }: { tier?: Tier | null; xp?: number | null; size: number; still?: boolean; children: ReactNode }) {
  const band = bandOf(levelOf(xp));
  const paid = tier != null && tier !== 'free';
  const ring: Ring | null = paid ? tierColors[tier] : band.glow ? bandRing(band) : null;
  if (!ring) return <>{children}</>;
  const fx: MedalFx = paid && !still ? TIER_FX[tier] : 'none';
  const edge = Math.max(2, Math.round(size * 0.05));
  const outer = size + edge * 2;
  const round = { width: outer, height: outer, borderRadius: outer / 2 };
  const spins = fx === 'spin' || fx === 'royal';
  return (
    <View style={round}>
      {spins && <Halo size={outer} color={ring[0]} delay={0} />}
      <View style={[round, { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
        {fx === 'none' ? (
          <LinearGradient colors={ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        ) : (
          <Spin width={outer} height={outer} ring={ring} duration={fx === 'shine' ? 5000 : 3600} />
        )}
        {children}
      </View>
      {fx === 'royal' && <Sparkles size={outer} color={ring[ring.length - 1]} delay={0} />}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.22)' },
  levelRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  levelCell: { alignItems: 'center', gap: 4, flex: 1, paddingTop: 6 },
  levelName: { fontFamily: fonts.bodyBold, fontSize: 12, marginTop: 4 },
  levelFrom: { fontFamily: fonts.bodyBold, fontSize: 10 },
  lock: { position: 'absolute', right: -4, bottom: -4, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
});
