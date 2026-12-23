// Topluluğun üstünde tek satır: lig sıran ve önündeki kişi. Dokununca lig açılır.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, Row } from '@/components/ui';
import { fonts, readable, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useLeague } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, rivalsOf } from '@/lib/league';
import { makeStyles, useColors } from '@/lib/theme';

export function LeagueStrip() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { rows } = useLeague();
  if (!session || rows == null) return null;
  const r = rivalsOf(rows);
  const color = r ? DIVISION_COLORS[r.me.division] : colors.textMuted;
  const line = !r
    ? tx('Bir antrenman kaydet, lige gir.')
    : r.ahead
      ? tx('{0} {1} puan önünde', [r.ahead.username ? `@${r.ahead.username}` : tx('Üye'), r.ahead.points - r.me.points])
      : tx('Zirvedesin.');
  return (
    <PressScale onPress={() => router.push('/league')} accessibilityLabel={tx('Lige git')}>
      <Card style={{ paddingVertical: spacing.sm }}>
        <Row gap={spacing.md}>
          <View style={[styles.icon, { backgroundColor: `${color}24` }]}>
            <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={20} color={readable(color, colors)} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{r ? tx('{0} ligi', [tx(DIVISIONS[r.me.division])]) : tx('Haftalık lig')}</Text>
            <Text raw numberOfLines={1} style={styles.line}>{line}</Text>
          </View>
          {r && <Text raw style={styles.rank}>{`${r.me.rank}.`}</Text>}
        </Row>
      </Card>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  line: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  rank: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
}));
