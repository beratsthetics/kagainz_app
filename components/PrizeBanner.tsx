// Kazanılan ödüller: ana sayfada (kargo bilgisi bekleyen ödül için) dikkat çeken kart ve
// profilde "Ödüllerim" listesi. İkisi de /prize/[season] ekranını açar.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Card, Icon, Label, PressScale, Row } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { seasonName, trophyEmoji, useMyPrizes, type MyPrize } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const open = (p: MyPrize) => router.push({ pathname: '/prize/[season]', params: { season: p.season } });

function Thumb({ p, size }: { p: MyPrize; size: number }) {
  const colors = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {p.image ? <Image source={{ uri: p.image }} style={{ width: size, height: size }} contentFit="cover" /> : <Emoji char={trophyEmoji(p.trophy)} size={size * 0.6} />}
    </View>
  );
}

// Ana sayfa: kargo bilgisi girilmemiş ödül varsa en üstte.
export function PrizeBanner() {
  const colors = useColors();
  const p = useMyPrizes().find((x) => !x.claim && !x.expired);
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })), -1);
  }, [glow]);
  const style = useAnimatedStyle(() => ({ borderColor: `rgba(245,179,1,${0.35 + glow.value * 0.65})` }));
  if (!p) return null;
  return (
    <PressScale onPress={() => open(p)} accessibilityLabel={tx('Ödülünü al')}>
      <Animated.View style={[{ borderWidth: 1.5, borderRadius: radius.lg, padding: spacing.md, backgroundColor: 'rgba(245,179,1,0.08)', flexDirection: 'row', gap: spacing.md, alignItems: 'center' }, style]}>
        <Thumb p={p} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{tx('Ödül kazandın! 🎉')}</Text>
          <Text raw numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 14, color: colors.text }}>{p.prize}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{tx('Kargo bilgini gir, gönderelim')}</Text>
        </View>
        <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} color={colors.textMuted} />
      </Animated.View>
    </PressScale>
  );
}

const STATUS = (p: MyPrize) =>
  p.expired ? 'Süresi doldu' : !p.claim ? 'Adres bekleniyor' : p.claim.status === 'shipped' ? 'Kargoda' : 'Hazırlanıyor';

// Profil: kazanılan ödüller ve durumları.
export function MyPrizes() {
  const colors = useColors();
  const list = useMyPrizes();
  if (list.length === 0) return null;
  return (
    <Card>
      <Label>Ödüllerim</Label>
      {list.map((p) => {
        const s = STATUS(p);
        const tone = s === 'Adres bekleniyor' ? colors.accentBright : s === 'Kargoda' ? colors.success : colors.textMuted;
        return (
          <PressScale key={p.season} onPress={() => open(p)}>
            <Row gap={spacing.md} style={{ paddingVertical: 6 }}>
              <Thumb p={p} size={44} />
              <View style={{ flex: 1 }}>
                <Text raw numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{p.prize}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{tx('{0} · {1}. sıra', [seasonName(p.season), p.rank])}</Text>
              </View>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: tone }}>{s}</Text>
            </Row>
          </PressScale>
        );
      })}
    </Card>
  );
}
