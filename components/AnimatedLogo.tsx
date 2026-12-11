import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';

import { LOGO_BLUE, LOGO_LEG as LEG, LOGO_SLASH as SLASH, LOGO_STEM as STEM } from '@/components/Logo';

// K logosu parça parça kurulur: dikey gövde aşağıdan, bacak soldan, mavi kesik sağ üstten "vurur".
// Hareketi azalt açıksa logo direkt durur.
const VIEW = '0 0 358 423';

export function AnimatedLogo({ height = 48, color = '#F4F4F5', delay = 0 }: { height?: number; color?: string; delay?: number }) {
  const reduced = useReducedMotion();
  const width = (height * 358) / 423;
  const stem = useSharedValue(reduced ? 1 : 0);
  const leg = useSharedValue(reduced ? 1 : 0);
  const slash = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) return;
    const ease = Easing.out(Easing.cubic);
    stem.value = withDelay(delay, withTiming(1, { duration: 420, easing: ease }));
    leg.value = withDelay(delay + 160, withTiming(1, { duration: 420, easing: ease }));
    slash.value = withDelay(delay + 420, withSpring(1, { damping: 11, stiffness: 160 }));
  }, [reduced, delay, stem, leg, slash]);

  const stemStyle = useAnimatedStyle(() => ({ opacity: stem.value, transform: [{ translateY: (1 - stem.value) * height * 0.5 }] }));
  const legStyle = useAnimatedStyle(() => ({ opacity: leg.value, transform: [{ translateX: (leg.value - 1) * width * 0.5 }] }));
  const slashStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, slash.value * 2),
    transform: [{ translateX: (1 - slash.value) * width * 0.6 }, { translateY: (slash.value - 1) * height * 0.6 }],
  }));

  const part = (points: string, fill: string) => (
    <Svg width={width} height={height} viewBox={VIEW}>
      <Polygon points={points} fill={fill} />
    </Svg>
  );
  return (
    <View style={{ width, height }} accessibilityLabel="Kagainz">
      <Animated.View style={[StyleSheet.absoluteFill, stemStyle]}>{part(STEM, color)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, legStyle]}>{part(LEG, color)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, slashStyle]}>{part(SLASH, LOGO_BLUE)}</Animated.View>
    </View>
  );
}

// Logodaki mavi kesiğin dev, soluk kopyası: ekranın sağ üstünden içeri süzülür. Sadece süs, dokunulmaz.
export function BrandSlash({ size = 300, opacity = 0.14 }: { size?: number; opacity?: number }) {
  const reduced = useReducedMotion();
  const v = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) v.value = withDelay(500, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [reduced, v]);
  const style = useAnimatedStyle(() => ({
    opacity: v.value * opacity,
    transform: [{ translateX: (1 - v.value) * size * 0.4 }, { translateY: (v.value - 1) * size * 0.4 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 96, right: -size * 0.45 }, style]}>
      <Svg width={size} height={size * 0.5} viewBox="196 0 162 91.5">
        <Polygon points={SLASH} fill={LOGO_BLUE} />
      </Svg>
    </Animated.View>
  );
}
