import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Card, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { tx } from '@/lib/i18n';
import { useOnlineNow, useTodayWorkouts } from '@/lib/presence';
import { makeStyles } from '@/lib/theme';

const SHOWN = 4;

// Topluluk sekmesinin üstündeki canlı şerit: kim çevrimiçi ve bugün kaç antrenman yapıldı.
// Sayılar gerçek veriden gelir; bağlantı yoksa şerit hiç görünmez.
export function OnlineStrip() {
  const styles = useStyles();
  const { connected, count, others } = useOnlineNow();
  const { count: workouts } = useTodayWorkouts();
  if (!connected || count === 0) return null;
  const rest = others.length - SHOWN;

  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={styles.dot} />
          <Text style={styles.head}>{tx('Şimdi · {0} çevrimiçi', [count])}</Text>
        </Row>
        {workouts != null && workouts > 0 && <Text style={styles.mono}>{tx('bugün {0} antrenman', [workouts])}</Text>}
      </Row>
      {others.length === 0 ? (
        <Text style={styles.empty}>Şu an toplulukta senden başka kimse yok.</Text>
      ) : (
        <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
          {others.slice(0, SHOWN).map((p) => (
            <PressScale
              key={p.uid}
              accessibilityLabel={tx('@{0} profilini aç', [p.u])}
              onPress={() => router.push({ pathname: '/u/[username]', params: { username: p.u } })}>
              <View style={styles.person}>
                <View>
                  <Avatar name={p.u} path={p.a} size={44} />
                  <View style={styles.badgeDot} />
                </View>
                <Text raw numberOfLines={1} style={styles.name}>
                  {p.u}
                </Text>
              </View>
            </PressScale>
          ))}
          {rest > 0 && (
            <View style={styles.person}>
              <View style={styles.more}>
                <Text raw style={styles.moreText}>{`+${rest}`}</Text>
              </View>
              <Text style={styles.name}>diğer</Text>
            </View>
          )}
        </Row>
      )}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  head: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  mono: { fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted },
  empty: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  person: { width: 56, alignItems: 'center', gap: 4 },
  badgeDot: { position: 'absolute', right: 1, bottom: 1, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.surface },
  name: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, maxWidth: 56 },
  more: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: fonts.mono, fontSize: 13, color: colors.textMuted },
}));
