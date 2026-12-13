import { MyPrizes } from '@/components/PrizeBanner';
import { TrophyShelf } from '@/components/TrophyShelf';
import { router } from 'expo-router';
import { Emoji } from '@/components/Emoji';
import { useState } from 'react';
import { ActivityIndicator, Switch, View } from 'react-native';
import { Text } from '@/components/T';
import { AvatarRing, BadgeMedal } from '@/components/BadgeMedal';
import { useWeights } from '@/components/WeightSheet';
import { exerciseById } from '@/lib/exercises';
import { weightTrend } from '@/lib/weight';
import { useWorkouts } from '@/lib/workouts';
import { LevelBadge, LevelProgress } from '@/components/Level';
import { LegalLinks } from '@/components/LegalLinks';
import { Group, LinkRow } from '@/components/LinkList';
import { shownXp } from '@/lib/levels';

import {
  Avatar,
  Body,
  Button,
  Card,
  GradientCard,
  Heading,
  Hero,
  Icon,
  Label,
  Mono,
  PressScale,
  Reveal,
  Row,
  Screen,
  Segmented,
  Sheet,
  Skeleton,
  TierBadge,
  type IconName,
} from '@/components/ui';
import { fonts, radius, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { HEALTH_NAME, useHealth } from '@/lib/health';
import { useDaily } from '@/lib/daily';
import { useLeaderboardVisible } from '@/lib/leaderboard';
import { useDuels, useLeague, useWeekPoints } from '@/lib/competition';
import { DIVISION_COLORS, DIVISIONS, duelRecord } from '@/lib/league';
import { pickImage, removeAvatar, uploadAvatar } from '@/lib/media';
import { useOnlineVisible } from '@/lib/presence';
import { BADGES, useProgress } from '@/lib/progress';
import { TIER_INFO } from '@/lib/tiers';
import { makeStyles, useColors, useTheme } from '@/lib/theme';
import { LANGS, locale, tx, useLangPref } from '@/lib/i18n';

const CHECK: IconName = { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' };

export default function ProfileScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier, signOut, isCoach } = useAuth();
  const { goals } = useDaily();
  const { stats, unlocked } = useProgress();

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

  return (
    <Screen edges={[]}>
      <Reveal index={0}>
        <View style={{ gap: spacing.sm }}>
          {/* Kompakt başlık: fotoğraf solda, ad ve rozetler sağda. */}
          <Row gap={spacing.md} style={{ alignItems: 'center' }}>
            <ProfilePhoto size={72} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.username}>
                @{profile?.username ?? 'kullanıcı adı yok'}
              </Text>
              <Row gap={8}>
                <TierBadge tier={tier} />
                <LevelBadge xp={shownXp(profile?.xp, profile?.role)} size="md" />
              </Row>
              <Mono style={{ color: colors.textMuted }}>
                {session.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : (session.user.email ?? '')}
              </Mono>
            </View>
          </Row>
          <LevelProgress xp={shownXp(profile?.xp, profile?.role)} />
          {profile?.username && (
            <PressScale
              onPress={() => router.push({ pathname: '/u/[username]', params: { username: profile.username! } })}
              style={styles.publicBtn}>
              <Icon name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} size={16} color={colors.accentBright} />
              <Text style={styles.publicText}>Herkese açık profilim</Text>
            </PressScale>
          )}
        </View>
        {/* Tek bakışta özet: seri, antrenman, rekor, rozet */}
        <Row gap={spacing.sm}>
          <Summary value={tx('{0} gün', [stats.streak])} label="Seri" emoji="🔥" onPress={() => router.push('/progress')} />
          <Summary value={`${stats.workouts}`} label="Antrenman" emoji="💪" onPress={() => router.push('/training')} />
          <Summary value={`${stats.prs}`} label="Rekor" emoji="🏆" onPress={() => router.push('/progress')} />
          <Summary value={`${Object.keys(unlocked).length}/${BADGES.length}`} label="Rozet" emoji="🏅" onPress={() => router.push('/badges')} />
        </Row>
      </Reveal>

      <Reveal index={1} style={{ gap: spacing.md }}>
        <MyPrizes />
        <Journey since={session.user.created_at} />
        <TrophyShelf userId={session.user.id} />
      </Reveal>

      <Reveal index={2} style={{ gap: spacing.md }}>
        <CompetitionStats />
        <Showcase />
      </Reveal>

      <Reveal index={3}>
        <MembershipCard />
      </Reveal>

      {!profile?.username && (
        <Reveal index={1}>
          <Button title="Kullanıcı adı seç" arrow onPress={() => router.push('/auth/username')} />
        </Reveal>
      )}

      {isCoach && (
        <Reveal index={4}>
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            <LinkRow icon={{ ios: 'person.badge.key.fill', android: 'shield_person', web: 'shield_person' }} label="Yönetim paneli" href="/panel?s=inbox" last />
          </Card>
        </Reveal>
      )}

      {/* İlerleme, topluluk ve koçluk kendi sekmelerinde; burada hesap ve ayarlar. */}
      <Reveal index={5}>
        <Group title="Hedefler ve hatırlatmalar">
          <LinkRow
            icon={{ ios: 'target', android: 'target', web: 'target' }}
            label="Hedeflerim"
            sub={tx('{0} kcal · {1} g protein', [goals.kcal.toLocaleString(locale()), goals.protein])}
            href="/goals"
          />
          <HealthRow />
          <LinkRow icon={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }} label="Hatırlatmalar" href="/reminders" last />
        </Group>
      </Reveal>

      <Reveal index={6}>
        <Group title="Tercihler">
          <Settings />
        </Group>
      </Reveal>

      <Reveal index={7}>
        <PressScale onPress={signOut} style={styles.signOut}>
          <Icon
            name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
            size={18}
            color={colors.danger}
          />
          <Text style={styles.signOutText}>{tx('Çıkış yap')}</Text>
        </PressScale>
        <DeleteAccount />
        <LegalLinks />
      </Reveal>
    </Screen>
  );
}

