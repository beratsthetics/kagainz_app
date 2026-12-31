import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';
import { LevelBadge, LevelName } from '@/components/Level';
import { shownXp } from '@/lib/levels';

import { AvatarRing, LevelMedals } from '@/components/BadgeMedal';
import { AthleteSections } from '@/components/AthleteSections';
import { PostGrid, StoryHalo } from '@/components/Social';
import { VersusCard } from '@/components/VersusCard';
import { TrophyShelf } from '@/components/TrophyShelf';
import { Avatar, Body, Button, Card, EmptyState, ErrorState, Icon, Label, PressScale, Reveal, Row, Screen, SectionHeader, Sheet, SkeletonList, Tag, TierBadge } from '@/components/ui';
import { fonts, radius, readable, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useProgress } from '@/lib/progress';
import { REPORT_REASONS, reportUser, setBlocked, useIsBlocked, type ReportReason } from '@/lib/moderation';
import { KUDOS, sendKudos, setFollowing, useAthleteStats, usePublicProfile } from '@/lib/social';
import { RELATION_LABEL, relationOf } from '@/lib/friendship';
import { useProfileCounts } from '@/lib/posts';
import { compact } from '@/lib/athlete';
import { createDuel, inviteDuel, shareDuel } from '@/lib/competition';
import { DIVISIONS, DIVISION_COLORS } from '@/lib/league';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [duelBusy, setDuelBusy] = useState(false);
  const me = session?.user.id;
  const [blocked, setBlockedState] = useIsBlocked(me, profile?.id);
  const { stats, error: statsError } = useAthleteStats(profile?.id);
  const { data: counts, setData: setCounts } = useProfileCounts(profile?.id);
  const [unfriendOpen, setUnfriendOpen] = useState(false);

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
    // Arkadaşlıktan çıkmak yanlışlıkla olmasın: önce sorulur.
    if (relationOf(profile.is_following, profile.follows_me) === 'friends' && !unfriendOpen) return setUnfriendOpen(true);
    setUnfriendOpen(false);
    setBusy(true);
    setNotice(null);
    const next = !profile.is_following;
    const err = await setFollowing(me, profile.id, next);
    setBusy(false);
    if (err) return setNotice(err);
    setProfile({ ...profile, is_following: next, followers: profile.followers + (next ? 1 : -1) });
    if (counts && profile.follows_me) setCounts({ ...counts, friends: counts.friends + (next ? 1 : -1) });
  }

  // Takip ilişkisi varsa davet doğrudan bu kişiye bildirim olarak gider (0040); yoksa kod
  // oluşturulur ve paylaşım ekranından gönderilir.
  async function duel() {
    if (!profile) return;
    setDuelBusy(true);
    setNotice(null);
    const direct = profile.is_following || profile.follows_me;
    const r = direct ? await inviteDuel(profile.id) : await createDuel();
    setDuelBusy(false);
    if (r.error) return setNotice(r.error);
    if (direct) return setNotice(tx('@{0} düelloya çağrıldı. Kabul edince 7 gün başlar.', [profile.username]));
    if (r.code) await shareDuel(r.code);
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
    if (err) {
      // Bugün zaten tebrik edildiyse düğmeler kapansın (başka cihazdan gönderilmiş olabilir).
      if (err.includes('zaten')) setProfile({ ...profile, kudos_today: true });
      return setNotice(err);
    }
    bump('kudos');
    setProfile({ ...profile, kudos_today: true });
    setNotice(tx('@{0} tebrik edildi {1}', [profile.username, emoji]));
  }

  const xp = shownXp(profile.xp, profile.role);
  const shown = stats && stats.visible ? stats : null;
  const division = shown?.division ?? null;
  const lang = locale().startsWith('tr') ? 'tr' : 'en';
  const relation = relationOf(profile.is_following, profile.follows_me);
  const story = counts?.has_story ? (counts.story_unseen ? 'unseen' : 'seen') : 'none';
  const avatarSize = story === 'none' ? 88 : 78;

  return (
    <Screen edges={[]}>
      <Stack.Screen
        options={{
          // Kullanıcı adları Latin harfli; Türkçe büyük harf "i"yi "İ" yapıyordu (@MERT.LİFTS).
          title: `@${profile.username}`.toUpperCase(),
          headerRight: !self && me ? () => (
            <PressScale accessibilityLabel="Diğer" onPress={() => setMenuOpen(true)} style={{ padding: 4 }}>
              <Icon name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={20} color={colors.text} />
            </PressScale>
          ) : undefined,
        }}
      />
      <Reveal index={0}>
        <Row gap={spacing.md} style={{ alignItems: 'center' }}>
          <PressScale
            disabled={story === 'none'}
            accessibilityLabel={story === 'none' ? undefined : tx('@{0} hikayesi', [profile.username])}
            onPress={() => router.push({ pathname: '/story/[user]', params: { user: profile.id } })}>
            <StoryHalo state={story} size={88}>
              <AvatarRing tier={profile.tier} xp={xp} size={avatarSize}>
                <Avatar name={profile.username} path={profile.avatar_url} size={avatarSize} />
              </AvatarRing>
            </StoryHalo>
          </PressScale>
          <View style={{ flex: 1, gap: 6 }}>
            <Row gap={8}>
              <LevelName username={profile.username} xp={xp} style={{ fontFamily: fonts.display, fontSize: 26, color: colors.text, flexShrink: 1 }} />
              <LevelBadge xp={xp} size="md" />
            </Row>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              {profile.tier !== 'free' && <TierBadge tier={profile.tier} />}
              {profile.role === 'coach' && (
                <Tag color={colors.accentBright} bg={colors.accentSoft}>
                  Koç
                </Tag>
              )}
              {division != null && (
                <Tag color={readable(DIVISION_COLORS[division], colors)} bg={`${DIVISION_COLORS[division]}22`}>
                  {tx('{0} lig', [tx(DIVISIONS[division])])}
                </Tag>
              )}
              {!!profile.streak && (
                <Tag color={colors.text} bg={colors.surfaceAlt}>
                  {tx('{0} gün seri', [profile.streak])}
                </Tag>
              )}
            </Row>
            {relation === 'incoming' && !self && <Body muted style={{ fontSize: 13 }}>Seni arkadaş olarak eklemek istiyor</Body>}
          </View>
        </Row>
      </Reveal>

      {!self && me && !blocked && (
        <Reveal index={1}>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button
                title={RELATION_LABEL[relation]}
                variant={relation === 'friends' || relation === 'requested' ? 'outline' : 'primary'}
                icon={relation === 'friends' ? { ios: 'person.2.fill', android: 'group', web: 'group' } : relation === 'requested' ? { ios: 'clock', android: 'schedule', web: 'schedule' } : { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' }}
                loading={busy}
                onPress={toggleFollow}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Düello" variant="outline" icon={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} loading={duelBusy} onPress={duel} />
            </View>
          </Row>
        </Reveal>
      )}

      <Reveal index={2}>
        <Card style={{ paddingVertical: spacing.md }}>
          <Row>
            <Stat label="Gönderi" value={counts ? compact(counts.posts, lang) : '–'} />
            <Stat label="Arkadaş" value={counts ? compact(counts.friends, lang) : '–'} />
            <Stat label="Takipçi" value={compact(profile.followers, lang)} />
            <Stat label="Antrenman" value={shown ? compact(shown.workouts, lang) : '–'} />
          </Row>
        </Card>
      </Reveal>

      {!self && me && !blocked && <VersusCard me={me} username={profile.username} theirs={stats} />}

      {me && !blocked && (
        <Reveal index={3}>
          <PostGrid userId={profile.id} self={self} counts={counts} />
        </Reveal>
      )}

      <AthleteSections stats={stats} error={statsError} self={self} />

      <Reveal index={5} style={{ gap: spacing.sm }}>
        <SectionHeader title="Rozetler" />
        <Card>
          <LevelMedals xp={xp} size={44} />
        </Card>
        <TrophyShelf userId={profile.id} />
      </Reveal>

      {!self && me && !blocked && (
        <Reveal index={6}>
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

      {blocked && !self && me && (
        <Body muted style={{ fontSize: 13, textAlign: 'center' }}>Bu kişiyi engelledin. Engeli kaldırmak için sağ üstteki menüyü kullan.</Body>
      )}

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={`@${profile.username}`}>
        <View style={{ gap: spacing.sm }}>
          {!blocked && <MenuRow label="Şikayet et" onPress={() => (setMenuOpen(false), setReportOpen(true))} />}
          <MenuRow label={blocked ? 'Engeli kaldır' : 'Engelle'} danger={!blocked} disabled={busy || blocked == null} onPress={() => (setMenuOpen(false), toggleBlock())} />
        </View>
      </Sheet>

      <Sheet visible={unfriendOpen} onClose={() => setUnfriendOpen(false)} title={tx('@{0} arkadaşlıktan çıkarılsın mı?', [profile.username])}>
        <View style={{ gap: spacing.sm }}>
          <Body muted style={{ fontSize: 14 }}>Arkadaş listenden çıkar ve hikayelerini şeridinde görmezsin. İstersen sonra yeniden ekleyebilirsin.</Body>
          <MenuRow label="Arkadaşlıktan çıkar" danger onPress={toggleFollow} />
          <MenuRow label="Vazgeç" onPress={() => setUnfriendOpen(false)} />
        </View>
      </Sheet>

      <Sheet visible={reportOpen} onClose={() => setReportOpen(false)} title="Neden şikayet ediyorsun?">
        <View style={{ gap: spacing.sm }}>
          {REPORT_REASONS.map(([key, label]) => (
            <PressScale key={key} onPress={() => report(key)}>
              <View style={{ paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{label}</Text>
              </View>
            </PressScale>
          ))}
          <Body muted style={{ fontSize: 12, textAlign: 'center' }}>Şikayetler koça gider; kime şikayet ettiğin karşı tarafa gösterilmez.</Body>
        </View>
      </Sheet>

      {self && <Button title="Arkadaşlarını gör" variant="outline" arrow onPress={() => router.push('/friends')} />}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Text raw style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>
        {value}
      </Text>
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted }}>{label}</Text>
    </View>
  );
}

function MenuRow({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const colors = useColors();
  return (
    <PressScale onPress={onPress} disabled={disabled}>
      <View style={{ paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: danger ? colors.danger : colors.text }}>{label}</Text>
      </View>
    </PressScale>
  );
}
