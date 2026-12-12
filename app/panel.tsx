// Yönetim paneli (kagainz.com/panel): aylık sezon ödülleri, canlı sıralama, kazananlar ve kargo.
// Web'de geniş ekranda da düzgün görünsün diye içerik ortalanır. Sadece koç hesapları.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, Card, EmptyState, Input, Label, Row, Screen, Segmented } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  markShipped,
  saveSeasonPrize,
  seasonKey,
  useClaims,
  useSeason,
  useSeasonPrizes,
  type PrizeClaim,
} from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

const MEDALS = ['🥇', '🥈', '🥉'];
type Winner = { rank: number; points: number; prize: string | null; user_id: string; profiles: { username: string | null } | null };

const monthStart = (offset: number) => {
  const d = new Date();
  return seasonKey(new Date(d.getFullYear(), d.getMonth() + offset, 1, 12));
};
const monthName = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

export default function PanelScreen() {
  const colors = useColors();
  const { isCoach } = useAuth();
  const [offset, setOffset] = useState<'-1' | '0' | '1'>('0');
  const season = monthStart(Number(offset));

  if (!isCoach) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} title="Sadece koçlar" body="Bu panel koç hesaplarına açık." />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', gap: spacing.md }}>
        <Segmented
          options={[
            { value: '-1', label: tx('Geçen ay') },
            { value: '0', label: tx('Bu ay') },
            { value: '1', label: tx('Gelecek ay') },
          ]}
          value={offset}
          onChange={setOffset}
        />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 22, color: colors.text }}>{tx('{0} sezonu', [monthName(season)])}</Text>
        <Prizes season={season} />
        {offset === '0' && <Live />}
        {offset === '-1' && <Winners season={season} />}
      </View>
    </Screen>
  );
}

// 1., 2. ve 3. sıranın ödülü. Ay bitince kazanana otomatik yazılır.
function Prizes({ season }: { season: string }) {
  const { prizes, reload } = useSeasonPrizes(season);
  return (
    <Card>
      <Label>Ödüller</Label>
      <Body muted style={{ fontSize: 13 }}>Ay bitince kazanan bildirim alır ve kargo bilgisini girer. Boş bırakılan sıraya sadece kupa verilir.</Body>
      {prizes == null
        ? null
        : [1, 2, 3].map((place) => (
            <PrizeRow key={`${season}-${place}`} season={season} place={place} initial={prizes.find((p) => p.place === place)} onSaved={reload} />
          ))}
    </Card>
  );
}

function PrizeRow({ season, place, initial, onSaved }: { season: string; place: number; initial?: { title: string; emoji: string }; onSaved: () => void }) {
  const colors = useColors();
  const [emoji, setEmoji] = useState(initial?.emoji ?? '🎁');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const dirty = title.trim() !== (initial?.title ?? '') || emoji !== (initial?.emoji ?? '🎁');
  async function save() {
    setBusy(true);
    const err = await saveSeasonPrize(season, place, title, emoji);
    setBusy(false);
    setMsg(err ?? tx('Kaydedildi'));
    if (!err) onSaved();
  }
  return (
    <View style={{ gap: 6, paddingTop: spacing.sm }}>
      <Row gap={spacing.sm}>
        <Text raw style={{ fontSize: 22 }}>{MEDALS[place - 1]}</Text>
        <View style={{ width: 64 }}>
          <Input value={emoji} onChangeText={setEmoji} maxLength={8} accessibilityLabel="Ödül emojisi" />
        </View>
        <View style={{ flex: 1 }}>
          <Input value={title} onChangeText={setTitle} maxLength={80} placeholder={tx('Örn. 2 kg protein tozu')} accessibilityLabel={tx('{0}. ödül', [place])} />
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{msg ?? ''}</Text>
        <Button title="Kaydet" variant="outline" onPress={save} loading={busy} disabled={!dirty || busy} />
      </Row>
    </View>
  );
}

function Live() {
  const colors = useColors();
  const { rows, error } = useSeason();
  return (
    <Card>
      <Label>Canlı sıralama</Label>
      {error && <Body muted>{error}</Body>}
      {rows?.length === 0 && <Body muted>Bu ay henüz puan yok.</Body>}
      {rows?.slice(0, 10).map((r) => (
        <Row key={r.user_id} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
          <Text raw style={{ fontFamily: fonts.body, fontSize: 15, color: colors.text }}>{`${MEDALS[r.rank - 1] ?? `${r.rank}.`} @${r.username}`}</Text>
          <Text raw style={{ fontFamily: fonts.mono, fontSize: 15, color: colors.text }}>{r.points}</Text>
        </Row>
      ))}
    </Card>
  );
}

// Biten ayın ilk 3'ü ve kargo adresleri.
function Winners({ season }: { season: string }) {
  const colors = useColors();
  const [winners, setWinners] = useState<Winner[] | null>(null);
  const { claims, reload } = useClaims(true);
  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return setWinners([]);
    const { data } = await supabase
      .from('season_results')
      .select('rank, points, prize, user_id, profiles(username)')
      .eq('season', season)
      .lte('rank', 3)
      .order('rank');
    setWinners((data ?? []) as unknown as Winner[]);
  }, [season]);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card>
      <Label>Kazananlar ve kargo</Label>
      {winners?.length === 0 && <Body muted>Bu sezon henüz kapanmadı ya da kimse puan almadı. Sezon ayın 1'i 00:10'da kapanır.</Body>}
      {winners?.map((w) => {
        const c: PrizeClaim | undefined = claims.find((x) => x.season === season && x.user_id === w.user_id);
        return (
          <View key={w.user_id} style={{ gap: 4, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{`${MEDALS[w.rank - 1]} @${w.profiles?.username ?? '?'} · ${w.points}`}</Text>
              <Text raw style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{w.prize ?? tx('Sadece kupa')}</Text>
            </Row>
            {w.prize &&
              (c ? (
                <>
                  <Body raw style={{ fontSize: 13 }}>{`${c.full_name} · ${c.phone}`}</Body>
                  <Body raw muted style={{ fontSize: 13 }}>{c.address}</Body>
                  {c.status === 'shipped' ? (
                    <Body style={{ fontSize: 13, color: colors.success }}>Kargolandı ✓</Body>
                  ) : (
                    <Button
                      title="Kargolandı olarak işaretle"
                      variant="outline"
                      onPress={async () => {
                        await markShipped(season, w.user_id);
                        reload();
                      }}
                    />
                  )}
                </>
              ) : (
                <Body muted style={{ fontSize: 13 }}>Kargo bilgisi bekleniyor.</Body>
              ))}
          </View>
        );
      })}
    </Card>
  );
}
