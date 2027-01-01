// Web önizlemesi, dar ekran (telefon tarayıcısı; yalnız web, EXPO_PUBLIC_DEMO=1): uygulama tam ekran açılır,
// üstte ince önizleme çubuğu ve rehber penceresi. Geniş ekranın 3D sahnesi components/demo/DemoStage.tsx'te.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import Svg, { Polygon } from 'react-native-svg';

import { Emoji } from '@/components/Emoji';
import { LOGO_BLUE, LOGO_LEG, LOGO_SLASH, LOGO_STEM } from '@/components/Logo';
import { Text } from '@/components/T';
import { Icon } from '@/components/ui';
import { fonts, radius, spacing, textSize } from '@/constants/theme';
import { DEMO_TIERS, demoTier, GUIDE, type GuideStop } from '@/lib/demo';
import { useColors } from '@/lib/theme';
import { TIER_INFO, type Tier } from '@/lib/tiers';

// Web'de Pressable fareyle üstüne gelindiğini de bildirir (react-native-web).
const hovered = (s: PressableStateCallbackType) => !!(s as { hovered?: boolean }).hovered;

const NOTE = 'Gerçek ekranlar, örnek verilerle. Hesap açılmaz, yazdıkların yalnız bu tarayıcıda kalır.';
const PHONE_ONLY = 'Satın alma, kamera ve bildirimler telefondaki uygulamada çalışır.';
const SOON = 'Kagainz yakında App Store ve Google Play’de.';
const WELCOME = 'Bu, uygulamanın kendisi. Örnek verilerle dokun ve dene. Hesap açılmaz, yazdıkların yalnız bu tarayıcıda kalır.';
const WELCOME_STOPS = GUIDE.filter((g) => ['/macros', '/training', '/league', '/community'].includes(g.path));

function isActive(stop: GuideStop, at: string) {
  if (stop.path === '/') return at === '/';
  return at === stop.path || at.startsWith(stop.path + '/');
}

