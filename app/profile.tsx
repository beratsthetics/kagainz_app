import { MyPrizes } from '@/components/PrizeBanner';
import { TrophyShelf } from '@/components/TrophyShelf';
import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/T';
import { Emoji } from '@/components/Emoji';
import { AthleteSections } from '@/components/AthleteSections';
import { MembershipCard } from '@/components/AccountSettings';
import { AvatarRing, BadgeMedal } from '@/components/BadgeMedal';
import { useWeights } from '@/components/WeightSheet';
import { exerciseById } from '@/lib/exercises';
import { weightTrend } from '@/lib/weight';
import { useWorkouts, workoutMeta } from '@/lib/workouts';
import { LevelBadge } from '@/components/Level';
import { levelOf, MAX_LEVEL, shownXp, xpFor } from '@/lib/levels';

import {
  Avatar,
  Body,
  Button,
  Card,
  GradientCard,
  Hero,
  Icon,
  Label,
  Mono,
  PressScale,
  Reveal,
  Row,
  Screen,
  SectionHeader,
  Skeleton,
  Tag,
  TierBadge,
  type IconName,
} from '@/components/ui';
import { fonts, radius, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDuels, useLeague, useWeekPoints } from '@/lib/competition';
import { DIVISION_COLORS, DIVISIONS, duelRecord } from '@/lib/league';
import { pickImage, removeAvatar, uploadAvatar } from '@/lib/media';
import { BADGES, useProgress } from '@/lib/progress';
import { useAthleteStats, usePublicProfile } from '@/lib/social';
import { dayKey } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

const CHECK: IconName = { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' };

export default function ProfileScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session } = useAuth();

  if (!session) {
    return (
      <Screen edges={[]}>
        <Reveal index={0}>
          <Hero lines={['Hesabını', 'oluştur']} size={52} />
        </Reveal>
        <Reveal index={1}>
          <Body muted>Makrolarını hesaplamak, ilerlemeni kaydetmek ve toplulukta yazmak için e-posta, telefon ya da Google ile giriş yap.</Body>
        </Reveal>
        <Reveal index={2}>
          <Card glow>
            {['Google, e-posta ya da telefonla saniyeler içinde', 'Günlüğün, antrenmanların ve rozetlerin her cihazda', 'Toplulukta kendi kullanıcı adın'].map(
              (t) => (
                <Row key={t} gap={8}>
                  <Icon name={CHECK} size={16} color={colors.success} />
                  <Body style={{ fontSize: 14 }}>{t}</Body>
                </Row>
              ),
            )}
            <View style={{ marginTop: spacing.sm }}>
              <Button title="Giriş yap / Kayıt ol" arrow onPress={() => router.push('/auth')} />
            </View>
          </Card>
        </Reveal>
        <Reveal index={3}>
          <MembershipCard />
        </Reveal>
      </Screen>
    );
  }

  return <MemberProfile />;
}