// Hesabı kalıcı olarak silme (mağaza şartı). Onay penceresiyle korunur.
function DeleteAccount() {
  const colors = useColors();
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const err = await deleteAccount();
    setBusy(false);
    if (err) return setError(err);
    setOpen(false);
  }

  return (
    <>
      <PressScale onPress={() => setOpen(true)} style={{ alignSelf: 'center', padding: spacing.sm }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textDim, textDecorationLine: 'underline' }}>Hesabımı sil</Text>
      </PressScale>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Hesabını sil">
        <Body muted>
          Hesabın, profilin, öğün ve antrenman kayıtların, check-in fotoğrafların ve mesajların kalıcı olarak silinir. Bu işlem geri
          alınamaz. Ücretli üyeliğin varsa aboneliğini App Store ya da Google Play'den ayrıca iptal etmelisin.
        </Body>
        {error && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>{error}</Text>}
        <Button title="Evet, hesabımı sil" loading={busy} onPress={run} />
        <Button title="Vazgeç" variant="ghost" onPress={() => setOpen(false)} />
      </Sheet>
    </>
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

// Apple Sağlık / Health Connect bağlantısı: adım ve tartı okunur. Yerel modül yoksa (Expo Go, web) görünmez.
function HealthRow() {
  const colors = useColors();
  const styles = useStyles();
  const { available, connected, steps, connect, disconnect } = useHealth();
  if (!available) return null;
  return (
    <PressScale onPress={() => (connected ? disconnect() : connect())} style={[styles.linkRow, styles.linkBorder]}>
      <Icon name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={18} color={colors.accentBright} />
      <View style={{ flex: 1 }}>
        <Text raw style={styles.linkText}>
          {HEALTH_NAME}
        </Text>
        <Text raw style={styles.linkSub}>
          {connected ? tx('Bağlı · bugün {0} adım', [(steps ?? 0).toLocaleString(locale())]) : tx('Adımların ve tartın otomatik gelsin')}
        </Text>
      </View>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: connected ? colors.textMuted : colors.accentBright }}>{connected ? 'Kes' : 'Bağlan'}</Text>
    </PressScale>
  );
}