// Rehber içeriği: dar ekranda (telefon tarayıcısı) açılan pencerede gösterilir.
function Guide({
  at,
  tier,
  onGo,
  onTour,
  onTier,
}: {
  at: string;
  tier: Tier;
  onGo: (path: string) => void;
  onTour: () => void;
  onTier: (t: Tier) => void;
}) {
  const colors = useColors();
  return (
    <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.sm }} showsVerticalScrollIndicator={false}>
      <Pressable
        accessibilityRole="button"
        onPress={onTour}
        style={(st) => [
          styles.primary,
          { backgroundColor: colors.primary, opacity: st.pressed ? 0.85 : hovered(st) ? 0.93 : 1 },
        ]}>
        <Icon name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={18} color={colors.primaryText} />
        <Text style={[styles.primaryText, { color: colors.primaryText }]}>Kısa turu başlat</Text>
      </Pressable>

      <View style={{ gap: spacing.sm }}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Neler yapabilirsin?</Text>
        <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {GUIDE.map((stop, i) => {
            const on = isActive(stop, at);
            return (
              <Pressable
                key={stop.path}
                accessibilityRole="button"
                onPress={() => onGo(stop.path)}
                style={(st) => [
                  styles.stop,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  { backgroundColor: on ? colors.accentSoft : hovered(st) ? colors.surfaceAlt : 'transparent' },
                ]}>
                <Emoji char={stop.emoji} size={24} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.stopTitle, { color: on ? colors.accentBright : colors.text }]}>{stop.title}</Text>
                  <Text style={[styles.stopBody, { color: colors.textMuted }]}>{stop.body}</Text>
                </View>
                <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textDim} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Paketle nasıl görünür?</Text>
        <View style={[styles.segment, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {DEMO_TIERS.map((t) => {
            const on = t === tier;
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => onTier(t)}
                style={[styles.segItem, on && { backgroundColor: colors.surfaceHigh }]}>
                <Text style={[styles.segText, { color: on ? colors.text : colors.textMuted }]}>{TIER_INFO[t].name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Text style={[styles.small, { color: colors.textMuted }]}>{PHONE_ONLY}</Text>
      <Text style={[styles.small, { color: colors.text }]}>{SOON}</Text>
    </ScrollView>
  );
}

function PreviewTag() {
  const colors = useColors();
  return (
    <View style={[styles.tag, { backgroundColor: colors.accentSoft }]}>
      <Text style={[styles.tagText, { color: colors.accentBright }]}>Önizleme</Text>
    </View>
  );
}

// Dar ekran: uygulamanın üstünde ince marka çubuğu. "Nasıl çalışır?" rehberi alttan açılan pencerede gösterir.
// İlk açılışta bir kez karşılama penceresi çıkar: kısa tur ya da kendi başına gezme.
const WELCOMED = 'kagainz:demo:welcomed';

function seenWelcome() {
  try {
    return localStorage.getItem(WELCOMED) === '1';
  } catch {
    return false;
  }
}

export function DemoBar({ at, onGo, onTour, children }: { at: string; onGo: (path: string) => void; onTour: () => void; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const [welcome, setWelcome] = useState(() => !seenWelcome());
  const tier = demoTier();
  const pickTier = (t: Tier) => {
    const q = new URLSearchParams(location.search);
    q.set('previewTier', t);
    location.search = q.toString();
  };
  const closeWelcome = (tour: boolean) => {
    setWelcome(false);
    try {
      localStorage.setItem(WELCOMED, '1');
    } catch {
      // Depo kapalıysa karşılama bir dahaki açılışta yine görünür.
    }
    if (tour) onTour();
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.bar, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <Svg width={20} height={24} viewBox="0 0 358 423">
          <Polygon points={LOGO_STEM} fill={colors.text} />
          <Polygon points={LOGO_LEG} fill={colors.text} />
          <Polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
        </Svg>
        <Text style={[styles.brand, { color: colors.text }]}>KAGAINZ</Text>
        <PreviewTag />
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={[styles.barButton, { backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.barButtonText, { color: colors.text }]}>Nasıl çalışır?</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      {welcome && !open && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]} />
          <ScrollView
            style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border, padding: 0 }]}
            contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
            <View style={[styles.hrow, { gap: spacing.sm }]}>
              <Svg width={28} height={33} viewBox="0 0 358 423">
                <Polygon points={LOGO_STEM} fill={colors.text} />
                <Polygon points={LOGO_LEG} fill={colors.text} />
                <Polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
              </Svg>
              <PreviewTag />
            </View>
            <Text style={[styles.welcomeTitle, { color: colors.text }]}>İNDİRMEDEN DENE</Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>{WELCOME}</Text>
            {/* Ne yapılabildiği tek bakışta: dört ana ekran, birer satır. */}
            <View style={[styles.list, { borderColor: colors.border, backgroundColor: colors.surface }]}>
              {WELCOME_STOPS.map((stop, i) => (
                <View
                  key={stop.path}
                  style={[styles.stop, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Emoji char={stop.emoji} size={24} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.stopTitle, { color: colors.text }]}>{stop.title}</Text>
                    <Text style={[styles.stopBody, { color: colors.textMuted }]}>{stop.body}</Text>
                  </View>
                </View>
              ))}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => closeWelcome(true)}
              style={[styles.primary, { backgroundColor: colors.primary }]}>
              <Icon name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={18} color={colors.primaryText} />
              <Text style={[styles.primaryText, { color: colors.primaryText }]}>Kısa turu başlat</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => closeWelcome(false)}
              style={[styles.primary, { borderWidth: 1, borderColor: colors.borderStrong }]}>
              <Text style={[styles.primaryText, { color: colors.text }]}>Kendim gezeceğim</Text>
            </Pressable>
            <Text style={[styles.small, { color: colors.textMuted, textAlign: 'center' }]}>{SOON}</Text>
          </ScrollView>
        </View>
      )}
      {open && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 50 }]}>
          <Pressable accessibilityLabel="Kapat" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={[styles.hrow, { justifyContent: 'space-between' }]}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Nasıl çalışır?</Text>
              <Pressable accessibilityLabel="Kapat" onPress={() => setOpen(false)} style={[styles.close, { backgroundColor: colors.surfaceAlt }]}>
                <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={16} />
              </Pressable>
            </View>
            <Text style={[styles.body, { color: colors.textMuted }]}>{NOTE}</Text>
            <Guide
              at={at}
              tier={tier}
              onGo={(p) => {
                setOpen(false);
                onGo(p);
              }}
              onTour={() => {
                setOpen(false);
                onTour();
              }}
              onTier={pickTier}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hrow: { flexDirection: 'row', alignItems: 'center' },
  // Büyük harfler elle yazıldı: tarayıcının büyütmesi Türkçe i'yi noktasız yapabiliyor.
  body: { fontFamily: fonts.body, fontSize: textSize.body, lineHeight: 22 },
  label: { fontFamily: fonts.bodyBold, fontSize: textSize.label },
  small: { fontFamily: fonts.body, fontSize: textSize.label, lineHeight: 19 },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 52,
    borderRadius: 999,
  },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: textSize.button },
  list: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  stop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 9 },
  stopTitle: { fontFamily: fonts.bodyBold, fontSize: textSize.body },
  stopBody: { fontFamily: fonts.body, fontSize: textSize.label, lineHeight: 18 },
  segment: { flexDirection: 'row', borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, padding: 4 },
  segItem: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: fonts.bodyBold, fontSize: textSize.bodySm },
  tag: { paddingHorizontal: 10, height: 24, borderRadius: 999, justifyContent: 'center' },
  tagText: { fontFamily: fonts.bodyBold, fontSize: textSize.small },
  brand: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.5 },
  welcomeTitle: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: 0.5 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  barButton: { height: 34, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  barButtonText: { fontFamily: fonts.bodyBold, fontSize: textSize.label },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  sheetTitle: { fontFamily: fonts.display, fontSize: 24, textTransform: 'uppercase' },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
