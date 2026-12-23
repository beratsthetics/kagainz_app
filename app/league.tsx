// Haftalık lig: 25 kişilik grup, pazartesi 00:00 TR sıfırlanır; en fazla ilk 5 yükselir (grubun üçte biri), son 5 düşer.
// Puanları sunucu hesaplar (0031_competition.sql).
import { useTrack } from '@/lib/analytics';
import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AvatarRing } from '@/components/BadgeMedal';
import { CompetitionReveal } from '@/components/CompetitionReveal';
import { Text } from '@/components/T';
import { ChaseStrip } from '@/components/ChaseStrip';
import { CompetitionTabs } from '@/components/CompetitionTabs';
import { Avatar, Body, Button, Card, EmptyState, GradientCard, Icon, Label, PressScale, ProgressBar, Row, Screen, SkeletonList } from '@/components/ui';
import { ZoneLine } from '@/components/ZoneLine';
import { fonts, radius, readable, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useCelebrate } from '@/lib/celebrate';
import { askReview } from '@/lib/review';
import { createDuel, inviteDuel, shareDuel, useLeague, useLeagueResult, useMyDivision, useTodayPoints, useWeekPoints, type LeagueRow } from '@/lib/competition';
import { useFollowList } from '@/lib/social';
import { locale, tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS, LEAGUE_SIZE, nextWeekReset, POINT_RULES as RULES, pointsLeftToday, pointsToPass, promoteSlots, timeLeft, WEEK_CAP, workoutsFor, ZONE, zoneFor } from '@/lib/league';
import { useStartWorkout } from '@/lib/startWorkout';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { plansFor } from '@/lib/routes';


