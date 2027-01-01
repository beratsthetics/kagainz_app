import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { AvatarRing } from '@/components/BadgeMedal';
import { Avatar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { shownXp } from '@/lib/levels';
import { tourTarget } from '@/lib/tour';
import { useUnread } from '@/lib/unread';
import { fonts } from '@/constants/theme';
import { makeStyles, useColors } from '@/lib/theme';

// Seçili sekmenin hapı sekmeden sekmeye kayar; giderken hafifçe uzar, varınca yerine oturur.
const SLIDE = { damping: 18, stiffness: 190, mass: 0.9 };
// Simge ve yazı seçilince yumuşakça yukarı kalkar ve renklenir.
const FOCUS = { damping: 14, stiffness: 220 };
const PILL_W = 44;
const PILL_H = 30;

// Alt sekme çubuğu: zeminden ayrık, yuvarlak bir kapsül. Her sekmede simge ve adı var; seçili sekmenin
// simgesi dolu bir hapın içinde durur ve bu hap sekmeler arasında kayarak geçer. Sağda ayrı duran tuş
// üyenin fotoğrafıdır ve profili açar.
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
  const narrow = useWindowDimensions().width < 350;
  const { total } = useUnread();
  const still = useReducedMotion();

  const tabs = state.routes.filter((r) => r.name !== 'profile');
  const focusedKey = state.routes[state.index].key;
  const active = tabs.findIndex((r) => r.key === focusedKey);

  // Kapsülün iç genişliği ve hapın sekme içindeki dikey yeri ölçülünce kayan hap çizilir.
  const [box, setBox] = useState({ w: 0, pillY: 0 });
  const tabW = box.w / Math.max(tabs.length, 1);
  const x = useSharedValue(0);
  const stretch = useSharedValue(1);
  const shown = useSharedValue(active >= 0 ? 1 : 0);
  const placed = useRef(false);

  useEffect(() => {
    if (!tabW) return;
    const to = Math.max(active, 0) * tabW;
    if (!placed.current || still) {
      x.value = to;
      placed.current = true;
    } else {
      x.value = withSpring(to, SLIDE);
      stretch.value = withSequence(
        withTiming(1.45, { duration: 130, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 12, stiffness: 200 }),
      );
    }
    shown.value = still ? (active >= 0 ? 1 : 0) : withTiming(active >= 0 ? 1 : 0, { duration: 200 });
  }, [active, tabW, still, x, stretch, shown]);

  const indicator = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateX: x.value },
      { scaleX: stretch.value },
      { scaleY: interpolate(stretch.value, [1, 1.45], [1, 0.9]) },
      { scale: interpolate(shown.value, [0, 1], [0.6, 1]) },
    ],
  }));

  const press = (route: (typeof state.routes)[number], focused: boolean) => {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.name === 'profile' && !session) return askAccount();
    if (!focused && !event.defaultPrevented) {
      if (Platform.OS !== 'web') Haptics.selectionAsync();
      navigateToTab(route.key);
    }
  };

  const item = (route: (typeof state.routes)[number], i: number) => {
    const { options } = descriptors[route.key];
    const focused = focusedKey === route.key;
    const label = typeof options.title === 'string' ? options.title : route.name;
    const onPress = () => press(route, focused);
    const isProfile = route.name === 'profile';
    return (
      <Tab
        key={route.key}
        target={tourTarget(route.name, onPress)}
        focused={focused}
        label={label}
        still={still}
        narrow={narrow}
        onPress={onPress}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
        bare={isProfile}
        onPillLayout={i === 0 ? (y) => setBox((b) => (b.pillY === y ? b : { ...b, pillY: y })) : undefined}
        style={isProfile ? [styles.profile, narrow && { width: 48 }] : styles.tab}>
        {isProfile ? (
          <ProfilePhoto focused={focused} still={still}>
            <AvatarRing tier={session ? tier : null} xp={shownXp(profile?.xp, profile?.role)} size={30}>
              <Avatar name={profile?.username ?? 'K'} path={profile?.avatar_url} size={30} />
            </AvatarRing>
          </ProfilePhoto>
        ) : (
          [
            <View key="off">{options.tabBarIcon?.({ focused: false, color: colors.textDim, size: 22 })}</View>,
            <View key="on">{options.tabBarIcon?.({ focused: true, color: colors.primaryText, size: 22 })}</View>,
            route.name === 'community' && total > 0 ? <Badge key="badge" count={total} still={still} /> : null,
          ]
        )}
      </Tab>
    );
  };

  const measure = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width - 8; // kapsülün yatay iç boşluğu 4 + 4
    setBox((b) => (b.w === w ? b : { ...b, w }));
  };

  return (
    <View style={[styles.wrap, narrow && { paddingHorizontal: 6 }, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.row}>
        <View style={styles.capsule} onLayout={measure}>
          {tabW > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[styles.indicatorTrack, { width: tabW, top: 6 + box.pillY }, indicator]}>
              <View style={styles.indicator} />
            </Animated.View>
          )}
          {tabs.map(item)}
        </View>
        {state.routes.filter((r) => r.name === 'profile').map((r) => item(r, -1))}
      </View>
    </View>
  );
}

