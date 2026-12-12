// Haftalık lig: 25 kişilik grup, pazartesi 00:00 TR sıfırlanır; ilk 5 yükselir, son 5 düşer.
// Puanları sunucu hesaplar (0031_competition.sql).
import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AvatarRing } from '@/components/BadgeMedal';
import { CompetitionReveal } from '@/components/CompetitionReveal';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Avatar, Body, Button, Card, EmptyState, Icon, Label, PressScale, Row, Screen, SkeletonList } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useCelebrate } from '@/lib/celebrate';
import { askReview } from '@/lib/review';
import { useLeague, useLeagueResult, useWeekPoints, type LeagueRow } from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, nextWeekReset, pointsToPass, timeLeft, ZONE, zoneFor } from '@/lib/league';
import { useStartWorkout } from '@/lib/startWorkout';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';

const RULES: [string, string, string][] = [
  ['workout', 'Antrenman', '10 + set başına 1 (en az 15 dk, 6 set)'],
  ['pr', 'Rekor', '5, haftada en fazla 5'],
  ['nutrition', 'Beslenme günü', '5 (3 öğün, hedefin %80-120)'],
  ['weight', 'Tartı', '1, haftada en fazla 3'],
  ['streak', '7 gün seri', '10'],
];

export default function LeagueScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { tier } = useAuth();
  const { rows, error } = useLeague();
  const week = useWeekPoints();
  const start = useStartWorkout();
  const [now, setNow] = useState(() => new Date());
  const [showRules, setShowRules] = useState(false);
  const [all, setAll] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const left = timeLeft(nextWeekReset(now).getTime() - now.getTime());
  const leftText = left.d > 0 ? tx('{0}g {1}s', [left.d, left.h]) : tx('{0}s {1}dk', [left.h, left.m]);
  const me = rows?.find((r) => r.is_me);
  const division = me?.division ?? 0;
  const size = rows?.length ?? 0;
  const toPass = me ? pointsToPass(rows!.map((r) => r.points), me.rank - 1) : null;
  const myZone = me ? zoneFor(me.rank, size, me.points, division) : 'stay';
  const move = useRankMove(me?.rank, myZone, nextWeekReset(now).toISOString().slice(0, 10));

  return (
    <Screen edges={[]}>
      <LastResult />

      <Card style={{ borderColor: DIVISION_COLORS[division] }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={spacing.sm}>
            <View style={[styles.medal, { borderColor: DIVISION_COLORS[division] }]}>
              <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={20} color={DIVISION_COLORS[division]} />
            </View>
            <View>
              <Text style={styles.division}>{tx('{0} ligi', [tx(DIVISIONS[division])]).toLocaleUpperCase(locale())}</Text>
              <Body muted style={{ fontSize: 13 }}>{tx('Bitimine {0}', [leftText])}</Body>
            </View>
          </Row>
          {me && (
            <View style={{ alignItems: 'flex-end' }}>
              <Row gap={spacing.xs}>
                {move !== 0 && (
                  <Animated.View entering={ZoomIn.springify().damping(9).delay(250)} style={[styles.move, { backgroundColor: move > 0 ? colors.successSoft : colors.dangerSoft }]}>
                    <Text style={[styles.moveText, { color: move > 0 ? colors.success : colors.danger }]}>
                      {move > 0 ? `▲${move}` : `▼${-move}`}
                    </Text>
                  </Animated.View>
                )}
                <Text style={styles.big}>#{me.rank}</Text>
              </Row>
              <Body muted style={{ fontSize: 12 }}>{tx('{0} puan', [me.points])}</Body>
            </View>
          )}
        </Row>
        {me && (
          <Body style={{ fontSize: 13 }}>
            {myZone === 'up'
              ? 'Yükselme bölgesindesin. Yerini koru.'
              : myZone === 'down'
                ? 'Düşme bölgesindesin. Bir antrenman seni kurtarabilir.'
                : toPass != null
                  ? tx('{0} puan daha alırsan bir sıra yükselirsin.', [toPass])
                  : 'Zirvedesin.'}
          </Body>
        )}
      </Card>

      {error && <Text style={styles.error}>{error}</Text>}

      {rows == null ? (
        <SkeletonList count={6} />
      ) : !me ? (
        <View style={{ gap: spacing.md }}>
          <EmptyState
            icon={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }}
            title="Bu hafta henüz puanın yok"
            body="İlk puanını kazandığında 25 kişilik bir lige yerleşirsin. İlk 5 bir üst lige çıkar."
          />
          <Button title="Antrenmana başla" arrow onPress={start} />
        </View>
      ) : (
        <View style={{ gap: spacing.xs }}>
          {rows.map((r, i) => {
            // Kısa liste: ilk 5 ve senin çevren. Arası "···" ile atlanır.
            const shown = (x: LeagueRow) => all || x.rank <= ZONE || Math.abs(x.rank - me.rank) <= 2;
            if (!shown(r)) return i > 0 && shown(rows[i - 1]) ? <Text key={r.user_id} style={styles.gap}>···</Text> : null;
            const zone = zoneFor(r.rank, size, r.points, division);
            const prev = i > 0 ? zoneFor(rows[i - 1].rank, size, rows[i - 1].points, division) : null;
            return (
              <Fragment key={r.user_id}>
                {zone === 'down' && prev !== 'down' && <Text style={[styles.zone, { color: colors.danger }]}>Düşme bölgesi</Text>}
                <MemberRow row={r} zone={zone} />
                {zone === 'up' && rows[i + 1] && zoneFor(rows[i + 1].rank, size, rows[i + 1].points, division) !== 'up' && (
                  <Text style={[styles.zone, { color: colors.success }]}>Yükselme bölgesi ↑</Text>
                )}
              </Fragment>
            );
          })}
          {size > 10 && (
            <PressScale onPress={() => setAll((v) => !v)}>
              <Text style={[styles.link, { textAlign: 'center', padding: spacing.sm }]}>{all ? tx('Kısalt') : tx('Tümünü gör ({0})', [size])}</Text>
            </PressScale>
          )}
        </View>
      )}

      <Card>
        <PressScale onPress={() => setShowRules((v) => !v)} accessibilityLabel="Puan nasıl kazanılır">
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>{tx('Bu hafta {0} puan', [week.total])}</Label>
            <Text style={styles.link}>{showRules ? 'Gizle' : 'Puan nasıl kazanılır?'}</Text>
          </Row>
        </PressScale>
        {showRules && (
          <View style={{ gap: spacing.xs }}>
            {RULES.map(([k, label, rule]) => (
              <Row key={k} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Body style={{ fontSize: 14 }}>{label}</Body>
                  <Body muted style={{ fontSize: 12 }}>{rule}</Body>
                </View>
                <Text style={styles.points}>{week.byKind[k] ?? 0}</Text>
              </Row>
            ))}
            <Body muted style={{ fontSize: 12 }}>Günde en fazla 60, haftada en fazla 300 puan. Puanları sunucu hesaplar.</Body>
          </View>
        )}
      </Card>

      <PressScale onPress={() => router.push('/season')}>
        <Card style={{ borderColor: '#F5B301' }}>
          <Row gap={spacing.sm}>
            <Emoji char="🏆" size={34} />
            <View style={{ flex: 1 }}>
              <Text style={styles.division}>{tx('AYLIK SEZON')}</Text>
              <Body muted style={{ fontSize: 13 }}>Ayın ilk 3'ü kupa ve ödül kazanır. Sıralamanı gör →</Body>
            </View>
          </Row>
        </Card>
      </PressScale>

      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title="Düello at" variant="outline" icon={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} onPress={() => router.push('/duel')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Sıralama" variant="outline" onPress={() => router.push('/leaderboard')} />
        </View>
      </Row>

      {(tier === 'free' || tier === 'pro') && (
        <PressScale onPress={() => router.push('/plans')}>
          <Body muted style={{ fontSize: 13, textAlign: 'center' }}>Plus ve Max: ayda 1 lig kalkanı düşmeni engeller →</Body>
        </PressScale>
      )}
    </Screen>
  );
}

