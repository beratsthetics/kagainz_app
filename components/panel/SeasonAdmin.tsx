// Panel > Sezon ve ödüller: ayın 1-3. ödülü (fotoğraf + ad), canlı sıralama, kazananlar ve kargo.
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Body, Button, Card, Input, Label, Row, Segmented } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import {
  markShipped,
  prizeImageUrl,
  saveSeasonPrize,
  seasonKey,
  seasonName,
  uploadPrizeImage,
  useSeason,
  useSeasonPrizes,
  useWinners,
  type SeasonPrize,
  type Winner,
} from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { pickImage } from '@/lib/media';
import { useColors } from '@/lib/theme';
import { formatPhone } from '@/lib/turkey';

const MEDALS = ['🥇', '🥈', '🥉'];
const monthStart = (offset: number) => {
  const d = new Date();
  return seasonKey(new Date(d.getFullYear(), d.getMonth() + offset, 1, 12));
};

export function SeasonAdmin({ wide }: { wide: boolean }) {
  const [offset, setOffset] = useState<'-1' | '0' | '1'>('0');
  const season = monthStart(Number(offset));
  const { prizes, reload } = useSeasonPrizes(season);
  return (
    <View style={{ gap: spacing.md }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 24, color: useColors().text }}>{tx('{0} sezonu', [seasonName(season)])}</Text>
        <View style={{ width: 340, maxWidth: '100%' }}>
          <Segmented
            options={[
              { value: '-1', label: tx('Geçen ay') },
              { value: '0', label: tx('Bu ay') },
              { value: '1', label: tx('Gelecek ay') },
            ]}
            value={offset}
            onChange={setOffset}
          />
        </View>
      </Row>
      <Body muted style={{ fontSize: 13 }}>
        Ay bitince (ayın 1'i 00:10) ilk 3 kupa ve buradaki ödülü kazanır, bildirim alır ve kargo bilgisini girer. Boş bırakılan sıraya sadece kupa verilir. Ödülü ay bitmeden kaydet.
      </Body>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
        {[1, 2, 3].map((place) => (
          <View key={`${season}-${place}`} style={{ flex: 1 }}>
            <PrizeEditor season={season} place={place} initial={prizes?.find((p) => p.place === place)} loaded={prizes != null} onSaved={reload} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, alignItems: 'flex-start' }}>
        {offset === '0' && (
          <View style={{ flex: 1, width: '100%' }}>
            <Live />
          </View>
        )}
        {offset === '-1' && (
          <View style={{ flex: 2, width: '100%' }}>
            <Winners season={season} />
          </View>
        )}
      </View>
    </View>
  );
}

function PrizeEditor({ season, place, initial, loaded, onSaved }: { season: string; place: number; initial?: SeasonPrize; loaded: boolean; onSaved: () => void }) {
  const colors = useColors();
  const [title, setTitle] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'photo' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    setTitle(initial?.title ?? '');
    setImage(initial?.image_path ?? null);
  }, [initial?.title, initial?.image_path, loaded]);
  const dirty = title.trim() !== (initial?.title ?? '') || image !== (initial?.image_path ?? null);

  async function photo() {
    const a = await pickImage(false, true);
    if (!a?.base64) return;
    if ((a.fileSize ?? 0) > 1024 * 1024 || a.base64.length > 1.4 * 1024 * 1024) return setMsg(tx('Fotoğraf 1 MB\'tan küçük olmalı.'));
    setBusy('photo');
    const r = await uploadPrizeImage(season, place, a.base64, a.mimeType);
    setBusy(null);
    if ('error' in r) return setMsg(r.error ?? null);
    setImage(r.path!);
    setMsg(tx('Fotoğraf yüklendi, kaydetmeyi unutma.'));
  }
  async function save() {
    setBusy('save');
    const err = await saveSeasonPrize(season, place, title, title.trim() ? image : null);
    setBusy(null);
    setMsg(err ?? tx('Kaydedildi ✓'));
    if (!err) onSaved();
  }
  const url = prizeImageUrl(image);
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={6}>
          <Emoji char={MEDALS[place - 1]} size={24} />
          <Label>{tx('{0}. sıra ödülü', [place])}</Label>
        </Row>
      </Row>
      <View style={{ height: 150, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {url ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="contain" /> : <Body muted style={{ fontSize: 13 }}>Fotoğraf yok</Body>}
      </View>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title={url ? 'Fotoğrafı değiştir' : 'Fotoğraf yükle'} variant="outline" onPress={photo} loading={busy === 'photo'} disabled={!!busy} />
        </View>
        {url && <Button title="Kaldır" variant="ghost" onPress={() => setImage(null)} disabled={!!busy} />}
      </Row>
      <Input value={title} onChangeText={setTitle} maxLength={80} placeholder={tx('Ödül adı, ör. 2 kg whey protein')} accessibilityLabel={tx('{0}. ödül adı', [place])} />
      <Button title="Kaydet" onPress={save} loading={busy === 'save'} disabled={!dirty || !!busy} />
      {msg && <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{msg}</Text>}
    </Card>
  );
}

