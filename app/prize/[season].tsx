// Kazanılan ödül: kargo bilgisi formu (ad, soyad, telefon, il, ilçe, açık adres) ve kargo durumu.
// Bildirimden, ana sayfadaki karttan ya da profildeki "Ödüllerim"den açılır.
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Body, Button, Card, EmptyState, GradientCard, Icon, Input, Label, PressScale, Row, Screen, Sheet, SkeletonList } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { claimPrize, seasonName, trophyEmoji, useMyPrizesState, type ClaimInput } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { formatPhone, isValidPhone, PROVINCES } from '@/lib/turkey';

const EMPTY: ClaimInput = { first_name: '', last_name: '', phone: '', city: '', district: '', address: '' };

export default function PrizeScreen() {
  const colors = useColors();
  const { season } = useLocalSearchParams<{ season: string }>();
  const { list: prizes, loaded } = useMyPrizesState();
  const p = prizes.find((x) => x.season === season);
  const [form, setForm] = useState<ClaimInput>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (p?.claim) setForm({ ...p.claim, phone: formatPhone(p.claim.phone) });
  }, [p?.claim]);

  if (!p && !loaded) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }
  if (!p) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'gift.fill', android: 'redeem', web: 'redeem' }} title="Ödül bulunamadı" body="Bu sezon için kazanılmış bir ödülün görünmüyor." />
        <Button title="Sezona git" onPress={() => router.replace('/season')} />
      </Screen>
    );
  }

  const set = (k: keyof ClaimInput) => (v: string) => setForm((f) => ({ ...f, [k]: k === 'phone' ? formatPhone(v) : v }));
  const errors = {
    first_name: form.first_name.trim().length < 2,
    last_name: form.last_name.trim().length < 2,
    phone: !isValidPhone(form.phone),
    city: !form.city,
    district: form.district.trim().length < 2,
    address: form.address.trim().length < 10,
  };
  const ok = !Object.values(errors).some(Boolean);
  const showForm = !p.expired && (!p.claim || (editing && p.claim.status === 'waiting'));

  async function submit() {
    setBusy(true);
    const e = await claimPrize(p!.season, form);
    setBusy(false);
    setErr(e);
    if (!e) setEditing(false);
  }

  return (
    <Screen edges={[]}>
      <GradientCard vivid colors={['#F5B301', '#E8590C']}>
        <Row gap={spacing.md} style={{ alignItems: 'center' }}>
          <View style={{ width: 84, height: 84, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {p.image ? <Image source={{ uri: p.image }} style={{ width: 84, height: 84 }} contentFit="cover" /> : <Emoji char={trophyEmoji(p.trophy)} size={52} />}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#fff' }}>{tx('{0} sezonu · {1}. sıra', [seasonName(p.season), p.rank])}</Text>
            <Text raw style={{ fontFamily: fonts.display, fontSize: 24, color: '#fff' }}>{p.prize}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: '#fff' }}>{tx('{0} sezon puanı', [p.points])}</Text>
          </View>
        </Row>
      </GradientCard>

      <Steps state={p.claim?.status === 'shipped' ? 2 : p.claim ? 1 : 0} />

      {p.expired && <Body muted>Bu ödülün kargo bilgisi süresi doldu.</Body>}

      {p.claim && !editing && (
        <Card>
          <Label>Teslimat adresi</Label>
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{`${p.claim.first_name} ${p.claim.last_name}`}</Text>
          <Body raw style={{ fontSize: 14 }}>{formatPhone(p.claim.phone)}</Body>
          <Body raw muted style={{ fontSize: 14 }}>{`${p.claim.address}\n${p.claim.district} / ${p.claim.city}`}</Body>
          {p.claim.tracking_code && (
            <Row gap={spacing.sm} style={{ marginTop: spacing.sm }}>
              <Icon name={{ ios: 'shippingbox.fill', android: 'local_shipping', web: 'local_shipping' }} size={18} color={colors.success} />
              <Text raw style={{ fontFamily: fonts.mono, fontSize: 15, color: colors.text }}>{p.claim.tracking_code}</Text>
            </Row>
          )}
          {p.claim.status === 'waiting' && <Button title="Adresi düzenle" variant="outline" onPress={() => setEditing(true)} />}
        </Card>
      )}

      {showForm && (
        <Card>
          <Label>Kargo bilgileri</Label>
          <Row gap={spacing.sm}>
            <Field label="Ad" bad={errors.first_name && !!form.first_name}>
              <Input value={form.first_name} onChangeText={set('first_name')} autoComplete="given-name" textContentType="givenName" maxLength={40} />
            </Field>
            <Field label="Soyad" bad={errors.last_name && !!form.last_name}>
              <Input value={form.last_name} onChangeText={set('last_name')} autoComplete="family-name" textContentType="familyName" maxLength={40} />
            </Field>
          </Row>
          <Field label="Cep telefonu" bad={errors.phone && form.phone.length > 4} hint="Kargo firması teslimat için arayabilir.">
            <Input value={form.phone} onChangeText={set('phone')} placeholder="05XX XXX XX XX" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={14} />
          </Field>
          <Row gap={spacing.sm}>
            <Field label="İl">
              <PressScale onPress={() => setCityOpen(true)} accessibilityLabel={tx('İl seç')}>
                <View style={{ minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text raw style={{ fontFamily: fonts.body, fontSize: 16, color: form.city ? colors.text : colors.textDim }}>{form.city || tx('Seç')}</Text>
                  <Icon name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={16} color={colors.textMuted} />
                </View>
              </PressScale>
            </Field>
            <Field label="İlçe" bad={errors.district && !!form.district}>
              <Input value={form.district} onChangeText={set('district')} maxLength={40} />
            </Field>
          </Row>
          <Field label="Açık adres" bad={errors.address && form.address.length > 0} hint="Mahalle, cadde/sokak, bina ve daire no">
            <Input value={form.address} onChangeText={set('address')} multiline maxLength={300} autoComplete="street-address" textContentType="fullStreetAddress" style={{ minHeight: 88, textAlignVertical: 'top' }} />
          </Field>
          <Body muted style={{ fontSize: 12 }}>Bilgilerin sadece ödülünü göndermek için kullanılır ve yalnızca Kagainz ekibi görür. Gizlilik politikasında ayrıntılar var.</Body>
          {err && <Body raw style={{ color: colors.danger, fontSize: 13 }}>{err}</Body>}
          <Button title={p.claim ? 'Kaydet' : 'Ödülümü gönderin'} arrow disabled={!ok || busy} loading={busy} onPress={submit} />
          {editing && <Button title="Vazgeç" variant="ghost" onPress={() => setEditing(false)} />}
        </Card>
      )}

      <CitySheet open={cityOpen} onClose={() => setCityOpen(false)} onPick={(c) => (setForm((f) => ({ ...f, city: c })), setCityOpen(false))} />
    </Screen>
  );
}

function Field({ label, hint, bad, children }: { label: string; hint?: string; bad?: boolean; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: bad ? colors.danger : colors.textMuted }}>{label}</Text>
      {children}
      {hint && <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textDim }}>{hint}</Text>}
    </View>
  );
}