// Tek sekme: basınca hafifçe içe göçer; seçilince simge yukarı kalkar, açık simge koyusunun yerine geçer,
// yazı koyulaşır.
function Tab({
  children,
  target,
  focused,
  label,
  still,
  narrow,
  style,
  onPress,
  onLongPress,
  onPillLayout,
  bare,
}: {
  children: ReactNode;
  target: ReturnType<typeof tourTarget>;
  focused: boolean;
  label: string;
  still: boolean;
  narrow: boolean;
  style: object;
  onPress: () => void;
  onLongPress: () => void;
  onPillLayout?: (y: number) => void;
  bare?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const on = useSharedValue(focused ? 1 : 0);
  const down = useSharedValue(0);

  useEffect(() => {
    on.value = still ? (focused ? 1 : 0) : withSpring(focused ? 1 : 0, FOCUS);
  }, [focused, still, on]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(on.value, [0, 1], [0, -1.5]) },
      { scale: interpolate(on.value, [0, 1], [1, 1.06]) * interpolate(down.value, [0, 1], [1, 0.86]) },
    ],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(on.value, [0, 1], [colors.textMuted, colors.text]),
    transform: [{ translateY: interpolate(on.value, [0, 1], [0, -0.5]) }],
  }));

  const kids = Array.isArray(children) ? children : [children];

  return (
    <Pressable
      ref={target}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => (down.value = still ? 1 : withTiming(1, { duration: 90 }))}
      onPressOut={() => (down.value = still ? 0 : withSpring(0, { damping: 10, stiffness: 260 }))}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={style}>
      {bare ? (
        <Animated.View style={pillStyle}>{children}</Animated.View>
      ) : (
        <Animated.View
          style={[styles.pill, pillStyle]}
          onLayout={onPillLayout ? (e) => onPillLayout(e.nativeEvent.layout.y) : undefined}>
          <IconSwap on={on}>{kids}</IconSwap>
        </Animated.View>
      )}
      <Animated.Text
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        style={[styles.label, narrow && styles.labelNarrow, labelStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

// Sekmenin iki simgesi üst üste durur: seçilince koyu (hapın üstündeki) simge belirir, soluk olan kaybolur.
function IconSwap({ on, children }: { on: SharedValue<number>; children: ReactNode[] }) {
  const flat = children.flat(2).filter(Boolean) as ReactNode[];
  const dim = useAnimatedStyle(() => ({ opacity: 1 - on.value }));
  const lit = useAnimatedStyle(() => ({ opacity: on.value }));
  if (flat.length < 2) return <>{flat}</>;
  const [off, onIcon, ...rest] = flat;
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, iconCenter, dim]}>{off}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, iconCenter, lit]}>{onIcon}</Animated.View>
      {rest}
    </>
  );
}
const iconCenter = { alignItems: 'center', justifyContent: 'center' } as const;

// Okunmamış sayısı değişince rozet bir kez zıplar.
function Badge({ count, still }: { count: number; still: boolean }) {
  const styles = useStyles();
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!still)
      pop.value = withSequence(withTiming(1.35, { duration: 120 }), withSpring(1, { damping: 8, stiffness: 240 }));
  }, [count, still, pop]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={[styles.badge, s]}>
      <Animated.Text maxFontSizeMultiplier={1} style={styles.badgeText}>
        {count > 99 ? '99+' : String(count)}
      </Animated.Text>
    </Animated.View>
  );
}

// Profil fotoğrafı: seçilince çevresindeki halka yumuşakça belirir.
function ProfilePhoto({ focused, still, children }: { focused: boolean; still: boolean; children: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.value = still ? (focused ? 1 : 0) : withSpring(focused ? 1 : 0, FOCUS);
  }, [focused, still, on]);
  const ring = useAnimatedStyle(() => ({
    borderColor: interpolateColor(on.value, [0, 1], ['rgba(0,0,0,0)', colors.text]),
  }));
  return <Animated.View style={[styles.photo, ring]}>{children}</Animated.View>;
}

const useStyles = makeStyles((colors) => ({
  wrap: { paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.background },
  // Beş sekme kapsülün içinde eşit durur; profil tuşu kapsülün sağında ayrıdır.
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  // Etiketler alttan hizalı: profil tuşunun yazısı da kapsüldeki yazılarla aynı çizgide durur.
  tab: {
    flex: 1,
    position: 'relative',
    zIndex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
    gap: 2,
  },
  pill: { width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2, alignItems: 'center', justifyContent: 'center' },
  // Kayan hap: sekme genişliğinde bir iz, ortasında seçili renk.
  indicatorTrack: { position: 'absolute', zIndex: 0, left: 4, height: PILL_H, alignItems: 'center' },
  indicator: { width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2, backgroundColor: colors.primary },
  label: { fontFamily: fonts.bodyBold, fontSize: 10 },
  labelNarrow: { fontSize: 9, letterSpacing: -0.2 },
  // Topluluk sekmesinde okunmamış chat mesajı sayısı.
  badge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 10, color: '#fff' },
  // Kapsülün paddingVertical (6) + sekmenin paddingBottom (4) = 10.
  profile: {
    width: 58,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 10,
    gap: 2,
  },
  photo: { padding: 1, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
}));
