import { router } from 'expo-router';
import { View } from 'react-native';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';

import { StreakPill } from '@/components/bits';
import { FirstSteps } from '@/components/FirstSteps';
import { PrizeBanner } from '@/components/PrizeBanner';
import { HabitsCard } from '@/components/HabitsCard';
import { LeagueCard } from '@/components/LeagueCard';
import { NextUp } from '@/components/NextUp';
import { ProfileButton } from '@/components/ProfileButton';
import { TodaySummary } from '@/components/TodaySummary';
import { WeekStrip } from '@/components/WeekStrip';
import { Icon, PressScale, Reveal, Row, Screen, TierBadge, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { mealForNow } from '@/lib/daily';
import { WEEKDAYS } from '@/lib/program';
import { useStartWorkout } from '@/lib/startWorkout';
import { makeStyles, useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

// Saate göre selam ve 3D ikonu (güneş doğuyor, güneş, ay).
function greeting() {
  const h = new Date().getHours();
  if (h < 6) return { text: 'İyi geceler', emoji: '🌙' };
  if (h < 12) return { text: 'Günaydın', emoji: '🌅' };
  if (h < 18) return { text: 'İyi günler', emoji: '☀' };
  return { text: 'İyi akşamlar', emoji: '🌙' };
}

export default function TodayScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
  const startWorkout = useStartWorkout();
  const greet = greeting();
  return (
    <Screen>
      {/* Kısa başlık: saate göre 3D ikon, selam ve kullanıcı adı; altında paket, seri ve gün; sağda profil. */}
      <Reveal index={0}>
        <Row gap={spacing.sm}>
          <View style={styles.sky}>
            <Emoji char={greet.emoji} size={30} />
          </View>
          <View style={{ flex: 1 }}>
            <Text raw numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.name}>
              {profile?.username ? `${tx(greet.text)}, ${profile.username}` : tx(greet.text)}
            </Text>
            {!session && (
              <PressScale onPress={() => router.push('/auth')}>
                <Text style={styles.link}>Giriş yap →</Text>
              </PressScale>
            )}
            <Row gap={spacing.xs} style={{ marginTop: 4 }}>
              <TierBadge tier={tier} />
              <StreakPill />
              <Text numberOfLines={1} style={styles.hello}>
                {tx(WEEKDAYS[new Date().getDay()].day)}
              </Text>
            </Row>
          </View>
          <ProfileButton />
        </Row>
      </Reveal>

      {/* İki temel iş tek dokunuşta (kilo, özet kartındaki kutucukta). */}
      <Reveal index={1}>
        <Row gap={spacing.sm}>
          <Action
            icon={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }}
            label="Öğün ekle"
            onPress={() => (session ? router.push({ pathname: '/macros', params: { meal: mealForNow() } }) : askAccount('macros'))}
          />
          <Action icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} label="Antrenmana başla" onPress={startWorkout} primary />
        </Row>
      </Reveal>

      {/* Ödül ve ilk adımlar kartları çoğu zaman boş döner. Ayrı Reveal'lerde boş kutu bile
          sayfa aralığı kadar yer kaplıyordu (Öğün ekle'nin altındaki fazla boşluk); aynı grupta
          boş olan kart yer tutmaz. */}
      <Reveal index={2} style={styles.group}>
        <PrizeBanner />
        <FirstSteps />
        <TodaySummary />
      </Reveal>

      <Reveal index={3} style={styles.group}>
        <LeagueCard />
        <NextUp />
      </Reveal>

      <HabitsCard />

      <Reveal index={4}>
        <WeekStrip />
      </Reveal>

    </Screen>
  );
}

function Action({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const fg = primary ? colors.primaryText : colors.text;
  return (
    <PressScale flex onPress={onPress} style={[styles.action, primary && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
      <Icon name={icon} size={20} color={primary ? fg : colors.accentBright} />
      <Text numberOfLines={2} style={[styles.actionText, { color: fg }]}>
        {label}
      </Text>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  group: { gap: spacing.md },
  sky: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheen },
  hello: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  name: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  action: {
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  actionText: { fontFamily: fonts.bodyBold, fontSize: 13, textAlign: 'center' },
}));
