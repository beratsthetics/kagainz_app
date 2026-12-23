// Yeni üyeye ilk hafta Bugün'de gösterilen kısa liste: uygulamanın ana işlerini sırayla tanıtır.
// Adımlar gerçek kullanımdan kendiliğinden işaretlenir; hepsi bitince ya da "Gizle"ye basınca kaybolur.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, ProgressBar, Row, type IconName } from '@/components/ui';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDaily } from '@/lib/daily';
import { tx } from '@/lib/i18n';
import { useStartWorkout } from '@/lib/startWorkout';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { useWorkouts } from '@/lib/workouts';

const WINDOW_DAYS = 7;
type StepId = 'meal' | 'workout' | 'weight' | 'photo' | 'community';

export function FirstSteps() {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile } = useAuth();
  const { totals } = useDaily();
  const { history, active } = useWorkouts();
  const { weights } = useWeights();
  const startWorkout = useStartWorkout();
  const [done, setDone] = useStored<StepId[]>('first-steps', []);
  const [hidden, setHidden] = useStored<boolean>('first-steps-hidden', false);
  const [weightOpen, setWeightOpen] = useState(false);

  // Bir kez yapılan adım kalıcı işaretlenir (ertesi gün öğün sıfırlanınca geri açılmasın).
  const seen: Record<StepId, boolean> = {
    meal: totals.kcal > 0,
    workout: history.length > 0 || !!active,
    weight: weights.length > 0,
    photo: !!profile?.avatar_url,
    community: false,
  };
  const fresh = (Object.keys(seen) as StepId[]).filter((id) => seen[id] && !done.includes(id));
  useEffect(() => {
    if (fresh.length) setDone((prev) => [...new Set([...prev, ...fresh])]);
  }, [fresh.join(), setDone]); // eslint-disable-line react-hooks/exhaustive-deps

  const isNew = !!profile?.created_at && Date.now() - new Date(profile.created_at).getTime() < WINDOW_DAYS * 86400000;
  const steps: { id: StepId; icon: IconName; title: string; hint: string; go: () => void }[] = [
    {
      id: 'meal',
      icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
      title: 'İlk öğününü ekle',
      hint: 'Ara ya da barkod okut, kalan kalorin hemen düşsün.',
      go: () => router.push('/macros'),
    },
    {
      id: 'workout',
      icon: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center', web: 'fitness_center' },
      title: 'İlk antrenmanını başlat',
      hint: 'Programın hazır; setleri işaretle, dinlenme sayacı kendi çalışır.',
      go: startWorkout,
    },
    {
      id: 'weight',
      icon: { ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' },
      title: 'Kilonu gir',
      hint: 'İlerleme grafiğin buradan başlar.',
      go: () => setWeightOpen(true),
    },
    {
      id: 'photo',
      icon: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
      title: 'Profil fotoğrafını ekle',
      hint: 'Ligde ve sohbette rakiplerin seni tanısın.',
      go: () => router.push('/profile'),
    },
    {
      id: 'community',
      icon: { ios: 'person.3.fill', android: 'groups', web: 'groups' },
      title: 'Topluluğa merhaba de',
      hint: 'Ligini ve sohbeti gör, puan toplamaya başla.',
      go: () => {
        setDone((prev) => [...new Set([...prev, 'community' as StepId])]);
        router.push('/community');
      },
    },
  ];
  const count = steps.filter((s) => done.includes(s.id)).length;

  if (!session || !isNew || hidden || count === steps.length) return null;
  const next = steps.find((s) => !done.includes(s.id));

  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.title}>İlk adımların</Text>
        <Row gap={spacing.sm}>
          <Text raw style={styles.count}>{`${count}/${steps.length}`}</Text>
          <PressScale onPress={() => setHidden(true)} accessibilityLabel={tx('Gizle')} style={{ padding: 4 }}>
            <Text style={styles.hide}>Gizle</Text>
          </PressScale>
        </Row>
      </Row>
      <ProgressBar value={count / steps.length} color={colors.accent} height={6} />
      <View style={{ gap: 2, marginTop: spacing.xs }}>
        {steps.map((s) => {
          const ok = done.includes(s.id);
          const current = s === next;
          return (
            <PressScale key={s.id} onPress={s.go} disabled={ok} style={[styles.step, current && styles.current]}>
              <View style={[styles.check, ok && { backgroundColor: colors.success, borderColor: colors.success }]}>
                {ok ? (
                  <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={14} color={colors.background} />
                ) : (
                  <Icon name={s.icon} size={14} color={current ? colors.accentBright : colors.textMuted} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, ok && styles.stepDone]}>{s.title}</Text>
                {current && <Text style={styles.hint}>{s.hint}</Text>}
              </View>
              {!ok && <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} color={colors.textDim} />}
            </PressScale>
          );
        })}
      </View>
      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  count: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  hide: { fontFamily: fonts.body, fontSize: 13, color: colors.textDim },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10, paddingHorizontal: spacing.sm, borderRadius: 14 },
  current: { backgroundColor: colors.accentSoft },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  stepDone: { color: colors.textDim, textDecorationLine: 'line-through' },
  hint: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
}));
