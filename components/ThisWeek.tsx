// Bugün ekranında haftanın rekabet ve hedef özeti: lig sırası, süren düello ve haftalık antrenman hedefi.
// Her satır kendi ekranına gider. Veriler sunucudan (lig, düello) ve cihazdaki günlükten (hedef).
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, Row } from '@/components/ui';
import { fonts, readable, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDuels, useLeague } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, duelState, LEAGUE_SIZE, nextWeekReset, pointsToPass, timeLeft, workoutsFor, zoneFor } from '@/lib/league';
import { useProgress } from '@/lib/progress';
import { dayKey } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { weekStart } from '@/lib/week';
import { useWorkouts } from '@/lib/workouts';

type Line = { key: string; badge: string; color: string; title: string; sub: string; href: Href };

export function ThisWeek() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { rows, error } = useLeague();
  const { duels } = useDuels();
  const { activity } = useProgress();
  const { program } = useWorkouts();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!session) return null;

  const lines: Line[] = [];

  if (rows != null && !error) {
    const left = timeLeft(nextWeekReset(now).getTime() - now.getTime());
    const leftText = tx('{0} kaldı', [left.d > 0 ? tx('{0} gün', [left.d]) : tx('{0} saat', [Math.max(1, left.h)])]);
    const me = rows.find((r) => r.is_me);
    if (me) {
      const zone = zoneFor(me.rank, rows.length, me.points, me.division);
      const toPass = pointsToPass(rows.map((r) => r.points), me.rank - 1);
      const state =
        zone === 'up'
          ? tx('Yükselme bölgesindesin')
          : zone === 'down'
            ? tx('Düşme bölgesindesin')
            : toPass != null
              ? tx('Bir sıra için yaklaşık {0} antrenman', [workoutsFor(toPass)])
              : tx('Zirvedesin');
      lines.push({
        key: 'league',
        badge: `${me.rank}.`,
        color: DIVISION_COLORS[me.division],
        title: `${tx('{0} ligi', [tx(DIVISIONS[me.division])])} · ${leftText}`,
        sub: state,
        href: '/league',
      });
    } else {
      lines.push({
        key: 'league',
        badge: '–',
        color: DIVISION_COLORS[0],
        title: tx('Haftalık lig'),
        sub: tx('İlk puanınla {0} kişilik lige katıl', [LEAGUE_SIZE]),
        href: '/league',
      });
    }
  }

  if (duels != null) {
    const live = duels
      .filter((d) => duelState(d, now) === 'live')
      .sort((a, b) => (a.ends_at ?? '').localeCompare(b.ends_at ?? ''));
    const incoming = duels.find((d) => d.incoming);
    const open = duels.some((d) => duelState(d, now) === 'open');
    const d = live[0];
    if (d) {
      const diff = d.my_points - d.their_points;
      lines.push({
        key: 'duel',
        badge: `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff)}`,
        color: diff > 0 ? colors.success : diff < 0 ? colors.danger : colors.textMuted,
        title: d.them_username ? tx('Düello: @{0}', [d.them_username]) : tx('Düello'),
        sub: `${d.my_points} – ${d.their_points} · ${diff > 0 ? tx('öndesin') : diff < 0 ? tx('geridesin') : tx('berabere')}`,
        href: '/duel',
      });
    } else {
      lines.push({
        key: 'duel',
        badge: 'VS',
        color: colors.accentBright,
        title: incoming ? tx('@{0} seni düelloya çağırdı', [incoming.them_username ?? '?']) : open ? tx('Düello daveti bekliyor') : tx('Düello başlat'),
        sub: incoming ? tx('Dokun, kabul et ya da reddet') : open ? tx('Arkadaşın kabul edince 7 gün başlar') : tx('Bir arkadaşını 7 günlük düelloya çağır'),
        href: '/duel',
      });
    }
  }

  const target = program.days.length;
  if (target > 0) {
    const start = weekStart(0);
    const today = dayKey(now);
    let trained = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const key = dayKey(d);
      if (key > today) break;
      if ((activity[key]?.w ?? 0) > 0) trained += 1;
    }
    const left = Math.max(0, target - trained);
    lines.push({
      key: 'goal',
      badge: `${Math.min(trained, target)}/${target}`,
      color: colors.success,
      title: tx('Haftalık hedef'),
      sub: left === 0 ? tx('Hafta tamam, tebrikler') : left === 1 ? tx('Bir antrenman daha, hafta tamam') : tx('{0} antrenman daha', [left]),
      href: '/week',
    });
  }

  if (!lines.length) return null;
  return (
    <Card style={{ paddingVertical: spacing.xs, gap: 0 }}>
      {lines.map((l, i) => (
        <PressScale key={l.key} onPress={() => router.push(l.href)} accessibilityLabel={`${l.title}. ${l.sub}`}>
          <Row gap={spacing.sm} style={[styles.line, i < lines.length - 1 && styles.rule]}>
            <View style={[styles.badge, { backgroundColor: `${l.color}24` }]}>
              <Text raw numberOfLines={1} adjustsFontSizeToFit style={[styles.badgeText, { color: readable(l.color, colors) }]}>
                {l.badge}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text raw numberOfLines={1} style={styles.title}>
                {l.title}
              </Text>
              <Text raw numberOfLines={1} style={styles.sub}>
                {l.sub}
              </Text>
            </View>
            <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textMuted} />
          </Row>
        </PressScale>
      ))}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  line: { minHeight: 56, paddingVertical: spacing.xs },
  rule: { borderBottomWidth: 1, borderBottomColor: colors.border },
  badge: { minWidth: 44, height: 38, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.display, fontSize: 16 },
  title: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
}));
