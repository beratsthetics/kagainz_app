import { router } from 'expo-router';
import { View } from 'react-native';
import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';

import { StreakPill } from '@/components/bits';
import { FirstSteps } from '@/components/FirstSteps';
import { PrizeBanner } from '@/components/PrizeBanner';
import { HabitsCard } from '@/components/HabitsCard';
import { NextUp } from '@/components/NextUp';
import { ProfileButton } from '@/components/ProfileButton';
import { ThisWeek } from '@/components/ThisWeek';
import { TodayHero } from '@/components/TodayHero';
import { TodaySummary } from '@/components/TodaySummary';
import { WeekStrip } from '@/components/WeekStrip';
import { PressScale, Reveal, Row, Screen, TierBadge } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { makeStyles } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

// Saate göre selam ve 3D ikonu (güneş doğuyor, güneş, ay).
function greeting() {
  const h = new Date().getHours();
  if (h < 6) return { text: 'İyi geceler', emoji: '🌙' };
  if (h < 12) return { text: 'Günaydın', emoji: '🌅' };
  if (h < 18) return { text: 'İyi günler', emoji: '☀' };
  return { text: 'İyi akşamlar', emoji: '🌙' };
}

const shortDay = (d: Date) =>
  `${d.toLocaleDateString(locale(), { weekday: 'short' })}, ${d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}`;

export default function TodayScreen() {
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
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
              {/* Rozetlerin yanında kesilmesin diye kısa yazılır ("· Çar, 23 Ara"). */}
              <Text raw numberOfLines={1} style={[styles.hello, { flex: 1 }]}>
                {`· ${shortDay(new Date())}`}
              </Text>
            </Row>
          </View>
          <ProfileButton />
        </Row>
      </Reveal>

      {/* Bugünün tek işi: antrenman kartı en üstte (demo ekranındaki sadeleştirilmiş düzen). */}
      <Reveal index={1}>
        <TodayHero />
      </Reveal>

      {/* Ödül ve ilk adımlar kartları çoğu zaman boş döner; aynı grupta boş olan kart yer tutmaz. */}
      <Reveal index={2} style={styles.group}>
        <PrizeBanner />
        <FirstSteps />
        <TodaySummary />
      </Reveal>

      <Reveal index={3} style={styles.group}>
        <ThisWeek />
        <NextUp />
      </Reveal>

      <HabitsCard />

      <Reveal index={4}>
        <WeekStrip />
      </Reveal>

    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  group: { gap: spacing.md },
  sky: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheen },
  hello: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  name: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
}));
