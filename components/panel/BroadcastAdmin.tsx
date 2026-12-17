// Panel "Bildirim gönder": seçilen gruba push duyurusu, hemen ya da planlı.
// Sunucu (admin_broadcast) koç yetkisini, uzunlukları, hedef grubu ve günde 10 sınırını kendisi denetler.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { fmt, pct, SectionTitle } from '@/components/panel/kit';
import { Text } from '@/components/T';
import { Body, Button, Card, Chip, Input, Label, Row } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { parseTrDateTime } from '@/lib/turkey';
import { useColors } from '@/lib/theme';

type Segment = 'all' | 'free' | 'paid' | 'pro' | 'max' | 'plus' | 'new7' | 'inactive3' | 'inactive7';
const SEGMENTS: [Segment, string][] = [
  ['all', 'Herkes'],
  ['free', 'Ücretsizler'],
  ['paid', 'Ücretliler'],
  ['pro', 'Pro'],
  ['plus', 'Plus'],
  ['max', 'Max'],
  ['new7', 'Son 7 günde katılan'],
  ['inactive3', '3 gündür girmeyen'],
  ['inactive7', '7 gündür girmeyen'],
];
const ROUTES: [string, string][] = [
  ['/', 'Ana sayfa'],
  ['/league', 'Lig'],
  ['/season', 'Sezon'],
  ['/duel', 'Düello'],
  ['/plans', 'Paketler'],
  ['/progress', 'İlerleme'],
];
type When = 'now' | '1h' | 'tomorrow10' | 'tomorrow19' | 'custom';
const WHEN: [When, string][] = [
  ['now', 'Hemen'],
  ['1h', '1 saat sonra'],
  ['tomorrow10', 'Yarın 10:00'],
  ['tomorrow19', 'Yarın 19:00'],
  ['custom', 'Tarih seç'],
];

type Broadcast = {
  id: number;
  title: string;
  body: string;
  route: string | null;
  segment: Segment;
  send_at: string;
  status: 'scheduled' | 'sent' | 'cancelled';
  sent_count: number | null;
  opened: number;
};

function trTomorrowAt(hour: number) {
  const tr = new Date(Date.now() + 3 * 3600_000);
  return new Date(Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate() + 1, hour - 3, 0));
}

function whenDate(w: When, custom: string): Date | null | 'bad' {
  if (w === 'now') return null;
  if (w === '1h') return new Date(Date.now() + 3600_000);
  if (w === 'tomorrow10') return trTomorrowAt(10);
  if (w === 'tomorrow19') return trTomorrowAt(19);
  const d = parseTrDateTime(custom);
  return d && d.getTime() > Date.now() ? d : 'bad';
}