function MemberRow({ row, zone }: { row: LeagueRow; zone: 'up' | 'down' | 'stay' }) {
  const styles = useStyles();
  const colors = useColors();
  const edge = zone === 'up' ? colors.success : zone === 'down' ? colors.danger : 'transparent';
  return (
    <PressScale
      onPress={() => row.username && router.push({ pathname: '/u/[username]', params: { username: row.username } })}
      accessibilityLabel={tx('{0}. sıra, {1} puan', [row.rank, row.points])}
    >
      <View style={[styles.row, { borderLeftColor: edge }, row.is_me && { borderColor: colors.accent, borderLeftColor: edge, backgroundColor: colors.accentSoft }]}>
        <Text style={styles.rank}>{row.rank}</Text>
        <AvatarRing tier={row.tier} size={32} still>
          <Avatar name={row.username} path={row.avatar_url} size={32} />
        </AvatarRing>
        <Text style={styles.name} numberOfLines={1}>
          {row.username ? `@${row.username}` : tx('Üye')}
          {row.is_me ? tx(' (sen)') : ''}
        </Text>
        <Text style={styles.points}>{row.points}</Text>
      </View>
    </PressScale>
  );
}

// Son bakıştan beri sıra değişimi (aynı hafta içinde). Yükselince konfeti + kısa kart.
function useRankMove(rank: number | undefined, zone: 'up' | 'down' | 'stay', week: string) {
  const celebrate = useCelebrate();
  const [last, setLast, loaded] = useStored<string>('league:last-rank', '');
  const [move, setMove] = useState(0);
  useEffect(() => {
    if (!loaded || rank == null) return;
    const key = `${week}|${rank}`;
    if (last === key) return;
    const [w, r] = last.split('|');
    const prev = w === week ? Number(r) : NaN;
    setLast(key);
    if (!prev) return;
    const d = prev - rank;
    // Fark yalnız ilk okumada bir kez hesaplanır (cihaz deposuyla eşitleme).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMove(d);
    if (d <= 0) return;
    if (zone === 'up' && prev > ZONE) {
      celebrate({ title: tx('Yükselme bölgesine girdin'), subtitle: tx('Haftayı ilk {0} içinde bitirirsen bir üst lige çıkarsın.', [ZONE]), emoji: '⚡' });
    } else {
      celebrate({ title: d === 1 ? tx('Bir sıra yükseldin') : tx('{0} sıra yükseldin', [d]), subtitle: tx('Şimdi #{0}', [rank]), emoji: '🔥' });
    }
  }, [loaded, rank, week, last, zone, setLast, celebrate]);
  return move;
}

