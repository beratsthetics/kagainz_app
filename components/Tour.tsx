import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/T';
import { PressScale, tap } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { useStored } from '@/lib/store';
import { makeStyles } from '@/lib/theme';
import { askTour, isNewMember, measureTarget, pressTarget, TOUR, useTourAsked, type Rect } from '@/lib/tour';

const START_MS = 900;
// Dokununca açılan ekran kısa bir an tam aydınlık görünür, sonra ışık sıradaki tuşa geçer.
const PEEK_MS = 1200;
const CARD_MAX = 340;

// Yeni üye Bugün'e ilk geldiğinde bir kez açılır; bittiği ya da geçildiği hesaba yazılır.
export function Tour() {
  const { session, profile } = useAuth();
  const focused = useIsFocused();
  const asked = useTourAsked();
  const [onboarded] = useStored<boolean>('onboarded', false);
  const [seen, setSeen, loaded] = useStored<boolean>('tour-seen', false);
  const [running, setRunning] = useState(false);
  const due = !!session && loaded && (asked || (onboarded && !seen && isNewMember(profile?.created_at)));

  // Kayıt soruları ya da paketler ekranı üstteyken başlamaz; onlar kapanınca başlar.
  useEffect(() => {
    if (!due || !focused || running) return;
    const timer = setTimeout(() => setRunning(true), START_MS);
    return () => clearTimeout(timer);
  }, [due, focused, running]);

  const close = useCallback(() => {
    setRunning(false);
    setSeen(true);
    askTour(false);
  }, [setSeen]);

  return running && focused ? <TourOverlay onClose={close} /> : null;
}

function TourOverlay({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const screen = useWindowDimensions();
  const still = useReducedMotion();
  const root = useRef<ComponentRef<typeof View>>(null);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pulse = useSharedValue(0);
  const { stop, title, body } = TOUR[step];

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (still) return;
    pulse.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1));
    return () => cancelAnimation(pulse);
  }, [pulse, still]);

  useEffect(() => {
    let alive = true;
    measureTarget(stop).then((r) => {
      if (!alive) return;
      // Tuş bulunamazsa üye karanlık ekranda kalmasın.
      if (!r) return onClose();
      root.current?.measureInWindow((x, y) => alive && setRect({ ...r, x: r.x - x, y: r.y - y }));
    });
    return () => {
      alive = false;
    };
  }, [stop, screen.width, screen.height, onClose]);

  function next() {
    if (peek) return;
    tap();
    if (step === TOUR.length - 1) {
      // Son görev hızlı kayıt penceresini gerçekten açar; pencere kapanınca üye Bugün'de olur.
      router.navigate('/');
      pressTarget(stop);
      return onClose();
    }
    pressTarget(stop);
    setPeek(true);
    timer.current = setTimeout(() => {
      setStep(step + 1);
      setPeek(false);
    }, PEEK_MS);
  }

  const ring = useAnimatedStyle(() => ({ opacity: 1 - pulse.value, transform: [{ scale: 1 + pulse.value * 0.28 }] }));

  // Kararan alan, ışıklı deliğin çok kalın kenarlığıdır; böylece deliğin köşeleri yuvarlak kalır.
  const edge = Math.max(screen.width, screen.height) * 1.2;
  const round = stop === 'plus' ? 32 : 22;
  const pad = 2;
  const hole = rect && { left: rect.x - pad, top: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const cardWidth = Math.min(CARD_MAX, screen.width - spacing.md * 2);
  const center = hole ? hole.left + hole.width / 2 : 0;
  const cardLeft = Math.min(Math.max(center - cardWidth / 2, spacing.md), screen.width - cardWidth - spacing.md);

  return (
    <View ref={root} collapsable={false} accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.root]}>
      {hole && !peek && (
        <Animated.View key={stop} entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={StyleSheet.absoluteFill}>
          <View
            pointerEvents="none"
            style={[
              styles.shade,
              { left: hole.left - edge, top: hole.top - edge, width: hole.width + edge * 2, height: hole.height + edge * 2, borderWidth: edge, borderRadius: edge + round },
            ]}
          />
          <Animated.View pointerEvents="none" style={[styles.ring, hole, { borderRadius: round }, ring]} />
          <Pressable
            onPress={next}
            accessibilityRole="button"
            accessibilityLabel={`${tx(title)}. ${tx(body)}`}
            style={[styles.ring, hole, { borderRadius: round }]}
          />
          <View style={[styles.card, { width: cardWidth, left: cardLeft, bottom: screen.height - hole.top + 18 }]}>
            <View style={styles.top}>
              <View style={styles.bars}>
                {TOUR.map((t, i) => (
                  <View key={t.stop} style={[styles.bar, i < step && styles.barDone, i === step && styles.barNow]} />
                ))}
              </View>
              <PressScale onPress={onClose} accessibilityLabel={tx('Turu geç')} style={styles.skipBox}>
                <Text style={styles.skip}>Geç</Text>
              </PressScale>
            </View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
          <View pointerEvents="none" style={[styles.arrow, { left: center - 8, bottom: screen.height - hole.top + 11 }]} />
        </Animated.View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { overflow: 'hidden', zIndex: 50 },
  shade: { position: 'absolute', borderColor: 'rgba(0,0,0,0.68)' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: colors.accentBright },
  card: {
    position: 'absolute',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.text,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.textMuted, opacity: 0.35 },
  barDone: { backgroundColor: colors.accent, opacity: 1 },
  barNow: { backgroundColor: colors.accent, opacity: 0.55 },
  // Yazı küçük, dokunma alanı 44 nokta.
  skipBox: { padding: 14, margin: -14 },
  skip: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.background, opacity: 0.7 },
  title: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.background },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.background, opacity: 0.8 },
  arrow: { position: 'absolute', width: 16, height: 16, borderRadius: 3, backgroundColor: colors.text, transform: [{ rotate: '45deg' }] },
}));
