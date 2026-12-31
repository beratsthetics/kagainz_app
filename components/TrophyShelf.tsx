// Profilde aylık sezon kupaları (0034 season_results). Kupası yoksa hiçbir şey çizmez.
import { ScrollView, View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Card, Label } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { trophyEmoji, useTrophies } from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

// bare: kartsız (başka bir kartın içinde, ör. başka üyenin profilindeki Rozetler kartı).
export function TrophyShelf({ userId, bare }: { userId: string | null | undefined; bare?: boolean }) {
  const colors = useColors();
  const list = useTrophies(userId);
  if (list.length === 0) return null;
  const body = (
    <>
      <Label>Sezon kupaları</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {list.map((t) => (
          <View key={t.season} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
            <Emoji char={trophyEmoji(t.trophy)} size={28} />
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{tx('{0}. oldu', [t.rank])}</Text>
              <Text raw numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
                {new Date(`${t.season}T12:00:00`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </>
  );
  return bare ? <View style={{ gap: spacing.sm }}>{body}</View> : <Card>{body}</Card>;
}