// Geçen haftanın sonucu: bir kez gösterilir, hikâye olarak paylaşılabilir.
function LastResult() {
  const colors = useColors();
  const styles = useStyles();
  const result = useLeagueResult();
  const [seen, setSeen] = useStored<string>('league:seen-result', '');
  if (!result || seen === result.week) return null;
  const share = () => {
    setSeen(result.week);
    router.push({
      pathname: '/share',
      params: {
        kind: 'league',
        division: String(result.new_division),
        rank: String(result.final_rank),
        size: String(result.size),
        points: String(result.final_points),
        result: result.result,
      },
    });
  };
  if (result.result === 'up') {
    return (
      <CompetitionReveal
        color={DIVISION_COLORS[result.new_division]}
        emoji="🏆"
        eyebrow="Lig atladın"
        title={tx('{0} ligi', [tx(DIVISIONS[result.new_division])])}
        text={tx('Geçen hafta {1} kişi içinde {0}. oldun, {2} puan topladın.', [result.final_rank, result.size, result.final_points])}
        action="Hikâyede paylaş"
        onAction={share}
        onClose={() => {
          setSeen(result.week);
          askReview();
        }}
      />
    );
  }
  const color = result.result === 'down' ? colors.danger : colors.accent;
  const text =
    result.result === 'down'
      ? tx('{0}. oldun, {1} ligine düştün. Bu hafta geri al.', [result.final_rank, tx(DIVISIONS[result.new_division])])
      : result.shield_used
        ? tx('{0}. oldun. Lig kalkanın seni düşmekten korudu.', [result.final_rank])
        : tx('{0}. oldun, {1} liginde kaldın.', [result.final_rank, tx(DIVISIONS[result.division])]);
  return (
    <Card style={{ borderColor: color }}>
      <Label>Geçen hafta</Label>
      <Text style={styles.resultText}>{text}</Text>
      <Body muted style={{ fontSize: 13 }}>{tx('{0} puan, {1} kişi içinde', [result.final_points, result.size])}</Body>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title="Paylaş" onPress={share} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Tamam" variant="outline" onPress={() => setSeen(result.week)} />
        </View>
      </Row>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  medal: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  division: { fontFamily: fonts.display, fontSize: 22, lineHeight: 30, color: colors.text },
  gap: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.textMuted, textAlign: 'center' },
  move: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  moveText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  big: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  zone: { fontFamily: fonts.bodyBold, fontSize: 12, textAlign: 'center', paddingVertical: 4 },
  resultText: { fontFamily: fonts.bodyBold, fontSize: 17, color: colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rank: { fontFamily: fonts.mono, fontSize: 13, color: colors.textMuted, width: 22 },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  points: { fontFamily: fonts.display, fontSize: 18, color: colors.text },
}));
