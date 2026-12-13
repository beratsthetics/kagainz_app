// Topluluk > Akış: bu hafta antrenman yapanlar (sıralama verisi) ve kişiye tebrik.
// Sadece sunucuda zaten herkese açık olan veriyi gösterir: kullanıcı adı, paket, bu haftaki antrenman sayısı.
// Antrenman bazında kart (süre, hacim, rekor, yorum) için ayrı sunucu işi gerekiyor.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import {
  Avatar,
  Body,
  Card,
  Chip,
  EmptyState,
  Heading,
  Icon,
  PressScale,
  ProgressBar,
  Row,
  SkeletonList,
  Tag,
  TierBadge,
} from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { challengeProgress } from '@/lib/challenges';
import { askAccount } from '@/lib/guestGate';
import { tx } from '@/lib/i18n';
import { useLeaderboard } from '@/lib/leaderboard';
import { useProgress } from '@/lib/progress';
import { KUDOS, sendKudos } from '@/lib/social';
import { makeStyles, useColors } from '@/lib/theme';

type Filter = 'following' | 'all';

export function CommunityFeed() {
  const colors = useColors();
  const styles = useStyles();
  const { session } = useAuth();
  const me = session?.user.id;
  const [filter, setFilter] = useState<Filter>('all');
  const { rows, error } = useLeaderboard('week', filter === 'following');
  const [sent, setSent] = useState<Record<string, string>>({});
  const [kudosError, setKudosError] = useState<string | null>(null);
  const { activity } = useProgress();
  const ch = challengeProgress(activity);

  const others = (rows ?? []).filter((r) => !r.is_me);

  async function kudos(target: string, emoji: (typeof KUDOS)[number]) {
    if (!me) return askAccount();
    if (sent[target]) return;
    setSent((s) => ({ ...s, [target]: emoji }));
    const err = await sendKudos(me, target, emoji);
    if (err) {
      setKudosError(err);
      // Bugün zaten tebrik edildiyse işaret kalsın; başka hatada geri al.
      if (!err.includes('zaten')) setSent((s) => ({ ...s, [target]: '' }));
    }
  }

  return (
    <View style={{ gap: spacing.md }}>
      <PressScale onPress={() => router.push('/challenges')}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.eyebrow}>Haftanın meydan okuması</Text>
            {ch.done && (
              <Tag color={colors.success} bg={colors.successSoft}>
                Tamam
              </Tag>
            )}
          </Row>
          <Row gap={spacing.md}>
            <Emoji char={ch.challenge.emoji} size={36} />
            <View style={{ flex: 1 }}>
              <Heading style={{ fontSize: 18 }}>{ch.challenge.title}</Heading>
              <Body muted style={{ fontSize: 13 }}>
                {ch.challenge.description}
              </Body>
            </View>
          </Row>
          <ProgressBar value={ch.value / ch.challenge.target} color={ch.done ? colors.success : colors.accent} height={5} />
        </Card>
      </PressScale>

      <Row gap={spacing.xs} style={{ flexWrap: 'wrap' }}>
        <Chip label={tx('Herkes')} active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label={tx('Takip ettiklerin')} active={filter === 'following'} onPress={() => (me ? setFilter('following') : askAccount())} />
        <View style={{ flex: 1 }} />
        <PressScale onPress={() => router.push('/leaderboard')} style={styles.link}>
          <Text style={styles.linkText}>Sıralama ›</Text>
        </PressScale>
      </Row>

      {kudosError && (
        <PressScale onPress={() => setKudosError(null)}>
          <Body style={{ fontSize: 13, color: colors.danger }}>{kudosError}</Body>
        </PressScale>
      )}

      {rows == null ? (
        <SkeletonList variant="rows" count={3} />
      ) : error ? (
        <Body muted style={{ fontSize: 13 }}>
          {error}
        </Body>
      ) : others.length === 0 ? (
        <EmptyState
          icon={{ ios: 'figure.strengthtraining.traditional', android: 'fitness_center', web: 'fitness_center' }}
          title={tx(filter === 'following' ? 'Takip ettiklerin bu hafta henüz antrenman yapmadı' : 'Bu hafta henüz antrenman yapan yok')}
          body={tx(filter === 'following' ? 'Arkadaşlarını bul, akışın dolsun.' : 'İlk antrenmanı sen kaydet, akışta görün.')}
        />
      ) : (
        others.map((r) => {
          const given = sent[r.user_id];
          return (
            <Card key={r.user_id} style={{ gap: spacing.sm }}>
              <PressScale onPress={() => router.push({ pathname: '/u/[username]', params: { username: r.username } })}>
                <Row gap={spacing.md}>
                  <Avatar name={r.username} path={r.avatar_url} size={42} />
                  <View style={{ flex: 1 }}>
                    <Row gap={spacing.xs}>
                      <Text raw numberOfLines={1} style={styles.name}>
                        @{r.username}
                      </Text>
                      {r.tier !== 'free' && <TierBadge tier={r.tier} />}
                    </Row>
                    <Text style={styles.sub}>{tx('Bu hafta {0}. sırada', [r.rank])}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.big}>{r.value}</Text>
                    <Text style={styles.sub}>{tx('antrenman')}</Text>
                  </View>
                </Row>
              </PressScale>
              <Row gap={spacing.xs}>
                {given ? (
                  <Row gap={6}>
                    <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={14} color={colors.success} />
                    <Text style={[styles.sub, { color: colors.success }]}>{tx('Bugün tebrik ettin {0}', [given])}</Text>
                  </Row>
                ) : (
                  <>
                    <Text style={[styles.sub, { marginRight: spacing.xs }]}>{tx('Tebrik et')}</Text>
                    {KUDOS.map((k) => (
                      <PressScale key={k} accessibilityLabel={tx('Tebrik et')} onPress={() => kudos(r.user_id, k)} style={styles.kudos}>
                        <Text raw style={{ fontSize: 16 }}>
                          {k}
                        </Text>
                      </PressScale>
                    ))}
                  </>
                )}
              </Row>
            </Card>
          );
        })
      )}

      <Card style={{ gap: spacing.xs }}>
        <PressScale onPress={() => router.push('/friends')}>
          <Row gap={spacing.md}>
            <Icon name={{ ios: 'person.2.fill', android: 'group', web: 'group' }} size={18} color={colors.accentBright} />
            <Text style={[styles.name, { flex: 1 }]}>Arkadaşlar</Text>
            <Text style={styles.sub}>›</Text>
          </Row>
        </PressScale>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: spacing.xs }} />
        <PressScale onPress={() => router.push('/invite')}>
          <Row gap={spacing.md}>
            <Icon name={{ ios: 'gift.fill', android: 'redeem', web: 'redeem' }} size={18} color={colors.accentBright} />
            <Text style={[styles.name, { flex: 1 }]}>Arkadaşını davet et</Text>
            <Text style={styles.sub}>›</Text>
          </Row>
        </PressScale>
      </Card>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, flexShrink: 1 },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  big: { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.text },
  link: { paddingHorizontal: spacing.sm, paddingVertical: 6 },
  linkText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  kudos: { width: 36, height: 32, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
}));