function Settings() {
  const colors = useColors();
  const { pref, setPref } = useTheme();
  const [leaderboardVisible, setLeaderboardVisible] = useLeaderboardVisible();
  const [onlineVisible, setOnlineVisible] = useOnlineVisible();
  const [lang, setLang] = useLangPref();
  return (
    <View style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
      <Label>Dil / Language</Label>
      <Segmented options={LANGS} value={lang} onChange={setLang} />
      <Label>Görünüm</Label>
      <Segmented
        options={[
          { value: 'dark', label: 'Koyu' },
          { value: 'light', label: 'Açık' },
          { value: 'system', label: 'Sistem' },
        ]}
        value={pref}
        onChange={setPref}
      />
      <Row style={{ justifyContent: 'space-between', marginTop: spacing.xs }}>
        <View style={{ flex: 1 }}>
          <Body style={{ fontSize: 15 }}>Sıralamada görün</Body>
          <Body muted style={{ fontSize: 13 }}>
            Kapatırsan serin, meydan okumaların ve sezon sıralaman gösterilmez. Haftalık ligde grubun seni görmeye devam eder.
          </Body>
        </View>
        <Switch value={leaderboardVisible} trackColor={{ true: colors.accent, false: colors.surfaceHigh }} onValueChange={setLeaderboardVisible} />
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: spacing.xs }}>
        <View style={{ flex: 1 }}>
          <Body style={{ fontSize: 15 }}>Çevrimiçi görün</Body>
          <Body muted style={{ fontSize: 13 }}>
            Kapatırsan sohbette ve toplulukta çevrimiçi görünmezsin, başkalarını da görmezsin.
          </Body>
        </View>
        <Switch value={onlineVisible} trackColor={{ true: colors.accent, false: colors.surfaceHigh }} onValueChange={setOnlineVisible} />
      </Row>
    </View>
  );
}

function MembershipCard() {
  const colors = useColors();
  const { tier } = useAuth();
  return (
    <GradientCard colors={tierColors[tier === 'free' ? 'pro' : tier]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Üyeliğin</Label>
        <TierBadge tier={tier} />
      </Row>
      <Heading style={{ fontSize: 26 }}>{TIER_INFO[tier].name}</Heading>
      {TIER_INFO[tier].perks.map((p) => (
        <Row key={p} gap={8}>
          <Icon name={CHECK} size={15} color={colors.success} />
          <Body muted style={{ flex: 1, fontSize: 14 }}>
            {p}
          </Body>
        </Row>
      ))}
      <View style={{ marginTop: spacing.sm }}>
        <Button title={tier === 'free' ? "Pro'ya geç" : 'Paketleri gör'} arrow onPress={() => router.push('/plans')} />
      </View>
    </GradientCard>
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
function Showcase() {
  const colors = useColors();
  const styles = useStyles();
  const { unlocked } = useProgress();
  const { records } = useWorkouts();
  const badges = BADGES.filter((b) => unlocked[b.id])
    .sort((a, b) => unlocked[b.id].localeCompare(unlocked[a.id]))
    .slice(0, 4);
  const prs = Object.entries(records)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, 3);
  if (!badges.length && !prs.length) return null;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Vitrin</Label>
        <PressScale onPress={() => router.push('/badges')}>
          <Text style={styles.publicText}>Tüm rozetler</Text>
        </PressScale>
      </Row>
      {badges.length > 0 && (
        <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
          {badges.map((b, i) => (
            <BadgeMedal key={b.id} badge={b} earned size={52} delay={i * 200} />
          ))}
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
