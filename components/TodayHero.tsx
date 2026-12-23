// Bugün ekranının en üstündeki tek kart: bugünün antrenmanı. Devam eden antrenman, bugün bitmiş
// antrenman, programdaki gün, dinlenme günü ve programı olmayan (ücretsiz) üye için ayrı hâller.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, GradientCard, Icon, PressScale, Row, type IconName } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { exerciseById } from '@/lib/exercises';
import { locale, tx } from '@/lib/i18n';
import { estimateMinutes, isTrainingDay, todaysDayIndex, WEEKDAYS, type ProgramDay } from '@/lib/program';
import { setText } from '@/lib/setFormat';
import { dayDative, STARTER_WEEKS, starterDay, starterProgress } from '@/lib/starter';
import { useStartWorkout } from '@/lib/startWorkout';
import { dayKey } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { bestSets, repStep, targetReps } from '@/lib/workoutMath';
import { doneSets, setKind, suggestNext, useWorkouts, workoutMeta, type SetLog } from '@/lib/workouts';

const PLAY: IconName = { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' };

// "Squat, bench press, shoulder press ve 2 hareket daha · ~35 dk"
function dayLine(day: ProgramDay) {
  const names = day.exercises
    .slice(0, 3)
    .map((e) => exerciseById(e.exerciseId)?.trName)
    .filter((n): n is string => !!n)
    .map((n) => tx(n))
    .join(', ');
  const rest = day.exercises.length - 3;
  return `${rest > 0 ? tx('{0} ve {1} hareket daha', [names, rest]) : names} · ${tx('~{0} dk', [estimateMinutes(day)])}`;
}

// İlk ilerleme önerisi: geçen seferki en ağır set ve bugün denenecek kilo ya da tekrar.
function overloadHint(day: ProgramDay, lastSetsFor: (id: string) => SetLog[] | null) {
  for (const e of day.exercises) {
    const ex = exerciseById(e.exerciseId);
    const prev = lastSetsFor(e.exerciseId);
    const kind = setKind(ex);
    const next = suggestNext(prev, targetReps(kind, e.reps), ex?.equipment, repStep(kind));
    const last = bestSets(prev ?? [])?.heaviest;
    if (!ex || !last || !next || next.reason === 'same') continue;
    return {
      lead: tx('{0}: geçen sefer {1}. Bugün', [ex.trName, setText(e.exerciseId, last.kg!, last.reps!)]),
      value: tx(next.reason === 'reps' ? 'her sette {0} dene.' : '{0} dene.', [setText(e.exerciseId, next.kg, next.reps)]),
    };
  }
  return null;
}

export function TodayHero() {
  const styles = useStyles();
  const colors = useColors();
  const { tier } = useAuth();
  const { program, assigned, active, history, lastSetsFor } = useWorkouts();
  const start = useStartWorkout();
  const starter = starterProgress(history);
  const today = dayKey();
  const done = history.find((s) => s.endedAt && dayKey(new Date(s.endedAt)) === today);
  const canTrain = assigned || hasFeature(tier, 'training_programs');
  const day = program.days[todaysDayIndex(program)];

  let label = 'Bugünün tek işi';
  let side: string | null = null;
  let title: string;
  let body: string;
  let hint: { lead: string; value: string } | null = null;
  let cta = 'Antrenmana başla';
  let ctaIcon: IconName | undefined = PLAY;
  let outline = false;
  let onPress = () => start();
  let extra: { label: string; onPress: () => void } | null = null;

  if (active) {
    label = 'Devam eden antrenman';
    title = active.title;
    body = tx('{0} set tamam. Kaldığın yerden devam et.', [doneSets(active)]);
    cta = 'Devam et';
    onPress = () => router.push('/workout');
  } else if (done) {
    const m = workoutMeta(done);
    label = 'Bugünün işi tamam';
    title = done.title;
    body = [
      m.minutes ? tx('{0} dk', [m.minutes]) : null,
      tx('{0} set', [m.sets]),
      m.volume ? tx('{0} t', [(m.volume / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })]) : null,
      m.prs.length ? tx('{0} rekor', [m.prs.length]) : null,
    ]
      .filter(Boolean)
      .join(' · ');
    cta = 'Günü hikâyede paylaş';
    ctaIcon = undefined;
    outline = true;
    onPress = () => router.push({ pathname: '/share', params: { kind: 'day' } });
  } else if (canTrain && day && !isTrainingDay(program)) {
    // Dinlenme günü sadece programı açık üyede: ücretsiz üye örnek programı değil başlangıç programını izler.
    label = 'Bugün dinlenme';
    title = 'Dinlenme günü';
    body = tx('Sıradaki antrenman {0}: {1}.', [tx(WEEKDAYS[day.weekday].day), tx(day.focus)]);
    cta = 'Yine de antrenman yap';
    outline = true;
  } else if (day && canTrain) {
    side = tx('Program · Gün {0}/{1}', [program.days.indexOf(day) + 1, program.days.length]);
    title = tx('{0} günü', [tx(day.focus)]);
    body = dayLine(day);
    hint = overloadHint(day, lastSetsFor);
  } else if (starter.next) {
    // Ücretsiz üye: başlangıç programının sıradaki günü tek dokunuşta başlar.
    const d = starterDay(starter.next, starter.week);
    side = tx('Başlangıç programı · hafta {0}/{1}', [starter.week, STARTER_WEEKS]);
    title = d.focus;
    body = dayLine(d);
    hint = overloadHint(d, lastSetsFor);
    cta = tx(`${dayDative(starter.next)} başla`);
    extra = { label: 'Serbest antrenman başlat', onPress: () => start(true) };
  } else {
    title = 'Serbest antrenman';
    body = '4 haftalık başlangıç programını bitirdin. Serbest devam et ya da sana özel program oluştur.';
    cta = 'Serbest başla';
    extra = { label: 'Sana özel program', onPress: () => router.push('/program-wizard') };
  }

  return (
    <GradientCard vivid colors={tierColors.pro}>
      <View style={{ gap: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.eyebrow}>{tx(label)}</Text>
          {side && (
            <Text raw style={styles.side}>
              {side}
            </Text>
          )}
        </Row>
        <View style={{ gap: 6 }}>
          <Text raw numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.title}>
            {tx(title).toLocaleUpperCase(locale())}
          </Text>
          <Body muted style={{ fontSize: 15 }}>
            {body}
          </Body>
        </View>
        {hint && (
          <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
            <Icon name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={16} color={colors.gold} />
            <Text raw style={styles.hint}>
              {`${hint.lead} `}
              <Text raw style={styles.hintValue}>
                {hint.value}
              </Text>
            </Text>
          </Row>
        )}
        <Button title={cta} icon={ctaIcon} variant={outline ? 'outline' : 'primary'} onPress={onPress} />
        {extra && (
          <PressScale onPress={extra.onPress} style={{ alignSelf: 'center', minHeight: 32, justifyContent: 'center' }}>
            <Text style={styles.link}>{extra.label}</Text>
          </PressScale>
        )}
      </View>
    </GradientCard>
  );
}

const useStyles = makeStyles((colors) => ({
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  side: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  title: { fontFamily: fonts.display, fontSize: 36, lineHeight: 52, marginVertical: -5, color: colors.text },
  hint: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.textMuted },
  hintValue: { fontFamily: fonts.bodyBold, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
}));
