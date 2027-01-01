// Web önizlemesinin dış sayfası (yalnız web, EXPO_PUBLIC_DEMO=1).
// Geniş ekranda: solda rehber, sağda telefon boyutunda gerçek uygulama (aynı adres, ?embed=1 ile iframe).
// Dar ekranda (telefon tarayıcısı): uygulama tam ekran açılır, üstte ince önizleme çubuğu ve rehber penceresi.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type PressableStateCallbackType } from 'react-native';

import { AnimatedLogo } from '@/components/AnimatedLogo';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { GridBackground, Icon } from '@/components/ui';
import { fonts, radius, spacing, textSize } from '@/constants/theme';
import { DEMO_TIERS, demoTier, GUIDE, onDemoMessage, postToApp, appPath, type GuideStop } from '@/lib/demo';
import { useColors } from '@/lib/theme';
import { TIER_INFO, type Tier } from '@/lib/tiers';

// Web'de Pressable fareyle üstüne gelindiğini de bildirir (react-native-web).
const hovered = (s: PressableStateCallbackType) => !!(s as { hovered?: boolean }).hovered;

const PHONE_W = 400;
const PHONE_MAX_H = 860;

const NOTE = 'Gerçek ekranlar, örnek verilerle. Hesap açılmaz, yazdıkların yalnız bu tarayıcıda kalır.';
const PHONE_ONLY = 'Satın alma, kamera ve bildirimler telefondaki uygulamada çalışır.';
const SOON = 'Kagainz yakında App Store ve Google Play’de.';

function isActive(stop: GuideStop, at: string) {
  if (stop.path === '/') return at === '/';
  return at === stop.path || at.startsWith(stop.path + '/');
}

// Geniş ekran: rehber + iframe'deki uygulama.
export function DemoShell() {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [at, setAt] = useState(() => appPath(location.pathname));
  const [tier, setTier] = useState<Tier>(demoTier);
  const [src] = useState(() => {
    const q = new URLSearchParams(location.search);
    q.set('embed', '1');
    return `${location.pathname}?${q.toString()}`;
  });

  // Uygulama içindeki her geçiş dış sayfanın adresine de yazılır: sayfa yenilenince aynı ekran açılır.
  useEffect(
    () =>
      onDemoMessage((m) => {
        if (!m.at) return;
        setAt(m.at);
        const q = new URLSearchParams(location.search);
        q.delete('embed');
        const s = q.toString();
        const base = location.pathname.slice(0, location.pathname.length - appPath(location.pathname).length);
        history.replaceState(null, '', `${base}${m.at === '/' ? '/' : m.at}${s ? `?${s}` : ''}`);
      }),
    [],
  );

  const go = (path: string) => postToApp(frame.current, { go: path });
  const pickTier = (t: Tier) => {
    setTier(t);
    // Paket adres satırından okunur: iframe yeni paketle baştan yüklenir.
    const q = new URLSearchParams(location.search);
    q.set('previewTier', t);
    history.replaceState(null, '', `${location.pathname}?${q.toString()}`);
    q.set('embed', '1');
    if (frame.current) frame.current.src = `${location.pathname}?${q.toString()}`;
  };

  const phoneH = Math.min(PHONE_MAX_H, height - 48);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
      <GridBackground glow />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.row}>
          <View style={[styles.side, { maxHeight: phoneH }]}>
            <Guide
              at={at}
              tier={tier}
              short={phoneH < 800}
              onGo={go}
              onTour={() => postToApp(frame.current, { tour: true })}
              onTier={pickTier}
            />
          </View>
          <View
            style={[
              styles.phone,
              { height: phoneH, borderColor: colors.borderStrong, backgroundColor: colors.background, shadowColor: colors.accent },
            ]}>
            <iframe
              ref={frame}
              src={src}
              title="Kagainz önizleme"
              style={{ border: 0, width: '100%', height: '100%', display: 'block', background: colors.background }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// Rehber içeriği: geniş ekranda sol sütun, dar ekranda açılan pencere.
function Guide({
  at,
  tier,
  onGo,
  onTour,
  onTier,
  compact,
  short,
}: {
  at: string;
  tier: Tier;
  onGo: (path: string) => void;
  onTour: () => void;
  onTier: (t: Tier) => void;
  compact?: boolean;
  // Alçak pencerede (dizüstü) satırlar yalnız başlıkla gösterilir; sütun telefonun boyunu aşmaz.
  short?: boolean;
}) {
  const colors = useColors();
  return (
    <ScrollView contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.sm }} showsVerticalScrollIndicator={false}>
      {!compact && (
        <View style={{ gap: 12 }}>
          <View style={[styles.hrow, { gap: spacing.md }]}>
            <AnimatedLogo height={30} color={colors.text} />
            <PreviewTag />
          </View>
          <Text style={[styles.hero, { color: colors.text }]}>KAGAINZ’İ İNDİRMEDEN GEZ</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            {NOTE} <Text style={{ color: colors.text }}>{SOON}</Text>
          </Text>
        </View>
      )}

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
                  {!short && <Text style={[styles.stopBody, { color: colors.textMuted }]}>{stop.body}</Text>}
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
      {compact && <Text style={[styles.small, { color: colors.text }]}>{SOON}</Text>}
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

// Dar ekran: uygulamanın üstünde ince çubuk. "Rehber" aynı içeriği alttan açılan pencerede gösterir.
export function DemoBar({ at, onGo, onTour, children }: { at: string; onGo: (path: string) => void; onTour: () => void; children: ReactNode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const tier = demoTier();
  const pickTier = (t: Tier) => {
    const q = new URLSearchParams(location.search);
    q.set('previewTier', t);
    location.search = q.toString();
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <PreviewTag />
        <Text numberOfLines={1} style={[styles.barText, { color: colors.textMuted }]}>
          Örnek verilerle, hesap açılmaz
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={[styles.barButton, { borderColor: colors.borderStrong }]}>
          <Text style={[styles.barButtonText, { color: colors.text }]}>Rehber</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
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
              compact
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
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 64 },
  side: { width: 460 },
  phone: {
    width: PHONE_W,
    borderRadius: 44,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.35,
    shadowRadius: 60,
    shadowOffset: { width: 0, height: 0 },
  },
  hrow: { flexDirection: 'row', alignItems: 'center' },
  // Büyük harfler elle yazıldı: tarayıcının büyütmesi Türkçe i'yi noktasız yapabiliyor.
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, letterSpacing: 0.5 },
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
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  barText: { flex: 1, fontFamily: fonts.body, fontSize: textSize.small },
  barButton: { height: 32, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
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
