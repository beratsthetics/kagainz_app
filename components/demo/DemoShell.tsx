// Web önizlemesi, dar ekran (telefon tarayıcısı; yalnız web, EXPO_PUBLIC_DEMO=1): uygulama tam ekran açılır,
// üstte ince önizleme çubuğu ve rehber penceresi. Geniş ekranın 3D sahnesi components/demo/DemoStage.tsx'te.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { Emoji } from '@/components/Emoji';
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
