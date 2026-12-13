// Panelin üstündeki küçük canlı şerit: şu an çevrimiçi kişi (Realtime presence) ve bugün aktif / yeni kayıt
// (admin_stats, dakikada bir yenilenir). Her bölümde görünür.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/T';
import { fonts, radius, spacing } from '@/constants/theme';
import { useOnlineCount } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

export function LiveBar({ wide }: { wide: boolean }) {
  const colors = useColors();
  const online = useOnlineCount();
  const [today, setToday] = useState<{ dau: number; fresh: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      supabase.rpc('admin_stats', { p_days: 7 }).then(({ data }) => {
        const d = data as { dau: number; daily: { new: number }[] } | null;
        if (alive && d) setToday({ dau: d.dau, fresh: d.daily[d.daily.length - 1]?.new ?? 0 });
      });
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const item = (value: string, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text }}>{value}</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{label}</Text>
    </View>
  );

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: wide ? 'flex-end' : 'flex-start',
        paddingHorizontal: spacing.md,
        paddingTop: wide ? spacing.md : 0,
      }}>
      <View
        accessibilityRole="summary"
        accessibilityLabel={`Canlı: ${online} kişi çevrimiçi`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: 6,
          paddingHorizontal: 14,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Pulse color={colors.success} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.success }}>Canlı</Text>
        </View>
        {item(online.toLocaleString('tr-TR'), 'çevrimiçi')}
        {today && item(today.dau.toLocaleString('tr-TR'), 'bugün aktif')}
        {today && item(today.fresh.toLocaleString('tr-TR'), 'yeni kayıt')}
      </View>
    </View>
  );
}

function Pulse({ color }: { color: string }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduced) p.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduced, p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - p.value), transform: [{ scale: 1 + p.value * 1.6 }] }));
  return (
    <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: color }, ring]} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}
