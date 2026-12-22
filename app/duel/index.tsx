// Düello: davet linkiyle 7 günlük birebir puan yarışı. Puan, düello süresince kazanılan sunucu puanıdır.
import { askReview } from '@/lib/review';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CompetitionReveal } from '@/components/CompetitionReveal';
import { DuelInvites } from '@/components/DuelInvites';
import { Text } from '@/components/T';
import { CompetitionTabs } from '@/components/CompetitionTabs';
import { Avatar, Body, Button, Card, EmptyState, Input, Label, PressScale, Row, Screen, SkeletonList } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useCelebrate } from '@/lib/celebrate';
import { createDuel, inviteDuel, shareDuel, useDuels, type Duel } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { duelState, timeLeft } from '@/lib/league';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';

const RESULT = {
  won: { emoji: '🥇', eyebrow: 'Düelloyu kazandın', calm: false },
  lost: { emoji: '⚔️', eyebrow: 'Düello bitti', calm: true },
  draw: { emoji: '⚔️', eyebrow: 'Düello berabere', calm: true },
} as const;
const RESULT_TEXT = {
  won: '{0} karşısında 7 günü {1} puan önde bitirdin.',
  lost: '{0} bu kez {1} puan önde bitirdi. Rövanşta geri al.',
  draw: '{0} ile 7 gün sonunda eşitsiniz. Rövanş kazananı belirler.',
} as const;

export default function DuelScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { tier } = useAuth();
  const { duels, error } = useDuels();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rematching, setRematching] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const clean = code.trim().toLowerCase().replace(/[^a-f0-9]/g, '');
  const now = new Date();

  async function start() {
    setBusy(true);
    setErr(null);
    const r = await createDuel();
    setBusy(false);
    if (r.error) return setErr(r.error);
    if (r.code) await shareDuel(r.code);
  }

  const live = duels?.filter((d) => duelState(d, now) === 'live') ?? [];
  const open = duels?.filter((d) => duelState(d, now) === 'open' && !d.incoming) ?? [];
  const past = duels?.filter((d) => !['live', 'open'].includes(duelState(d, now))) ?? [];
  useLeadChange(live);
  // Biten düellonun sonucu iki tarafa da bir kez gösterilir; bir haftadan eski sonuçlar açılmaz.
  const [seen, setSeen, seenLoaded] = useStored<number[]>('duel:seen-wins', []);
  const result = seenLoaded ? past.find((d) => !seen.includes(d.id) && now.getTime() - new Date(d.ends_at!).getTime() < 7 * 86_400_000) : undefined;
  const outcome = result ? duelState(result, now) : null;
  const closeResult = () => {
    if (!result) return;
    setSeen((ids) => [...ids.slice(-49), result.id]);
    if (outcome === 'won') askReview();
  };

  async function rematch(d: Duel) {
    if (!d.them_id) return start();
    setRematching(d.id);
    setErr(null);
    setNotice(null);
    const r = await inviteDuel(d.them_id);
    setRematching(null);
    if (r.error) return setErr(r.error);
    setNotice(tx('{0} rövanşa çağrıldı. Kabul edince 7 gün başlar.', [d.them_username ? `@${d.them_username}` : tx('Rakibin')]));
  }

  return (
    <Screen edges={[]}>
      <CompetitionTabs value="duel" />
      {result && outcome && (
        <CompetitionReveal
          {...RESULT[outcome as keyof typeof RESULT]}
          color={outcome === 'won' ? colors.success : outcome === 'lost' ? colors.danger : colors.accent}
          title={`${result.my_points} : ${result.their_points}`}
          text={tx(RESULT_TEXT[outcome as keyof typeof RESULT], [result.them_username ? `@${result.them_username}` : tx('Rakibin'), Math.abs(result.my_points - result.their_points)])}
          action="Rövanş iste"
          onAction={() => {
            closeResult();
            rematch(result);
          }}
          onClose={closeResult}
        />
      )}
      <DuelInvites duels={duels} />
      {notice && <Text style={styles.notice}>{notice}</Text>}
      <Card>
        <Label>Nasıl çalışır?</Label>
        <Body style={{ fontSize: 14 }}>Linki bir arkadaşına gönder. Kabul ettiği andan itibaren 7 gün boyunca en çok lig puanı alan kazanır.</Body>
        <Button title="Düello başlat" arrow loading={busy} onPress={start} />
        {tier === 'free' && (
          <PressScale onPress={() => router.push('/plans')}>
            <Body muted style={{ fontSize: 12 }}>Ücretsiz üyelikte haftada 1 düello. Sınırsız düello Pro ile →</Body>
          </PressScale>
        )}
        {(err || error) && <Text style={styles.error}>{err ?? error}</Text>}
      </Card>

      <Card>
        <Label>Davet kodun mu var?</Label>
        <Row gap={spacing.sm}>
          <Input
            style={{ flex: 1 }}
            value={code}
            onChangeText={setCode}
            placeholder="Kod (ör. 42DF4D70)"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={8}
            accessibilityLabel="Düello kodu"
          />
          <Button title="Aç" disabled={clean.length !== 8} onPress={() => router.push({ pathname: '/duel/[code]', params: { code: clean } })} />
        </Row>
      </Card>

      {duels == null ? (
        <SkeletonList count={3} />
      ) : duels.length === 0 ? (
        <EmptyState icon={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} title="Henüz düellon yok" body="İlk düellonu başlat, arkadaşını çağır." />
      ) : (
        <>
          {live.length > 0 && <Section title="Devam eden" items={live} now={now} />}
          {open.length > 0 && <Section title="Kabul bekleyen" items={open} now={now} />}
          {past.length > 0 && <Section title="Bitenler" items={past} now={now} onRematch={rematch} rematching={rematching} />}
        </>
      )}
    </Screen>
  );
}

