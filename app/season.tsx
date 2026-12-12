// Aylık sezon: ay boyunca kazanılan lig puanıyla sıralama. Ay sonunda ilk 3 kupa ve
// koçun belirlediği ödülü (protein tozu, kreatin...) alır, 4-10 finalist madalyası.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AvatarRing } from '@/components/BadgeMedal';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Avatar, Body, Button, Card, GradientCard, Input, Label, PressScale, Reveal, Row, Screen, SkeletonList } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { claimPrize, seasonKey, useClaims, useSeason, useSeasonPrizes, useTrophies } from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { useStartWorkout } from '@/lib/startWorkout';
import { useColors } from '@/lib/theme';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function SeasonScreen() {
  const colors = useColors();
  const { session } = useAuth();
  const { rows, error } = useSeason();
  const { prizes } = useSeasonPrizes();
  const start = useStartWorkout();
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const daysLeft = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86400000));
  const me = rows?.find((r) => r.is_me);
  const leader = rows?.[0];
  const gap = me && leader && leader.user_id !== me.user_id ? leader.points - me.points + 1 : null;

  return (
    <Screen edges={[]}>
      <Reveal index={0}>
        <GradientCard vivid colors={['#F5B301', '#E8590C']}>
          <Label style={{ color: '#fff' }}>{tx('{0} sezonu', [now.toLocaleDateString(locale(), { month: 'long' })]).toLocaleUpperCase(locale())}</Label>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text raw style={{ fontFamily: fonts.display, fontSize: 44, color: '#fff' }}>{me ? `#${me.rank}` : '—'}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: '#fff' }}>{me ? tx('{0} sezon puanı', [me.points]) : tx('Bu ay henüz puanın yok')}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text raw style={{ fontFamily: fonts.mono, fontSize: 26, color: '#fff' }}>{daysLeft}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 13, color: '#fff' }}>gün kaldı</Text>
            </View>
          </Row>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#fff' }}>
            {me?.rank === 1 ? tx('Zirvedesin. Ay sonuna kadar yerini koru.') : gap != null ? tx('Zirveye {0} puan var.', [gap]) : tx('İlk puanınla sıralamaya girersin.')}
          </Text>
        </GradientCard>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <Label>Bu ayın ödülleri</Label>
          {[1, 2, 3].map((place) => {
            const p = prizes?.find((x) => x.place === place);
            return (
              <Row key={place} gap={spacing.md} style={{ paddingVertical: 6 }}>
                <Emoji char={MEDALS[place - 1]} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{tx('{0}. sıra', [place])}</Text>
                  <Text raw style={{ fontFamily: fonts.body, fontSize: 14, color: p ? colors.text : colors.textMuted }}>
                    {p ? `${p.emoji} ${p.title} + ${tx('kupa')}` : tx('Kupa · ödül yakında açıklanacak')}
                  </Text>
                </View>
              </Row>
            );
          })}
          <Body muted style={{ fontSize: 12 }}>4-10. sıra finalist madalyası alır. Sezon puanı, ay boyunca ligde kazandığın puandır.</Body>
        </Card>
      </Reveal>

      <ClaimCard userId={session?.user.id} />

      {error && <Body muted>{error}</Body>}
      {rows == null ? (
        <SkeletonList count={5} />
      ) : (
        <View style={{ gap: spacing.xs }}>
          {rows.map((r) => (
            <PressScale key={r.user_id} onPress={() => r.username && router.push({ pathname: '/u/[username]', params: { username: r.username } })}>
              <Row
                gap={spacing.sm}
                style={{
                  padding: spacing.sm,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: r.is_me ? colors.accent : colors.border,
                  backgroundColor: r.is_me ? colors.accentSoft : colors.surface,
                }}>
                <Text raw style={{ width: 30, textAlign: 'center', fontFamily: fonts.mono, fontSize: 16, color: colors.text }}>{MEDALS[r.rank - 1] ?? r.rank}</Text>
                <AvatarRing tier={r.tier} size={32} still>
                  <Avatar name={r.username} path={r.avatar_url} size={32} />
                </AvatarRing>
                <Text raw numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                  {`@${r.username}${r.is_me ? tx(' (sen)') : ''}`}
                </Text>
                <Text raw style={{ fontFamily: fonts.mono, fontSize: 15, color: colors.text }}>{r.points}</Text>
              </Row>
            </PressScale>
          ))}
          {rows.length === 0 && <Body muted style={{ textAlign: 'center' }}>Bu ay henüz kimse puan almadı. İlk sen ol.</Body>}
        </View>
      )}
      {!me && <Button title="Antrenmana başla" arrow onPress={start} />}
    </Screen>
  );
}

// Ödül kazanan üye kargo bilgisini girer.
function ClaimCard({ userId }: { userId?: string }) {
  const colors = useColors();
  const trophies = useTrophies(userId);
  const { claims, reload } = useClaims(!!userId);
  const open = trophies.find((t) => t.prize && !claims.some((c) => c.season === t.season));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return null;
  const ok = name.trim().length >= 3 && phone.trim().length >= 7 && address.trim().length >= 10;
  return (
    <Card style={{ borderColor: colors.accent }}>
      <Row gap={spacing.sm}>
        <Emoji char="🏆" size={34} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{tx('Ödülünü kazandın!')}</Text>
          <Body raw style={{ fontSize: 14 }}>{open.prize}</Body>
        </View>
      </Row>
      <Body muted style={{ fontSize: 13 }}>Kargo için bilgilerini gir. Sadece koç görür.</Body>
      <Input value={name} onChangeText={setName} placeholder={tx('Ad soyad')} autoComplete="name" />
      <Input value={phone} onChangeText={setPhone} placeholder={tx('Telefon')} keyboardType="phone-pad" autoComplete="tel" />
      <Input value={address} onChangeText={setAddress} placeholder={tx('Açık adres, ilçe, il')} multiline autoComplete="street-address" />
      {err && <Body raw style={{ color: colors.danger, fontSize: 13 }}>{err}</Body>}
      <Button
        title="Gönder"
        disabled={!ok || busy}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          const e = await claimPrize(open.season, name, phone, address);
          setBusy(false);
          setErr(e);
          if (!e) reload();
        }}
      />
    </Card>
  );
}