// Durum çizgisi: Bilgi bekleniyor → Hazırlanıyor → Kargoda.
function Steps({ state }: { state: 0 | 1 | 2 }) {
  const colors = useColors();
  const steps = ['Adres bekleniyor', 'Hazırlanıyor', 'Kargoda'];
  return (
    <Row gap={6}>
      {steps.map((s, i) => (
        <View key={s} style={{ flex: 1, gap: 6 }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= state ? colors.accent : colors.border }} />
          <Text style={{ fontFamily: i === state ? fonts.bodyBold : fonts.body, fontSize: 12, color: i <= state ? colors.text : colors.textDim }}>{s}</Text>
        </View>
      ))}
    </Row>
  );
}

function CitySheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (c: string) => void }) {
  const colors = useColors();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLocaleLowerCase('tr-TR');
    return PROVINCES.filter((p) => p.toLocaleLowerCase('tr-TR').includes(s));
  }, [q]);
  return (
    <Sheet visible={open} onClose={onClose} title="İl seç">
      <Input value={q} onChangeText={setQ} placeholder={tx('Ara')} autoFocus />
      <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
        {list.map((c) => (
          <PressScale key={c} onPress={() => onPick(c)}>
            <View style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <Text raw style={{ fontFamily: fonts.body, fontSize: 16, color: colors.text }}>{c}</Text>
            </View>
          </PressScale>
        ))}
      </ScrollView>
    </Sheet>
  );
}