export default function LeagueScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { tier } = useAuth();
  const { rows, error } = useLeague();
  useTrack('league');
  const week = useWeekPoints();
  const today = useTodayPoints();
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
  const myDivision = useMyDivision();
  const division = me?.division ?? myDivision ?? 0;
  const color = DIVISION_COLORS[division];
  const size = rows?.length ?? 0;
  const toPass = me ? pointsToPass(rows!.map((r) => r.points), me.rank - 1) : null;
  const myZone = me ? zoneFor(me.rank, size, me.points, division) : 'stay';
  const move = useRankMove(me?.rank, myZone, nextWeekReset(now).toISOString().slice(0, 10), size);

  return (
    <Screen edges={[]}>
      <LastResult />

      <CompetitionTabs value="league" />

      {/* Lig kartı: lig adı, grup, sıra, haftalık puan çubuğu ve bitime kalan süre. */}
      <GradientCard vivid colors={[`${color}55`, color]}>
        <Row gap={spacing.md}>
          <View style={[styles.medal, { backgroundColor: `${color}24` }]}>
            <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={26} color={readable(color, colors)} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.division}>{tx('{0} ligi', [tx(DIVISIONS[division])])}</Text>
            <Body muted style={{ fontSize: 13 }}>
              {division < DIVISIONS.length - 1
                ? size > 0 && promoteSlots(size) === 0
                  ? tx('{0} kişilik grup · yükselmek için en az 3 kişi gerekir', [size])
                  : tx('{0} kişilik grup · ilk {1} {2} ligine çıkar', [size || LEAGUE_SIZE, promoteSlots(size || LEAGUE_SIZE), tx(DIVISIONS[division + 1])])
                : tx('{0} kişilik grup · en üst lig', [size || LEAGUE_SIZE])}
            </Body>
          </View>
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
                <Text raw style={styles.big}>{`${me.rank}.`}</Text>
              </Row>
              <Text raw style={styles.of}>{`/ ${size}`}</Text>
            </View>
          )}
        </Row>
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body muted style={{ fontSize: 13 }}>{tx('Bu hafta {0} / {1} puan', [week.total, WEEK_CAP])}</Body>
            <Text style={[styles.left, { color: readable(color, colors) }]}>{tx('Bitimine {0}', [leftText])}</Text>
          </Row>
          <ProgressBar value={week.total / WEEK_CAP} color={color} height={8} />
          {today != null && week.loaded && (
            <Text style={[styles.left, { color: readable(color, colors) }]}>
              {pointsLeftToday(today, week.total) > 0
                ? tx('Bugün +{0} puan alınabilir', [pointsLeftToday(today, week.total)])
                : week.total >= WEEK_CAP
                  ? tx('Bu haftanın puan sınırına ulaştın')
                  : tx('Bugünkü puan sınırına ulaştın')}
            </Text>
          )}
        </View>
        {me && (
          <Body style={{ fontSize: 13 }}>
            {myZone === 'up'
              ? 'Yükselme bölgesindesin. Yerini koru.'
              : myZone === 'down'
                ? 'Düşme bölgesindesin. Bir antrenman seni kurtarabilir.'
                : toPass == null
                  ? 'Zirvedesin.'
                  : week.loaded && toPass > WEEK_CAP - week.total
                    ? tx('{0} puan daha alırsan bir sıra yükselirsin.', [toPass])
                    : tx('{0} puanla bir sıra yükselirsin: yaklaşık {1} antrenman.', [toPass, workoutsFor(toPass)])}
          </Body>
        )}
        {me && rows && <ChaseStrip rows={rows} />}
      </GradientCard>

      {error && <Text style={styles.error}>{error}</Text>}

      {rows == null ? (
        <SkeletonList count={6} />
      ) : !me ? (
        <View style={{ gap: spacing.md }}>
          <EmptyState
            icon={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }}
            title="Bu hafta henüz puanın yok"
            body={
              division > 0
                ? tx('Pazar gecesine kadar puan almazsan {0} ligine düşersin. Bir antrenman yerini korur.', [tx(DIVISIONS[division - 1])])
                : 'İlk puanını kazandığında 25 kişilik bir lige yerleşirsin. İlk 5 bir üst lige çıkar.'
            }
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
                {zone === 'down' && prev !== 'down' && <ZoneLine label={tx('Düşme çizgisi')} color={colors.danger} />}
                <MemberRow row={r} zone={zone} />
                {zone === 'up' && rows[i + 1] && zoneFor(rows[i + 1].rank, size, rows[i + 1].points, division) !== 'up' && (
                  <ZoneLine label={tx('Yükselme çizgisi')} color={colors.success} />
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
            <Label>Puan nasıl kazanılır?</Label>
            <Text style={styles.link}>{showRules ? 'Gizle' : 'Göster'}</Text>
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

      <ChallengeCard />

      {(tier === 'free' || tier === 'pro') && (
        <PressScale onPress={() => router.push(plansFor('plus'))}>
          <Body muted style={{ fontSize: 13, textAlign: 'center' }}>Plus ve Max: ayda 1 lig kalkanı düşmeni engeller →</Body>
        </PressScale>
      )}
    </Screen>
  );
}

// Arkadaşına meydan oku: takip ettiklerinden ilk üçü ve davet linkiyle 7 günlük düello.
function ChallengeCard() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const following = useFollowList(session?.user.id, 'following').rows;
  const followers = useFollowList(session?.user.id, 'followers').rows;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());
  // Takip ettiklerin ve seni takip edenler, tekrarsız.
  const friends = [...(following ?? []), ...(followers ?? [])].filter((f, i, all) => all.findIndex((x) => x.id === f.id) === i);
  const shown = friends.slice(0, 3);
  const more = friends.length - shown.length;

  async function start() {
    setBusy(true);
    setErr(null);
    const r = await createDuel();
    setBusy(false);
    if (r.error) return setErr(r.error);
    if (r.code) await shareDuel(r.code);
  }

  async function invite(id: string) {
    setSending(id);
    setErr(null);
    const r = await inviteDuel(id);
    setSending(null);
    if (r.error) return setErr(r.error);
    setSent((prev) => new Set(prev).add(id));
  }

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Arkadaşına meydan oku</Label>
        <PressScale onPress={() => router.push('/friends')}>
          <Text style={styles.link}>Arkadaşlar</Text>
        </PressScale>
      </Row>
      {shown.length > 0 ? (
        <Row gap={spacing.sm}>
          <Row>
            {shown.map((f, i) => (
              <View key={f.id} style={{ marginLeft: i ? -10 : 0, borderRadius: 21, borderWidth: 2, borderColor: colors.surface }}>
                <Avatar name={f.username} path={f.avatar_url} size={38} />
              </View>
            ))}
            {more > 0 && (
              <View style={[styles.more, { marginLeft: -10 }]}>
                <Text raw style={styles.moreText}>{`+${more}`}</Text>
              </View>
            )}
          </Row>
          <Body muted numberOfLines={2} style={{ flex: 1, fontSize: 13 }}>
            {more > 0
              ? tx('{0} ve {1} arkadaş', [shown.map((f) => f.username).join(', '), more])
              : shown.map((f) => f.username).join(', ')}
          </Body>
        </Row>
      ) : (
        <Body muted style={{ fontSize: 13 }}>Davet linkini bir arkadaşına gönder; kabul edince 7 gün boyunca kim daha çok puan toplayacak, görürsünüz.</Body>
      )}
      {friends.length > 0 && (
        <PressScale onPress={() => setPicking((p) => !p)}>
          <Text style={styles.link}>{picking ? tx('Listeyi kapat') : tx('Arkadaşını seç')}</Text>
        </PressScale>
      )}
      {picking &&
        friends.map((f) => (
          <Row key={f.id} gap={spacing.sm}>
            <Avatar name={f.username} path={f.avatar_url} size={32} />
            <Text style={styles.name} numberOfLines={1}>{`@${f.username}`}</Text>
            {sent.has(f.id) ? (
              <Text style={styles.sent}>Davet gitti</Text>
            ) : (
              <Button title="Çağır" variant="outline" loading={sending === f.id} disabled={sending != null} onPress={() => invite(f.id)} />
            )}
          </Row>
        ))}
      <Button title={friends.length ? 'Linkle davet et' : '7 günlük düello başlat'} icon={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} loading={busy} onPress={start} />
      {err && <Text style={styles.error}>{err}</Text>}
      <PressScale onPress={() => router.push('/duel')}>
        <Text style={[styles.link, { textAlign: 'center' }]}>Düellolarım</Text>
      </PressScale>
    </Card>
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
        <Text raw style={styles.name} numberOfLines={1}>
          {`${row.username ? `@${row.username}` : tx('Üye')}${row.is_me ? tx(' (sen)') : ''}`}
        </Text>
        <Text style={styles.points}>{row.points}</Text>
      </View>
    </PressScale>
  );
}

// Son bakıştan beri sıra değişimi (aynı hafta içinde). Yükselince konfeti + kısa kart.
function useRankMove(rank: number | undefined, zone: 'up' | 'down' | 'stay', week: string, size: number) {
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
    if (zone === 'up' && prev > promoteSlots(size)) {
      celebrate({ title: tx('Yükselme bölgesine girdin'), subtitle: tx('Haftayı ilk {0} içinde bitirirsen bir üst lige çıkarsın.', [promoteSlots(size)]), emoji: '⚡' });
    } else {
      celebrate({ title: d === 1 ? tx('Bir sıra yükseldin') : tx('{0} sıra yükseldin', [d]), subtitle: tx('Şimdi #{0}', [rank]), emoji: '🔥' });
    }
  }, [loaded, rank, week, last, zone, size, setLast, celebrate]);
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
  medal: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  division: { fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.text },
  gap: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.textMuted, textAlign: 'center' },
  move: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  moveText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  big: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: colors.text },
  of: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  left: { fontFamily: fonts.bodyBold, fontSize: 13 },
  more: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: colors.surface },
  moreText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  sent: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.success },
  resultText: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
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
  rank: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, width: 22 },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  points: { fontFamily: fonts.display, fontSize: 18, color: colors.text },
}));
