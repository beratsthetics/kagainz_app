// Bugün ekranının en üstündeki tek kart: bugünün antrenmanı. Devam eden antrenman, bugün bitmiş
// antrenman, programdaki gün, dinlenme günü ve programı olmayan (ücretsiz) üye için ayrı hâller.
import { router } from 'expo-router';

import { Text } from '@/components/T';
import { Body, GradientCard, Icon, PressScale, Row, type IconName } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { exerciseById } from '@/lib/exercises';
import { locale, tx } from '@/lib/i18n';
import { estimateMinutes, isTrainingDay, todaysDayIndex, WEEKDAYS, type ProgramDay } from '@/lib/program';
import { setText } from '@/lib/setFormat';
import { STARTER_WEEKS, starterDay, starterProgress } from '@/lib/starter';
import { useStartWorkout } from '@/lib/startWorkout';
import { dayKey } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { bestSets, repStep, targetReps } from '@/lib/workoutMath';
import { doneSets, setKind, suggestNext, useWorkouts, workoutMeta, type SetLog } from '@/lib/workouts';

const PLAY: IconName = { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' };

// "5 hareket · ~35 dk"
const dayLine = (day: ProgramDay) => `${tx('{0} hareket', [day.exercises.length])} · ${tx('~{0} dk', [estimateMinutes(day)])}`;

// İlk ilerleme önerisi: geçen seferki en ağır sete göre bugün denenecek kilo ya da tekrar.
function overloadHint(day: ProgramDay, lastSetsFor: (id: string) => SetLog[] | null) {
  for (const e of day.exercises) {
    const ex = exerciseById(e.exerciseId);
    const prev = lastSetsFor(e.exerciseId);
    const kind = setKind(ex);
    const next = suggestNext(prev, targetReps(kind, e.reps), ex?.equipment, repStep(kind));
    const last = bestSets(prev ?? [])?.heaviest;
    if (!ex || !last || !next || next.reason === 'same') continue;
    return tx('{0}: bugün {1} dene', [ex.trName, setText(e.exerciseId, next.kg, next.reps)]);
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
  let hint: string | null = null;
  let cta = 'Başla';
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
    cta = 'Hikâyede paylaş';
    ctaIcon = undefined;
    outline = true;
    onPress = () => router.push({ pathname: '/share', params: { kind: 'day' } });
  } else if (canTrain && day && !isTrainingDay(program)) {
    // Dinlenme günü sadece programı açık üyede: ücretsiz üye örnek programı değil başlangıç programını izler.
    label = 'Bugün dinlenme';
    title = 'Dinlenme günü';
    body = tx('Sıradaki antrenman {0}: {1}.', [tx(WEEKDAYS[day.weekday].day), tx(day.focus)]);
    cta = 'Yine de başla';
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
    extra = { label: 'Serbest antrenman başlat', onPress: () => start(true) };
  } else {
    title = 'Serbest antrenman';
    body = '4 haftalık başlangıç programını bitirdin. Serbest devam et ya da sana özel program oluştur.';
    extra = { label: 'Sana özel program', onPress: () => router.push('/program-wizard') };
  }

  return (
    <GradientCard vivid colors={tierColors.pro}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.eyebrow}>{tx(label)}</Text>
        {side && (
          <Text raw style={styles.side}>
            {side}
          </Text>
        )}
      </Row>
      {/* Başlık ve düğme yan yana: kart ekranın üstünü kaplamaz. */}
      <Row gap={spacing.sm + 4} style={{ justifyContent: 'space-between' }}>
        <Text raw numberOfLines={2} style={styles.title}>
          {tx(title).toLocaleUpperCase(locale())}
        </Text>
        <PressScale onPress={onPress} style={[styles.cta, outline && styles.ctaOutline]}>
          {ctaIcon && <Icon name={ctaIcon} size={18} color={outline ? colors.text : colors.primaryText} />}
          <Text style={[styles.ctaText, outline && { color: colors.text }]}>{cta}</Text>
        </PressScale>
      </Row>
      <Body muted style={{ fontSize: 14, lineHeight: 20 }}>
        {body}
      </Body>
      {hint && (
        <Row gap={6} style={{ alignItems: 'flex-start' }}>
          <Icon name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={16} color={colors.gold} />
          <Text raw style={styles.hint}>
            {hint}
          </Text>
        </Row>
      )}
      {extra && (
        <PressScale onPress={extra.onPress} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}>
          <Text style={styles.link}>{extra.label}</Text>
        </PressScale>
      )}
    </GradientCard>
  );
}

const useStyles = makeStyles((colors) => ({
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  side: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 28, lineHeight: 39, color: colors.text },
  hint: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, color: colors.text },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, paddingHorizontal: 18, borderRadius: 23, backgroundColor: colors.primary },
  ctaOutline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.borderStrong },
  ctaText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primaryText },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
}));
