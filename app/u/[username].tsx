import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';
import { LevelBadge, LevelName } from '@/components/Level';
import { shownXp } from '@/lib/levels';

import { AvatarRing } from '@/components/BadgeMedal';
import { TrophyShelf } from '@/components/TrophyShelf';
import { Avatar, Body, Button, Card, EmptyState, ErrorState, Label, PressScale, Reveal, Row, Screen, Sheet, SkeletonList, Tag, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useProgress } from '@/lib/progress';
import { REPORT_REASONS, reportUser, setBlocked, useIsBlocked, type ReportReason } from '@/lib/moderation';
import { KUDOS, sendKudos, setFollowing, usePublicProfile } from '@/lib/social';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

export default function UserProfile() {
  const colors = useColors();
  const { username } = useLocalSearchParams<{ username: string }>();
  const { session } = useAuth();
  const { bump } = useProgress();
  const { profile, setProfile, error, reload } = usePublicProfile(username);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const me = session?.user.id;
  const [blocked, setBlockedState] = useIsBlocked(me, profile?.id);

  if (profile === undefined) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }
  if (!profile && error) {
    return (
      <Screen edges={[]}>
        <ErrorState title="Profil açılamadı" body={error} onRetry={reload} />
      </Screen>
    );
  }
  if (!profile) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'person.crop.circle.badge.questionmark', android: 'person_search', web: 'person_search' }} title="Kullanıcı bulunamadı" body="Kullanıcı adı değişmiş ya da hesap silinmiş olabilir." />
      </Screen>
    );
  }

  const self = profile.id === me;

  async function toggleFollow() {
    if (!me || !profile) return;
    setBusy(true);
    setNotice(null);
    const next = !profile.is_following;
    const err = await setFollowing(me, profile.id, next);
    setBusy(false);
    if (err) return setNotice(err);
    setProfile({ ...profile, is_following: next, followers: profile.followers + (next ? 1 : -1) });
  }

  async function report(reason: ReportReason) {
    if (!me || !profile) return;
    setReportOpen(false);
    const err = await reportUser(me, profile.id, reason);
    setNotice(err ?? 'Şikayetin moderatörlere iletildi. Teşekkürler.');
  }

  async function toggleBlock() {
    if (!me || !profile) return;
    setBusy(true);
    setNotice(null);
    const next = !blocked;
    const err = await setBlocked(me, profile.id, next);
    if (!err && next && profile.is_following) {
      // Engellenen kişiyi takipten de çıkar; takip listesinde kalmasın.
      await setFollowing(me, profile.id, false);
      setProfile({ ...profile, is_following: false, followers: profile.followers - 1 });
    }
    setBusy(false);
    if (err) return setNotice(err);
    setBlockedState(next);
    setNotice(next ? 'Engellendi. Sohbette mesajlarını görmeyeceksin.' : 'Engel kaldırıldı.');
  }

  async function kudos(emoji: (typeof KUDOS)[number]) {
    if (!me || !profile) return;
    const err = await sendKudos(me, profile.id, emoji);
    if (err) return setNotice(err);
    bump('kudos');
    setProfile({ ...profile, kudos_today: true });
    setNotice(tx('@{0} tebrik edildi {1}', [profile.username, emoji]));
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: `@${profile.username}`.toLocaleUpperCase(locale()) }} />
      <Reveal index={0}>
        <View style={{ alignItems: 'center', gap: spacing.sm }}>
          <AvatarRing tier={profile.tier} xp={shownXp(profile.xp, profile.role)} size={96}>
            <Avatar name={profile.username} path={profile.avatar_url} size={96} />
          </AvatarRing>
          <Row gap={8}>
            <LevelName username={profile.username} xp={shownXp(profile.xp, profile.role)} style={{ fontFamily: fonts.display, fontSize: 28, color: colors.text }} />
            {profile.tier !== 'free' && <TierBadge tier={profile.tier} />}
            <LevelBadge xp={shownXp(profile.xp, profile.role)} size="md" />
          </Row>
          {profile.role === 'coach' && (
            <Tag color={colors.accentBright} bg={colors.accentSoft}>
              Koç
            </Tag>
          )}
          {profile.follows_me && !self && <Body muted style={{ fontSize: 13 }}>Seni takip ediyor</Body>}
        </View>
      </Reveal>

      <Reveal index={1} style={{ gap: spacing.md }}>
        <Row gap={spacing.sm}>
          <Box label="Takipçi" value={profile.followers} />
          <Box label="Takip" value={profile.following} />
          <Box label="Seri" value={profile.streak ?? '–'} suffix={profile.streak ? ' 🔥' : ''} />
          <Box label="Bu hafta" value={profile.week_workouts ?? '–'} suffix={profile.week_workouts ? ' 💪' : ''} />
        </Row>
        <TrophyShelf userId={profile.id} />
      </Reveal>

      {!self && me && !blocked && (
        <Reveal index={2}>
          <Button title={profile.is_following ? 'Takibi bırak' : 'Takip et'} variant={profile.is_following ? 'outline' : 'primary'} loading={busy} onPress={toggleFollow} />
        </Reveal>
      )}

      {!self && me && !blocked && (
        <Reveal index={3}>
          <Card>
            <Label>Tebrik et</Label>
            <Body muted style={{ fontSize: 13 }}>
              {profile.kudos_today ? 'Bugün tebrik ettin. Yarın yine gönderebilirsin.' : 'Günde bir kez; bildirim olarak gider.'}
            </Body>
            <Row gap={spacing.sm}>
              {KUDOS.map((e) => (
                <PressScale key={e} flex disabled={profile.kudos_today} onPress={() => kudos(e)}>
                  <View
                    style={{
                      alignItems: 'center',
                      paddingVertical: spacing.sm,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceAlt,
                      opacity: profile.kudos_today ? 0.4 : 1,
                    }}>
                    <Text style={{ fontSize: 28 }}>{e}</Text>
                  </View>
                </PressScale>
              ))}
            </Row>
          </Card>
        </Reveal>
      )}

      {notice && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>{notice}</Text>}

      {!self && me && (
        <Row gap={spacing.lg} style={{ justifyContent: 'center' }}>
          {!blocked && (
            <PressScale onPress={() => setReportOpen(true)} style={{ paddingVertical: spacing.sm }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>Şikayet et</Text>
            </PressScale>
          )}
          <PressScale onPress={toggleBlock} disabled={busy || blocked == null} style={{ paddingVertical: spacing.sm }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: blocked ? colors.textMuted : colors.danger }}>
              {blocked ? 'Engeli kaldır' : 'Engelle'}
            </Text>
          </PressScale>
        </Row>
      )}

      <Sheet visible={reportOpen} onClose={() => setReportOpen(false)} title="Neden şikayet ediyorsun?">
        <View style={{ gap: spacing.sm }}>
          {REPORT_REASONS.map(([key, label]) => (
            <PressScale key={key} onPress={() => report(key)}>
              <View style={{ paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{label}</Text>
              </View>
            </PressScale>
          ))}
          <Body muted style={{ fontSize: 12, textAlign: 'center' }}>Şikayetler koçlara gider; kime şikayet ettiğin karşı tarafa gösterilmez.</Body>
        </View>
      </Sheet>

      {self && <Button title="Arkadaşlarını gör" variant="outline" arrow onPress={() => router.push('/friends')} />}
      {profile.streak == null && profile.week_workouts == null && (
        <Body muted style={{ fontSize: 13, textAlign: 'center' }}>
          Seri ve antrenman sayısı, kullanıcı sıralamada görünmeyi açtıysa gösterilir.
        </Body>
      )}
    </Screen>
  );
}

function Box({ label, value, suffix = '' }: { label: string; value: number | string; suffix?: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 4 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>
        {value}
        {suffix}
      </Text>
      <Label>{label}</Label>
    </View>
  );
}
