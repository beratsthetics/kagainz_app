// Topluluğun üstünde tek satır: bu haftaki lig sıran ve bir üst sıraya kalan puan. Dokununca lig açılır.
import { router } from 'expo-router';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useLeague } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, rivalsOf, zoneFor } from '@/lib/league';
import { makeStyles, useColors } from '@/lib/theme';
import { View } from 'react-native';

export function StandingStrip() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { rows } = useLeague();
  if (!session || rows == null) return null;
  const me = rows.find((r) => r.is_me);
  const r = rivalsOf(rows);
  const color = me ? DIVISION_COLORS[me.division] : colors.accentBright;
  const zone = me ? zoneFor(me.rank, rows.length, me.points, me.division) : 'stay';
  const sub = !me
    ? tx('Bu hafta ilk puanını kazan, 25 kişilik lige gir')
    : zone === 'down'
      ? tx('Düşme bölgesindesin. Bir antrenman seni kurtarır.')
      : r?.ahead
        ? tx('{0} puan daha alırsan bir sıra yükselirsin', [r.gap ?? 0])
        : tx('Ligin zirvesindesin');

  return (
    <PressScale onPress={() => router.push('/league')} accessibilityLabel={tx('Ligi aç')}>
      <Card style={{ paddingVertical: spacing.sm + 2 }}>
        <Row gap={spacing.md} style={{ alignItems: 'center' }}>
          <View style={[styles.medal, { backgroundColor: `${color}24` }]}>
            <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={20} color={color} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.head}>
              {me ? tx('{0} ligi · {1}. sıra', [tx(DIVISIONS[me.division]), me.rank]) : tx('Haftalık lig')}
            </Text>
            <Text numberOfLines={1} style={styles.sub}>
              {sub}
            </Text>
          </View>
          <Icon
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={16}
            color={colors.textMuted}
          />
        </Row>
      </Card>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  medal: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  head: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
}));
