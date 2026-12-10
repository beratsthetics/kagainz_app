// Düello: davet linkiyle 7 günlük birebir puan yarışı. Puan, düello süresince kazanılan sunucu puanıdır.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Body, Button, Card, EmptyState, Input, Label, PressScale, Row, Screen, SkeletonList } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { createDuel, shareDuel, useDuels, type Duel } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { duelState, timeLeft } from '@/lib/league';
import { makeStyles, useColors } from '@/lib/theme';

export default function DuelScreen() {
  const styles = useStyles();
  const { tier } = useAuth();
  const { duels, error } = useDuels();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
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
  const open = duels?.filter((d) => duelState(d, now) === 'open') ?? [];
  const past = duels?.filter((d) => !['live', 'open'].includes(duelState(d, now))) ?? [];

  return (
    <Screen edges={[]}>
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
          {past.length > 0 && <Section title="Bitenler" items={past} now={now} />}
        </>
      )}
    </Screen>
  );
}

function Section({ title, items, now }: { title: string; items: Duel[]; now: Date }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Label>{title}</Label>
      {items.map((d) => (
        <DuelRow key={d.id} d={d} now={now} />
      ))}
    </View>
  );
}

function DuelRow({ d, now }: { d: Duel; now: Date }) {
  const styles = useStyles();
  const colors = useColors();
  const state = duelState(d, now);
  if (state === 'open') {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body muted style={{ fontSize: 13, flex: 1 }}>Davet gönderildi, kabul bekleniyor.</Body>
          <PressScale onPress={() => shareDuel(d.code)} accessibilityLabel="Linki tekrar paylaş">
            <Text style={styles.link}>Paylaş</Text>
          </PressScale>
        </Row>
      </Card>
    );
  }
  const left = timeLeft(new Date(d.ends_at!).getTime() - now.getTime());
  const status =
    state === 'live'
      ? tx('Bitimine {0}g {1}s', [left.d, left.h])
      : state === 'won'
        ? tx('Kazandın')
        : state === 'lost'
          ? tx('Kaybettin')
          : tx('Berabere');
  const color = state === 'won' ? colors.success : state === 'lost' ? colors.danger : colors.textMuted;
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
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright, padding: 8 },
  name: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  status: { fontFamily: fonts.body, fontSize: 12 },
  score: { fontFamily: fonts.display, fontSize: 24, color: colors.text },
}));