function Live() {
  const colors = useColors();
  const { rows, error } = useSeason();
  return (
    <Card>
      <Label>Canlı sıralama (ilk 50)</Label>
      {error && <Body muted>{error}</Body>}
      {rows?.length === 0 && <Body muted>Bu ay henüz puan yok.</Body>}
      {rows?.filter((r) => r.rank <= 50).map((r) => (
        <Row key={r.user_id} style={{ justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Text raw style={{ width: 44, fontFamily: fonts.mono, fontSize: 14, color: colors.textMuted }}>{MEDALS[r.rank - 1] ?? `${r.rank}.`}</Text>
          <Text raw numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{`@${r.username}`}</Text>
          <Text raw style={{ width: 70, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{r.tier}</Text>
          <Text raw style={{ width: 60, textAlign: 'right', fontFamily: fonts.mono, fontSize: 14, color: colors.text }}>{r.points}</Text>
        </Row>
      ))}
    </Card>
  );
}

function Winners({ season }: { season: string }) {
  const { winners, reload } = useWinners(season);
  return (
    <Card>
      <Label>Kazananlar ve kargo</Label>
      {winners?.length === 0 && <Body muted>Bu sezon henüz kapanmadı ya da kimse puan almadı.</Body>}
      {winners?.map((w) => <WinnerRow key={w.user_id} w={w} season={season} onDone={reload} />)}
    </Card>
  );
}

function WinnerRow({ w, season, onDone }: { w: Winner; season: string; onDone: () => void }) {
  const colors = useColors();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const c = w.claim;
  const full = c ? `${c.first_name} ${c.last_name}\n${formatPhone(c.phone)}\n${c.address}\n${c.district} / ${c.city}` : '';
  return (
    <View style={{ gap: 6, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
        <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{`${MEDALS[w.rank - 1] ?? `${w.rank}.`} @${w.username ?? '?'} · ${w.points}`}</Text>
        <Text raw style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{w.prize ?? (w.rank <= 3 ? tx('Sadece kupa') : tx('Finalist madalyası'))}</Text>
      </Row>
      {w.flagged > 0 && (
        <Body raw style={{ fontSize: 13, color: colors.danger }}>
          {tx('{0} şüpheli antrenman ({1} antrenmandan). Ödülü göndermeden önce kayıtlarına bak.', [String(w.flagged), String(w.workouts)])}
        </Body>
      )}
      {w.prize && !c && <Body muted style={{ fontSize: 13 }}>Kargo bilgisi bekleniyor.</Body>}
      {c && (
        <>
          <Body raw style={{ fontSize: 13 }}>{full}</Body>
          <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
            <Button title="Adresi kopyala" variant="outline" onPress={() => Clipboard.setStringAsync(full).then(() => setMsg(tx('Kopyalandı')))} />
            {c.status === 'shipped' ? (
              <Body style={{ fontSize: 13, color: colors.success }}>{tx('Kargolandı ✓ {0}', [c.tracking_code ?? ''])}</Body>
            ) : (
              <>
                <View style={{ width: 200 }}>
                  <Input value={code} onChangeText={setCode} placeholder={tx('Takip no (isteğe bağlı)')} maxLength={40} />
                </View>
                <Button
                  title="Kargoya verildi"
                  loading={busy}
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    const e = await markShipped(season, w.user_id, code);
                    setBusy(false);
                    setMsg(e);
                    if (!e) onDone();
                  }}
                />
              </>
            )}
          </Row>
          {msg && <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{msg}</Text>}
        </>
      )}
    </View>
  );
}