// Üyenin kendi profili (demo "Sporcu profili" düzeni): renkli başlık, seviye ve rozetler, dört sayı,
// rekorlar ve 12 haftalık hacim, rozet vitrini ve son antrenmanlar. Ayarlar sağ üstteki dişlide.
function MemberProfile() {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
  const { stats, unlocked } = useProgress();
  const { program } = useWorkouts();
  const { rows } = useLeague();
  const { profile: pub } = usePublicProfile(profile?.username ?? undefined);
  const { stats: athlete, error: athleteError } = useAthleteStats(session?.user.id);
  if (!session) return null;
  const xp = shownXp(profile?.xp, profile?.role);
  const level = levelOf(xp);
  const pct = level >= MAX_LEVEL ? 100 : Math.floor((((xp ?? 0) - xpFor(level)) / (xpFor(level + 1) - xpFor(level))) * 100);
  const me = rows?.find((r) => r.is_me);
  const serverBests = !!athlete && athlete.visible && athlete.bests.length > 0;

  return (
    <Screen edges={[]}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <PressScale accessibilityLabel={tx('Ayarlar')} onPress={() => router.push('/settings')} style={{ padding: 4 }}>
              <Icon name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={20} color={colors.text} />
            </PressScale>
          ),
        }}
      />
      <Reveal index={0}>
        <GradientCard vivid colors={tierColors[tier === 'free' ? 'pro' : tier]}>
          <Row gap={spacing.md} style={{ alignItems: 'flex-end' }}>
            <ProfilePhoto size={88} />
            <View style={{ flex: 1, gap: 4, paddingBottom: 6 }}>
              <Mono style={{ color: colors.accentBright, fontSize: 11 }}>
                {level >= MAX_LEVEL ? tx('LV {0} · en üst seviye', [level]) : tx('LV {0} · %{1} → LV {2}', [level, pct, level + 1])}
              </Mono>
              <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.username}>
                {profile?.username ? `@${profile.username}` : tx('kullanıcı adı yok')}
              </Text>
            </View>
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <TierBadge tier={tier} />
            <LevelBadge xp={xp} size="md" />
            {me && (
              <Tag color={DIVISION_COLORS[me.division]} bg={`${DIVISION_COLORS[me.division]}22`}>
                {tx('{0} lig · {1}.', [tx(DIVISIONS[me.division]), me.rank])}
              </Tag>
            )}
          </Row>
          {program.days.length > 0 && <Body muted style={{ fontSize: 14 }}>{tx('Haftada {0} gün antrenman · {1}', [program.days.length, tx(program.name)])}</Body>}
          <Mono style={{ color: colors.textMuted }}>
            {session.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : (session.user.email ?? '')}
          </Mono>
          {profile?.username ? (
            <Row gap={spacing.sm}>
              <View style={{ flex: 1 }}>
                <Button title="Herkese açık profil" variant="outline" onPress={() => router.push({ pathname: '/u/[username]', params: { username: profile.username! } })} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Arkadaşlar" variant="outline" onPress={() => router.push('/friends')} />
              </View>
            </Row>
          ) : (
            <Button title="Kullanıcı adı seç" arrow onPress={() => router.push('/auth/username')} />
          )}
        </GradientCard>
      </Reveal>

      {/* Tek bakışta dört sayı: seri, antrenman, takipçi, rozet. */}
      <Reveal index={1}>
        <View style={styles.strip}>
          <StripStat value={`${stats.streak}`} label="gün seri" onPress={() => router.push('/progress')} />
          <StripStat value={`${stats.workouts}`} label="antrenman" onPress={() => router.push('/training')} border />
          <StripStat value={pub ? `${pub.followers}` : '–'} label="takipçi" onPress={() => router.push('/friends')} border />
          <StripStat value={`${Object.keys(unlocked).length}`} label="rozet" onPress={() => router.push('/badges')} border />
        </View>
      </Reveal>

      <Reveal index={2} style={{ gap: spacing.md }}>
        <MyPrizes />
      </Reveal>

      <AthleteSections stats={athlete} error={athleteError} self />

      <Reveal index={5} style={{ gap: spacing.md }}>
        <Showcase showPrs={!serverBests} />
        <RecentWorkouts />
      </Reveal>

      <Reveal index={6} style={{ gap: spacing.md }}>
        <CompetitionStats />
        <Journey since={session.user.created_at} />
        <TrophyShelf userId={session.user.id} />
      </Reveal>

      {tier === 'free' && (
        <Reveal index={7}>
          <MembershipCard />
        </Reveal>
      )}
    </Screen>
  );
}

function StripStat({ value, label, onPress, border }: { value: string; label: string; onPress: () => void; border?: boolean }) {
  const styles = useStyles();
  return (
    <PressScale flex onPress={onPress} style={[styles.stripCell, border && styles.stripBorder]}>
      <Text raw numberOfLines={1} adjustsFontSizeToFit style={styles.stripValue}>
        {value}
      </Text>
      <Text style={styles.stripLabel}>{label}</Text>
    </PressScale>
  );
}

// Son antrenmanlar: bu cihazdaki son 3 kayıt; süre, tonaj ve rekor sayısı.
function RecentWorkouts() {
  const colors = useColors();
  const styles = useStyles();
  const { history } = useWorkouts();
  const recent = history
    .filter((s) => s.endedAt)
    .sort((a, b) => b.endedAt!.localeCompare(a.endedAt!))
    .slice(0, 3);
  if (!recent.length) return null;
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title="Son antrenmanlar" />
      {recent.map((s) => {
        const m = workoutMeta(s);
        const key = dayKey(new Date(s.endedAt!));
        const when =
          key === today
            ? tx('Bugün')
            : key === yesterday
              ? tx('Dün')
              : new Date(s.endedAt!).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
        const parts = [when, m.minutes ? tx('{0} dk', [m.minutes]) : null, m.volume ? tx('{0} t', [(m.volume / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })]) : null];
        return (
          <Card key={s.id} style={{ paddingVertical: spacing.sm }}>
            <Row gap={spacing.sm}>
              <View style={{ flex: 1 }}>
                <Text raw numberOfLines={1} style={styles.prName}>
                  {s.title}
                </Text>
                <Body muted style={{ fontSize: 12 }}>
                  {parts.filter(Boolean).join(' · ')}
                </Body>
              </View>
              {m.prs.length > 0 && (
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.gold }}>
                  {m.prs.length === 1 ? tx('1 rekor') : tx('{0} rekor', [m.prs.length])}
                </Text>
              )}
            </Row>
          </Card>
        );
      })}
    </View>
  );
}


