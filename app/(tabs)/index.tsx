import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { StreakPill } from '@/components/bits';
import { HabitsCard } from '@/components/HabitsCard';
import { LeagueCard } from '@/components/LeagueCard';
import { NextUp } from '@/components/NextUp';
import { ProfileButton } from '@/components/ProfileButton';
import { TodaySummary } from '@/components/TodaySummary';
import { WeekStrip } from '@/components/WeekStrip';
import { WeightSheet } from '@/components/WeightSheet';
import { Eyebrow, Icon, PressScale, Reveal, Row, Screen, TierBadge, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { mealForNow } from '@/lib/daily';
import { WEEKDAYS } from '@/lib/program';
import { useStartWorkout } from '@/lib/startWorkout';
import { makeStyles, useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export default function TodayScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
  const startWorkout = useStartWorkout();
  const [weightOpen, setWeightOpen] = useState(false);
  return (
    <Screen>
      <Reveal index={0}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Eyebrow>{tx('Bugün · {0}', [tx(WEEKDAYS[new Date().getDay()].day)])}</Eyebrow>
            <Text maxFontSizeMultiplier={1} style={styles.greet}>
              {tx(greeting()).toLocaleUpperCase(locale())}
              {profile?.username ? (
                <Text style={{ color: colors.silver }}>{`, ${profile.username.toLocaleUpperCase(locale())}`}</Text>
              ) : null}
            </Text>
          </View>
          <ProfileButton />
        </Row>
        <Row style={{ marginTop: spacing.sm }}>
          <TierBadge tier={tier} />
          <StreakPill />
          {!session && (
            <PressScale onPress={() => router.push('/auth')}>
              <Text style={styles.link}>Giriş yap →</Text>
            </PressScale>
          )}
        </Row>
      </Reveal>

      {/* Üç temel iş tek dokunuşta. */}
      <Reveal index={1}>
        <Row gap={spacing.sm}>
          <Action
            icon={{ ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' }}
            label="Kilo gir"
            onPress={() => (session ? setWeightOpen(true) : router.push('/auth'))}
          />
          <Action
            icon={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }}
            label="Yemek ekle"
            onPress={() => router.push(session ? { pathname: '/macros', params: { meal: mealForNow() } } : '/auth')}
          />
          <Action icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} label="Antrenmana başla" onPress={startWorkout} primary />
        </Row>
      </Reveal>

      <Reveal index={2}>
        <TodaySummary />
      </Reveal>

      <Reveal index={3}>
        <LeagueCard />
      </Reveal>

      <Reveal index={3}>
        <NextUp />
      </Reveal>

      <HabitsCard />

      <Reveal index={4}>
        <WeekStrip />
      </Reveal>

      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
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
  greet: { fontFamily: fonts.display, fontSize: 30, lineHeight: 39, color: colors.text },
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