// Devam eden düelloda öne geçince konfeti + kısa kart. Son bilinen fark cihazda tutulur.
function useLeadChange(live: Duel[]) {
  const celebrate = useCelebrate();
  const [lead, setLead, loaded] = useStored<Record<string, number>>('duel:lead', {});
  const sig = live.map((d) => `${d.id}:${Math.sign(d.my_points - d.their_points)}`).join(',');
  useEffect(() => {
    if (!loaded || !live.length) return;
    const next: Record<string, number> = {};
    for (const d of live) {
      const sign = Math.sign(d.my_points - d.their_points);
      next[d.id] = sign;
      if (sign > 0 && d.id in lead && lead[d.id] <= 0) {
        celebrate({
          title: tx('Öne geçtin'),
          subtitle: tx('{0} karşısında {1} : {2}', [d.them_username ? `@${d.them_username}` : tx('Rakibin'), d.my_points, d.their_points]),
          emoji: '⚡',
        });
      }
    }
    if (Object.keys(next).some((k) => lead[k] !== next[k])) setLead(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, sig]);
}

type RematchProps = { onRematch?: (d: Duel) => void; rematching?: number | null };

function Section({ title, items, now, ...rematch }: { title: string; items: Duel[]; now: Date } & RematchProps) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Label>{title}</Label>
      {items.map((d) => (
        <DuelRow key={d.id} d={d} now={now} {...rematch} />
      ))}
    </View>
  );
}

function DuelRow({ d, now, onRematch, rematching }: { d: Duel; now: Date } & RematchProps) {
  const styles = useStyles();
  const colors = useColors();
  const state = duelState(d, now);
  if (state === 'open') {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body muted style={{ fontSize: 13, flex: 1 }}>
            {d.them_username ? tx('@{0} çağrıldı, kabul bekleniyor.', [d.them_username]) : tx('Davet gönderildi, kabul bekleniyor.')}
          </Body>
          <PressScale onPress={() => shareDuel(d.code)} accessibilityLabel="Linki tekrar paylaş">
            <Text style={styles.link}>Paylaş</Text>
          </PressScale>
        </Row>
      </Card>
    );
  }
  const left = timeLeft(new Date(d.ends_at!).getTime() - now.getTime());
  const diff = d.my_points - d.their_points;
  const status =
    state === 'live'
      ? (diff > 0 ? tx('{0} puan öndesin', [diff]) : diff < 0 ? tx('{0} puan gerisindesin', [-diff]) : tx('Başa baş')) +
        ', ' +
        tx('{0}g {1}s kaldı', [left.d, left.h])
      : state === 'won'
        ? tx('Kazandın')
        : state === 'lost'
          ? tx('Kaybettin')
          : tx('Berabere');
  const color =
    state === 'won' || (state === 'live' && diff > 0) ? colors.success : state === 'lost' || (state === 'live' && diff < 0) ? colors.danger : colors.textMuted;
  const total = d.my_points + d.their_points;
  const share = total > 0 ? d.my_points / total : 0.5;
  return (
    <Card>
      <Row gap={spacing.sm}>
        <Avatar name={d.them_username} path={d.them_avatar} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>{d.them_username ? `@${d.them_username}` : tx('Üye')}</Text>
          <Text style={[styles.status, { color }]}>{status}</Text>
        </View>
        <Text style={styles.score} accessibilityLabel={tx('Sen {0}, rakip {1}', [d.my_points, d.their_points])}>
          {d.my_points}
          <Text style={{ color: colors.textMuted }}> : {d.their_points}</Text>
        </Text>
      </Row>
      {onRematch && (
        <Button title="Rövanş iste" variant="outline" loading={rematching === d.id} disabled={rematching != null} onPress={() => onRematch(d)} />
      )}
      {state === 'live' && (
        <View style={styles.tug} accessible={false}>
          <View style={{ flex: Math.max(0.04, share), backgroundColor: diff >= 0 ? colors.success : colors.accent }} />
          <View style={[styles.tugMid, { backgroundColor: colors.surface }]} />
          <View style={{ flex: Math.max(0.04, 1 - share), backgroundColor: diff < 0 ? colors.danger : colors.borderStrong }} />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
  notice: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.success, textAlign: 'center' },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright, padding: 8 },
  name: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  status: { fontFamily: fonts.body, fontSize: 12 },
  tug: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
  tugMid: { width: 2 },
  score: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
}));
