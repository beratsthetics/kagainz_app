// Bugün ekranında haftalık lig özeti: lig, sıra, puan, bölge. Dokununca lig ekranı.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Card, Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useLeague } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, zoneFor } from '@/lib/league';
import { makeStyles, useColors } from '@/lib/theme';

export function LeagueCard() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { rows, error } = useLeague();
  if (!session || rows == null || error) return null;
  const me = rows.find((r) => r.is_me);
  const division = me?.division ?? 0;
  const zone = me ? zoneFor(me.rank, rows.length, me.points, division) : 'stay';
  const sub = !me
    ? tx('İlk puanınla 25 kişilik lige katıl')
    : zone === 'up'
      ? tx('Yükselme bölgesindesin')
      : zone === 'down'
        ? tx('Düşme bölgesindesin')
        : tx('{0} kişi arasında', [rows.length]);
  return (
    <PressScale onPress={() => router.push('/league')} accessibilityLabel={tx('Haftalık lig')}>
      <Card style={{ paddingVertical: spacing.sm }}>
        <Row gap={spacing.sm}>
          <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={22} color={DIVISION_COLORS[division]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{tx('{0} ligi', [tx(DIVISIONS[division])])}</Text>
            <Body muted style={{ fontSize: 12, color: zone === 'up' ? colors.success : zone === 'down' ? colors.danger : colors.textMuted }}>
              {sub}
            </Body>
          </View>
          {me && (
            <Text style={styles.rank}>
              #{me.rank}
              <Text style={styles.points}>{tx('  {0} puan', [me.points])}</Text>
            </Text>
          )}
          <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textMuted} />
        </Row>
      </Card>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  rank: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  points: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
}));
