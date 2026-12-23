// Hesap ve ayarlar: profildeki dişli ikonundan açılan Ayarlar ekranının parçaları.
// Profil ekranındaki misafir görünümü de üyelik kartını buradan alır.
import { router } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, GradientCard, Heading, Icon, Label, PressScale, Row, Segmented, Sheet, TierBadge, type IconName } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { leaveForSignOut, useAuth } from '@/lib/auth';
import { HEALTH_NAME, useHealth } from '@/lib/health';
import { LANGS, locale, tx, useLangPref } from '@/lib/i18n';
import { useLeaderboardVisible } from '@/lib/leaderboard';
import { useOnlineVisible } from '@/lib/presence';
import { makeStyles, useColors, useTheme } from '@/lib/theme';
import { TIER_INFO } from '@/lib/tiers';

const CHECK: IconName = { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' };

// Apple Sağlık / Health Connect bağlantısı: adım ve tartı okunur. Yerel modül yoksa (Expo Go, web) görünmez.
export function HealthRow() {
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

export function Preferences() {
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

export function MembershipCard() {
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

// Hesabı kalıcı olarak silme (mağaza şartı). Onay penceresiyle korunur.
export function DeleteAccount() {
  const colors = useColors();
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (busy) return;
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

export function SignOutButton() {
  const colors = useColors();
  const styles = useStyles();
  const { signOut, session } = useAuth();
  const account = session?.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : session?.user.email;
  return (
    <View>
      {account && <Body raw muted style={{ fontSize: 13, textAlign: 'center' }}>{account}</Body>}
      <PressScale
        onPress={() => {
          leaveForSignOut();
          signOut();
        }}
        style={styles.signOut}>
        <Icon name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }} size={18} color={colors.danger} />
        <Text style={styles.signOutText}>{tx('Çıkış yap')}</Text>
      </PressScale>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  linkBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  linkText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  linkSub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 4 },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  signOutText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.danger },
}));