function Summary({ value, label, emoji, color, onPress }: { value: string; label: string; emoji: string; color?: string; onPress?: () => void }) {
  const styles = useStyles();
  return (
    <PressScale flex onPress={onPress} style={styles.summary}>
      <Emoji char={emoji} size={22} />
      <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.summaryValue, color ? { color } : null]}>
        {value}
      </Text>
      <Label>{label}</Label>
    </PressScale>
  );
}

// Rekabet özeti: lig, bu haftaki puan ve düello karnesi (sunucudaki 0031 verisinden).
function CompetitionStats() {
  const colors = useColors();
  const styles = useStyles();
  const { rows, error: leagueError, reload: reloadLeague } = useLeague();
  const { total, loaded } = useWeekPoints();
  const { duels, error: duelError, reload: reloadDuels } = useDuels();
  const me = rows?.find((r) => r.is_me);
  const rec = duelRecord(duels ?? [], new Date());
  const played = rec.won + rec.lost + rec.draw;
  const error = leagueError || duelError;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Rekabet</Label>
        <PressScale onPress={() => router.push('/league')}>
          <Text style={styles.publicText}>Lige git</Text>
        </PressScale>
      </Row>
      {error && rows == null && duels == null ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Body muted style={{ fontSize: 13, flex: 1 }}>Rekabet bilgileri yüklenemedi.</Body>
          <PressScale
            onPress={() => {
              reloadLeague();
              reloadDuels();
            }}>
            <Text style={styles.publicText}>Tekrar dene</Text>
          </PressScale>
        </Row>
      ) : rows == null || duels == null ? (
        <Row gap={spacing.sm}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ flex: 1 }}>
              <Skeleton height={64} radius={radius.md} />
            </View>
          ))}
        </Row>
      ) : (
        <>
          <Row gap={spacing.sm}>
            <Summary
              value={me ? tx(DIVISIONS[me.division]) : '–'}
              label={me ? tx('{0}. sıra', [me.rank]) : 'Lig'}
              emoji="🏆"
              color={me ? DIVISION_COLORS[me.division] : undefined}
              onPress={() => router.push('/league')}
            />
            <Summary value={loaded ? `${total}` : '–'} label="Bu hafta puan" emoji="⚡" onPress={() => router.push('/league')} />
            <Summary value={`${rec.won}-${rec.lost}-${rec.draw}`} label="Düello G-M-B" emoji="⚔️" onPress={() => router.push('/duel')} />
          </Row>
          {!me && <Body muted style={{ fontSize: 13 }}>Bu hafta bir antrenman kaydet, lige katıl.</Body>}
          {me && played === 0 && rec.live === 0 && (
            <PressScale onPress={() => router.push('/duel')}>
              <Body muted style={{ fontSize: 13 }}>Henüz düello yok. Bir arkadaşını 7 günlük düelloya çağır.</Body>
            </PressScale>
          )}
          {rec.live > 0 && (
            <Body muted style={{ fontSize: 13 }}>
              {tx('{0} düello sürüyor.', [rec.live])}
            </Body>
          )}
        </>
      )}
    </Card>
  );
}

// Profil fotoğrafı: dokununca galeriden kare kırpılmış fotoğraf seçilir.
function ProfilePhoto({ size = 88 }: { size?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = session?.user.id;

  async function change() {
    if (!userId || busy) return;
    const asset = await pickImage(false, true);
    if (!asset?.base64) return;
    setBusy(true);
    setError(null);
    const err = await uploadAvatar(userId, asset.base64, asset.mimeType, profile?.avatar_url);
    if (!err) await refreshProfile();
    setBusy(false);
    setError(err);
  }

  async function remove() {
    if (!userId || busy) return;
    setBusy(true);
    const err = await removeAvatar(userId, profile?.avatar_url);
    if (!err) await refreshProfile();
    setBusy(false);
    setError(err);
  }

  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <PressScale onPress={change}>
        <AvatarRing tier={tier} xp={shownXp(profile?.xp, profile?.role)} size={size}>
          <Avatar name={profile?.username} path={profile?.avatar_url} size={size} />
        </AvatarRing>
        <View style={styles.camera}>
          {busy ? (
            <ActivityIndicator size="small" color={colors.primaryText} />
          ) : (
            <Icon name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={14} color={colors.primaryText} />
          )}
        </View>
      </PressScale>
      {profile?.avatar_url && !busy && (
        <PressScale onPress={remove}>
          <Text style={styles.removePhoto}>Fotoğrafı kaldır</Text>
        </PressScale>
      )}
      {error && <Text style={styles.photoError}>{error}</Text>}
    </View>
  );
}




