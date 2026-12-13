import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';
import { LevelBadge, LevelName } from '@/components/Level';
import { shownXp } from '@/lib/levels';

import { AvatarRing, LevelMedals } from '@/components/BadgeMedal';
import { BarChart } from '@/components/Charts';
import { TrophyShelf } from '@/components/TrophyShelf';
import { Avatar, Body, Button, Card, EmptyState, ErrorState, Icon, Label, Mono, PressScale, Reveal, Row, Screen, SectionHeader, Sheet, Skeleton, SkeletonList, Tag, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useProgress } from '@/lib/progress';
import { REPORT_REASONS, reportUser, setBlocked, useIsBlocked, type ReportReason } from '@/lib/moderation';
import { KUDOS, sendKudos, setFollowing, useAthleteStats, usePublicProfile } from '@/lib/social';
import { compact, pickBests, volumeTrend, type AthleteStats } from '@/lib/athlete';
import { createDuel, shareDuel } from '@/lib/competition';
import { exerciseById } from '@/lib/exercises';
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

  // Düello davetle açılır: kod oluşturulur, paylaşım ekranından bu kişiye gönderilir.
  async function duel() {
    setDuelBusy(true);
    setNotice(null);
    const r = await createDuel();
    setDuelBusy(false);
    if (r.error) return setNotice(r.error);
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
    if (err) return setNotice(err);
    bump('kudos');
    setProfile({ ...profile, kudos_today: true });
    setNotice(tx('@{0} tebrik edildi {1}', [profile.username, emoji]));
  }

  const xp = shownXp(profile.xp, profile.role);
  const shown = stats && stats.visible ? stats : null;
  const division = shown?.division ?? null;
  const lang = locale().startsWith('tr') ? 'tr' : 'en';

  return (
    <Screen edges={[]}>
      <Stack.Screen
        options={{
          title: `@${profile.username}`.toLocaleUpperCase(locale()),
          headerRight: !self && me ? () => (
            <PressScale accessibilityLabel="Diğer" onPress={() => setMenuOpen(true)} style={{ padding: 4 }}>
              <Icon name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={20} color={colors.text} />
            </PressScale>
          ) : undefined,
        }}
      />
      <Reveal index={0}>
        <Row gap={spacing.md} style={{ alignItems: 'center' }}>
          <AvatarRing tier={profile.tier} xp={xp} size={88}>
            <Avatar name={profile.username} path={profile.avatar_url} size={88} />
          </AvatarRing>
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
                <Tag color={DIVISION_COLORS[division]} bg={`${DIVISION_COLORS[division]}22`}>
                  {tx('{0} lig', [tx(DIVISIONS[division])])}
                </Tag>
              )}
              {!!profile.streak && (
                <Tag color={colors.text} bg={colors.surfaceAlt}>
                  {tx('{0} gün seri', [profile.streak])}
                </Tag>
              )}
            </Row>
            {profile.follows_me && !self && <Body muted style={{ fontSize: 13 }}>Seni takip ediyor</Body>}
          </View>
        </Row>
      </Reveal>

      {!self && me && !blocked && (
        <Reveal index={1}>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button title={profile.is_following ? 'Takiptesin' : 'Takip et'} variant={profile.is_following ? 'outline' : 'primary'} loading={busy} onPress={toggleFollow} />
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
            <Stat label="Antrenman" value={shown ? compact(shown.workouts, lang) : '–'} />
            <Stat label="Takipçi" value={compact(profile.followers, lang)} />
            <Stat label="Takip" value={compact(profile.following, lang)} />
            <Stat label="Haftalık puan" value={shown ? compact(shown.week_points, lang) : '–'} />
          </Row>
        </Card>
      </Reveal>

      <AthleteSections stats={stats} error={statsError} self={self} />

      <Reveal index={5}>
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
      <Label>{label}</Label>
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

const DAY_MS = 86_400_000;

// Kişisel rekorlar ve 12 haftalık hacim (0038). Sunucuda veri yoksa ya da kişi sıralamada
// görünmeyi kapattıysa yerine kısa bir not çıkar.
function AthleteSections({ stats, error, self }: { stats: AthleteStats | null | undefined; error: string | null; self: boolean }) {
  const colors = useColors();
  if (stats === undefined) {
    return (
      <Reveal index={3}>
        <Skeleton height={96} radius={radius.lg} />
        <Skeleton height={160} radius={radius.lg} />
      </Reveal>
    );
  }
  if (error || !stats) {
    return error ? <Body muted style={{ fontSize: 13, textAlign: 'center' }}>{error}</Body> : null;
  }
  if (!stats.visible) {
    return (
      <Reveal index={3}>
        <Card style={{ alignItems: 'center' }}>
          <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={18} color={colors.textMuted} />
          <Body muted style={{ fontSize: 13, textAlign: 'center' }}>Rekorlar ve antrenman özeti, kullanıcı sıralamada görünmeyi açtıysa gösterilir.</Body>
        </Card>
      </Reveal>
    );
  }
  const bests = pickBests(stats.bests);
  const volume = stats.volume ?? [];
  const trend = volumeTrend(volume);
  const now = Date.now();
  return (
    <>
      <Reveal index={3}>
        <SectionHeader title="Kişisel rekorlar" />
        {bests.length ? (
          <Row gap={spacing.sm}>
            {bests.map((b) => {
              const fresh = now - new Date(b.updated_at).getTime() < 30 * DAY_MS;
              return (
                <Card key={b.exercise_id} style={{ flex: 1, gap: 4, padding: spacing.md }}>
                  <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>
                    {exerciseById(b.exercise_id)?.trName ?? b.exercise_id}
                  </Text>
                  <Row gap={4} style={{ alignItems: 'baseline' }}>
                    <Text raw style={{ fontFamily: fonts.display, fontSize: 24, color: colors.text }}>
                      {Number(b.e1rm).toLocaleString(locale(), { maximumFractionDigits: 1 })}
                    </Text>
                    <Text raw style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted }}>kg</Text>
                  </Row>
                  <Text style={{ fontFamily: fonts.body, fontSize: 11, color: fresh ? colors.success : colors.textDim }}>
                    {fresh ? 'Bu ay yenilendi' : 'Tahmini 1RM'}
                  </Text>
                </Card>
              );
            })}
          </Row>
        ) : (
          <Body muted style={{ fontSize: 13 }}>{self ? 'Ağırlıklı bir antrenman kaydettiğinde rekorların burada görünür.' : 'Henüz rekor yok.'}</Body>
        )}
      </Reveal>

      {volume.length > 0 && (
        <Reveal index={4}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>12 haftalık hacim</Label>
              <Row gap={6}>
                <Mono>{tx('{0} t', [(trend.last / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })])}</Mono>
                {trend.change != null && (
                  <Mono style={{ color: trend.change >= 0 ? colors.success : colors.danger }}>{`${trend.change >= 0 ? '+' : ''}%${Math.abs(trend.change)}`}</Mono>
                )}
              </Row>
            </Row>
            <Body muted style={{ fontSize: 12 }}>Son 4 hafta, önceki 4 haftaya göre</Body>
            <BarChart
              values={volume.map((w) => (Number(w.volume) || 0) / 1000)}
              labels={volume.map((w, i) => (i % 3 === 2 || i === volume.length - 1 ? new Date(`${w.week}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : ''))}
              color={colors.accentBright}
              height={140}
              unit=" t"
              format={(v) => v.toLocaleString(locale(), { maximumFractionDigits: 1 })}
            />
          </Card>
        </Reveal>
      )}
    </>
  );
}
