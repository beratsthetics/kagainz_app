// Profilde aylık sezon kupaları (0034 season_results). Kupası yoksa hiçbir şey çizmez.
import { ScrollView, View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Card, Label } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { trophyEmoji, useTrophies } from '@/lib/competition';
import { locale } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

export function TrophyShelf({ userId }: { userId: string | null | undefined }) {
  const colors = useColors();
  const list = useTrophies(userId);
  if (list.length === 0) return null;
  return (
    <Card>
      <Label>Sezon kupaları</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
        {list.map((t) => (
          <View key={t.season} style={{ alignItems: 'center', width: 72, gap: 2 }}>
            <Emoji char={trophyEmoji(t.trophy)} size={40} />
            <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text }}>{`#${t.rank}`}</Text>
            <Text raw numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textMuted }}>
              {new Date(`${t.season}T12:00:00`).toLocaleDateString(locale(), { month: 'short', year: '2-digit' })}
            </Text>
          </View>
        ))}
      </ScrollView>
    </Card>
  );
}
