// Aylık sezon: ay boyunca kazanılan lig puanıyla sıralama. Ay sonunda ilk 3 kupa ve
// koçun belirlediği ödülü (protein tozu, kreatin...) alır, 4-10 finalist madalyası.
import { useTrack } from '@/lib/analytics';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { View } from 'react-native';

import { AvatarRing } from '@/components/BadgeMedal';
import { Image } from 'expo-image';

import { Emoji } from '@/components/Emoji';
import { RulesCard } from '@/components/panel/RulesCard';
import { Text } from '@/components/T';
import { CompetitionTabs } from '@/components/CompetitionTabs';
import { Avatar, Body, Button, Card, GradientCard, Label, PressScale, Reveal, Row, Screen, SkeletonList } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { prizeImageUrl, useSeason, useSeasonPrizes } from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { useStartWorkout } from '@/lib/startWorkout';
import { useColors } from '@/lib/theme';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function SeasonScreen() {
  const colors = useColors();
  const { session } = useAuth();
  const { rows, error } = useSeason();
  useTrack('season');
  const { prizes } = useSeasonPrizes();
  const start = useStartWorkout();
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const daysLeft = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86400000));
  const me = rows?.find((r) => r.is_me);
  const leader = rows?.[0];
  const gap = me && leader && leader.user_id !== me.user_id ? leader.points - me.points + 1 : null;
  // Kupa ilk 3'te: podyumun dışındaysan asıl hedef 3. sıradakini geçmek.
  const third = rows?.find((r) => r.rank === 3);
  const podiumGap = me && third && me.rank > 3 ? third.points - me.points + 1 : null;

  return (
    <Screen edges={[]}>
      <CompetitionTabs value="season" />
      <Reveal index={0}>
        <GradientCard vivid colors={['#F5B301', '#E8590C']}>
          <Label style={{ color: '#fff' }}>{tx('{0} sezonu', [now.toLocaleDateString(locale(), { month: 'long' })]).toLocaleUpperCase(locale())}</Label>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text raw style={{ fontFamily: fonts.display, fontSize: 44, color: '#fff' }}>{me ? `#${me.rank}` : '—'}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 14, color: '#fff' }}>{me ? tx('{0} sezon puanı', [me.points]) : tx('Bu ay henüz puanın yok')}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text raw style={{ fontFamily: fonts.display, fontSize: 30, color: '#fff' }}>{daysLeft}</Text>
              <Text style={{ fontFamily: fonts.body, fontSize: 13, color: '#fff' }}>gün kaldı</Text>
            </View>
          </Row>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#fff' }}>
            {me?.rank === 1
              ? tx('Zirvedesin. Ay sonuna kadar yerini koru.')
              : me && me.rank <= 3
                ? tx('Podyumdasın. Zirveye {0} puan var.', [gap ?? 0])
                : podiumGap != null
                  ? tx('Podyuma {0} puan var.', [podiumGap])
                  : gap != null
                    ? tx('Zirveye {0} puan var.', [gap])
                    : tx('İlk puanınla sıralamaya girersin.')}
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
                <View style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {p?.image_path ? (
                    <Image source={{ uri: prizeImageUrl(p.image_path) ?? undefined }} style={{ width: 56, height: 56 }} contentFit="cover" />
                  ) : (
                    <Emoji char={MEDALS[place - 1]} size={30} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Row gap={4}>
                    <Emoji char={MEDALS[place - 1]} size={16} />
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{tx('{0}. sıra', [place])}</Text>
                  </Row>
                  <Text raw style={{ fontFamily: fonts.body, fontSize: 14, color: p ? colors.text : colors.textMuted }}>
                    {p ? `${p.title} + ${tx('kupa')}` : tx('Kupa · ödül yakında açıklanacak')}
                  </Text>
                </View>
              </Row>
            );
          })}
          <Body muted style={{ fontSize: 12 }}>4-10. sıra finalist madalyası alır. Sezon puanı, ay boyunca ligde kazandığın puandır.</Body>
        </Card>
      </Reveal>

      {error && <Body muted>{error}</Body>}
      {rows == null ? (
        <SkeletonList count={5} />
      ) : (
        <View style={{ gap: spacing.xs }}>
          {rows.map((r) => (
            <Fragment key={r.user_id}>
              {r.rank === 4 && <PrizeLine label="Kupa ve ödül çizgisi" color="#F5B301" />}
              {r.rank === 11 && <PrizeLine label="Finalist madalyası çizgisi" color={colors.textMuted} />}
            <PressScale onPress={() => r.username && router.push({ pathname: '/u/[username]', params: { username: r.username } })}>
              <Row
                gap={spacing.sm}
                style={{
                  padding: spacing.sm,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: r.is_me ? colors.accent : colors.border,
                  backgroundColor: r.is_me ? colors.accentSoft : colors.surface,
                }}>
                <Text raw style={{ width: 30, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{MEDALS[r.rank - 1] ?? r.rank}</Text>
                <AvatarRing tier={r.tier} size={32} still>
                  <Avatar name={r.username} path={r.avatar_url} size={32} />
                </AvatarRing>
                <Text raw numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                  {`${r.username ? `@${r.username}` : tx('Üye')}${r.is_me ? tx(' (sen)') : ''}`}
                </Text>
                <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{r.points}</Text>
              </Row>
            </PressScale>
            </Fragment>
          ))}
          {rows.length === 0 && <Body muted style={{ textAlign: 'center' }}>Bu ay henüz kimse puan almadı. İlk sen ol.</Body>}
        </View>
      )}
      {rows != null && !me && <Button title="Antrenmana başla" arrow onPress={start} />}
      <RulesCard />
    </Screen>
  );
}

// Ödül sınırı: ilk 3 kupa ve ödül, 4-10 finalist madalyası alır. Lig çizgileriyle aynı dilde ince çizgi.
function PrizeLine({ label, color }: { label: string; color: string }) {
  return (
    <Row gap={spacing.xs} style={{ paddingVertical: 4 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: `${color}66` }} />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color }}>{tx(label)}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: `${color}66` }} />
    </Row>
  );
}