const useStyles = makeStyles((colors) => ({
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderWidth: 3,
    borderColor: colors.background,
  },
  removePhoto: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  photoError: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger, textAlign: 'center' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  linkBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  linkText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  linkSub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 4 },
  moreBadges: { width: 52, height: 52, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  moreBadgesText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  strip: { flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  stripCell: { alignItems: 'center', paddingVertical: spacing.sm + 2, gap: 2 },
  stripBorder: { borderLeftWidth: 1, borderLeftColor: colors.border },
  stripValue: { fontFamily: fonts.mono, fontSize: 18, color: colors.text },
  stripLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  summary: { alignItems: 'center', gap: 4, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  summaryValue: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  username: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.text },
  publicBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44 },
  publicText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  journeyBig: { fontFamily: fonts.display, fontSize: 30, lineHeight: 39, color: colors.text },
  prRow: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  prName: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  signOutText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.danger },
}));

// Yolculuk: ilk tartıdan bugünkü 7 günlük ortalamaya değişim ve üyelik süresi.
function Journey({ since }: { since?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { weights } = useWeights();
  const trend = weightTrend(weights);
  const first = weights[0];
  const now = trend[trend.length - 1];
  const days = since ? Math.max(1, Math.round((Date.now() - new Date(since).getTime()) / 86400000)) : null;
  const n1 = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
  const delta = first && now != null ? Math.round((now - first.kg) * 10) / 10 : null;
  return (
    <PressScale onPress={() => router.push('/progress')}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>Yolculuğun</Label>
          {days != null && <Mono style={{ color: colors.textMuted }}>{tx("Kagainz'da {0} gün", [days])}</Mono>}
        </Row>
        {delta != null && weights.length > 1 ? (
          <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <Text raw style={styles.journeyBig}>{`${delta > 0 ? '+' : delta < 0 ? '−' : ''}${n1(Math.abs(delta))} kg`}</Text>
              <Body muted raw style={{ fontSize: 13 }}>
                {tx('{0} kg → {1} kg', [n1(first!.kg), n1(now!)])}
              </Body>
            </View>
            <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} color={colors.textDim} />
          </Row>
        ) : (
          <Body muted style={{ fontSize: 14 }}>
            Kilonu birkaç gün girince değişimin burada görünür.
          </Body>
        )}
      </Card>
    </PressScale>
  );
}

// Vitrin: son kazanılan rozetler ve en yeni rekorlar.
function Showcase({ showPrs = true }: { showPrs?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { unlocked } = useProgress();
  const { records } = useWorkouts();
  const badges = BADGES.filter((b) => unlocked[b.id])
    .sort((a, b) => unlocked[b.id].localeCompare(unlocked[a.id]))
    .slice(0, 4);
  const prs = (showPrs ? Object.entries(records) : [])
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, 3);
  if (!badges.length && !prs.length) return null;
  const more = Object.keys(unlocked).length - badges.length;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Rozet vitrini</Label>
        <PressScale onPress={() => router.push('/badges')}>
          <Text style={styles.publicText}>Tüm rozetler</Text>
        </PressScale>
      </Row>
      {badges.length > 0 && (
        <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
          {badges.map((b, i) => (
            <BadgeMedal key={b.id} badge={b} earned size={52} delay={i * 200} />
          ))}
          {more > 0 && (
            <PressScale onPress={() => router.push('/badges')} style={styles.moreBadges}>
              <Text raw style={styles.moreBadgesText}>{`+${more}`}</Text>
            </PressScale>
          )}
        </Row>
      )}
      {prs.map(([id, r]) => (
        <Row key={id} style={styles.prRow}>
          <Text style={{ fontSize: 15 }}>🏆</Text>
          <Text raw numberOfLines={1} style={[styles.prName, { flex: 1 }]}>
            {exerciseById(id)?.trName ?? id}
          </Text>
          <Mono style={{ color: colors.text }}>{`${r.kg.toLocaleString(locale())} kg × ${r.reps}`}</Mono>
        </Row>
      ))}
    </Card>
  );
}