const trTime = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function BroadcastAdmin({ wide }: { wide: boolean }) {
  const colors = useColors();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [segment, setSegment] = useState<Segment>('all');
  const [route, setRoute] = useState('/');
  const [when, setWhen] = useState<When>('now');
  const [custom, setCustom] = useState('');
  const [size, setSize] = useState<number | null>(null);
  const [list, setList] = useState<Broadcast[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    supabase.rpc('admin_broadcasts').then(({ data }) => data && setList(data as Broadcast[]));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    setSize(null);
    supabase.rpc('admin_segment_size', { p_segment: segment }).then(({ data }) => typeof data === 'number' && setSize(data));
  }, [segment]);

  const at = whenDate(when, custom);
  const ready = title.trim().length > 0 && body.trim().length > 0 && at !== 'bad' && !busy;

  async function send() {
    if (!ready) return;
    setBusy(true);
    setNote(null);
    const { error } = await supabase.rpc('admin_broadcast', {
      p_title: title.trim(),
      p_body: body.trim(),
      p_route: route,
      p_segment: segment,
      p_send_at: at ? at.toISOString() : null,
    });
    setBusy(false);
    if (error) return setNote({ ok: false, text: error.message.includes('10 duyuru') ? 'Günde en fazla 10 duyuru gönderebilirsin.' : 'Gönderilemedi. Bağlantını kontrol edip tekrar dene.' });
    setNote({ ok: true, text: at ? `Planlandı: ${trTime(at.toISOString())}` : `Gönderildi: ${fmt(size ?? 0)} kişi` });
    setTitle('');
    setBody('');
    load();
  }

  async function cancel(id: number) {
    await supabase.rpc('admin_cancel_broadcast', { p_id: id });
    load();
  }

  const form = (
    <Card style={{ flex: wide ? 1.3 : undefined }}>
      <Label>Yeni bildirim</Label>
      <Input value={title} onChangeText={setTitle} placeholder="Başlık, ör. Sezonun son 3 günü" maxLength={60} />
      <Input value={body} onChangeText={setBody} placeholder="Metin, ör. Ödül için sıralamanı koru, bugün antrenmanını yap." maxLength={180} multiline style={{ minHeight: 80 }} />
      <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim, textAlign: 'right' }}>
        Başlık {title.length}/60, metin {body.length}/180
      </Text>

      <Label>Kime</Label>
      <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
        {SEGMENTS.map(([k, l]) => (
          <Chip key={k} label={l} active={segment === k} onPress={() => setSegment(k)} />
        ))}
      </Row>
      <Body muted style={{ fontSize: 13 }}>{size == null ? 'Hesaplanıyor...' : `${fmt(size)} kişiye gidecek (koçlar hariç).`}</Body>

      <Label>Dokununca açılacak ekran</Label>
      <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
        {ROUTES.map(([k, l]) => (
          <Chip key={k} label={l} active={route === k} onPress={() => setRoute(k)} />
        ))}
      </Row>

      <Label>Ne zaman</Label>
      <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
        {WHEN.map(([k, l]) => (
          <Chip key={k} label={l} active={when === k} onPress={() => setWhen(k)} />
        ))}
      </Row>
      {when === 'custom' && <Input value={custom} onChangeText={setCustom} placeholder="GG.AA.YYYY SS:DD (Türkiye saati), ör. 20.12.2026 19:30" />}
      {at === 'bad' && custom.length > 0 && <Body style={{ fontSize: 13, color: colors.danger }}>Tarihi GG.AA.YYYY SS:DD olarak, ileri bir zaman yaz.</Body>}
      {at && at !== 'bad' && <Body muted style={{ fontSize: 13 }}>Gönderim: {trTime(at.toISOString())} (Türkiye saati)</Body>}

      <Button title={at ? 'Planla' : 'Şimdi gönder'} onPress={send} loading={busy} disabled={!ready} />
      {note && <Body style={{ fontSize: 13, color: note.ok ? colors.success : colors.danger }}>{note.text}</Body>}
    </Card>
  );

  // Telefonda nasıl görüneceği.
  const preview = (
    <Card style={{ flex: wide ? 1 : undefined }}>
      <Label>Önizleme</Label>
      <View style={{ borderRadius: radius.lg, backgroundColor: colors.surfaceHigh, padding: spacing.md, gap: 4, flexDirection: 'row' }}>
        <View style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 20, color: '#fff' }}>K</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }} numberOfLines={1}>
              {title || 'Başlık'}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim }}>şimdi</Text>
          </Row>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }} numberOfLines={3}>
            {body || 'Bildirim metni burada görünür.'}
          </Text>
        </View>
      </View>
      <Body muted style={{ fontSize: 12 }}>
        Bildirimi kapatmış ya da uygulamayı silmiş üyelere push gitmez; uygulamadaki bildirim listesinde yine görünür.
      </Body>
    </Card>
  );

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle title="Bildirim gönder" sub="Duyuru, hatırlatma ya da geri çağırma. Günde en fazla 10." />
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, alignItems: wide ? 'flex-start' : 'stretch' }}>
        {form}
        {preview}
      </View>
      <Card>
        <Label>Gönderilenler ve planlananlar</Label>
        {!list?.length ? (
          <Body muted>Henüz bildirim yok.</Body>
        ) : (
          list.map((b) => (
            <Row key={b.id} style={{ gap: spacing.md, alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, flexWrap: wide ? 'nowrap' : 'wrap' }}>
              <View style={{ flex: 1, minWidth: 200 }}>
                <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }} numberOfLines={1}>
                  {b.title}
                </Text>
                <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                  {b.body}
                </Text>
              </View>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, width: 130 }}>
                {SEGMENTS.find(([k]) => k === b.segment)?.[1]}
              </Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, width: 110 }}>{trTime(b.send_at)}</Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, width: 170, color: b.status === 'sent' ? colors.text : b.status === 'scheduled' ? colors.gold : colors.textDim }}>
                {b.status === 'sent'
                  ? `${fmt(b.sent_count ?? 0)} kişi, %${pct(b.opened, b.sent_count ?? 0)} açtı`
                  : b.status === 'scheduled'
                    ? 'Planlandı'
                    : 'İptal edildi'}
              </Text>
              {b.status === 'scheduled' ? <Chip label="İptal et" onPress={() => cancel(b.id)} /> : <View style={{ width: 72 }} />}
            </Row>
          ))
        )}
      </Card>
    </View>
  );
}
