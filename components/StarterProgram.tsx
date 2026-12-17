// Ücretsiz başlangıç programı kartı (Antrenman sekmesi). 4 hafta, haftada 3 gün; sıradaki gün öne çıkar,
// gün kartına dokununca hareketleri açılır. Kişiye özel program Pro'da.
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, GradientCard, Icon, Label, Mono, PressScale, ProgressBar, Row, Tag } from '@/components/ui';
import { fonts, radius, spacing, tierColors } from '@/constants/theme';
import { exerciseById, MUSCLES } from '@/lib/exercises';
import { tx } from '@/lib/i18n';
import { dayDative, STARTER_KEYS, STARTER_WEEKS, starterDay, starterProgress, type StarterKey } from '@/lib/starter';
import { makeStyles, useColors } from '@/lib/theme';
import { estimateMinutes, type ProgramDay } from '@/lib/program';
import type { Session } from '@/lib/workouts';

// Süre tahmini Bugün kartı ve Antrenman sekmesiyle aynı hesaptan gelir.
const minutes = (d: ProgramDay) => estimateMinutes(d);

export function StarterProgram({
  history,
  active,
  onStart,
}: {
  history: Session[];
  active: Session | null;
  onStart: (day: ProgramDay) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const progress = useMemo(() => starterProgress(history), [history]);
  const [picked, setPicked] = useState<StarterKey>(progress.next ?? 'A');
  useEffect(() => setPicked(progress.next ?? 'A'), [progress.next]);
  const day = starterDay(picked, progress.week);

  return (
    <GradientCard colors={tierColors.pro} style={{ gap: spacing.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Başlangıç programı</Label>
        <Tag color={colors.success} bg={colors.successSoft}>
          Ücretsiz
        </Tag>
      </Row>
      <View style={{ gap: 4 }}>
        <Text style={styles.title}>İlk 4 hafta: tam vücut</Text>
        <Mono style={{ color: colors.textMuted }}>
          {progress.finished
            ? tx('{0} antrenmanın hepsi bitti', [progress.done])
            : tx('Haftada 3 gün · ~{0} dk · hafta {1} / {2}', [minutes(day), progress.week, STARTER_WEEKS])}
        </Mono>
        <ProgressBar value={progress.done / (STARTER_WEEKS * STARTER_KEYS.length)} />
      </View>

      {progress.finished ? (
        <>
          <Body style={{ fontSize: 14 }}>
            4 haftayı tamamladın. Bundan sonrası için ölçülerine göre sana özel programını oluştur.
          </Body>
          <Button title="Sana özel program" arrow onPress={() => router.push('/program-wizard')} />
        </>
      ) : (
        <>
          <Row gap={spacing.sm}>
            {STARTER_KEYS.map((k) => {
              const d = starterDay(k, progress.week);
              const st = progress.status[k];
              const on = picked === k;
              return (
                <PressScale key={k} flex onPress={() => setPicked(k)} accessibilityLabel={tx('Gün {0}', [k])}>
                  <View style={[styles.day, on && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.dayKey, { color: on ? colors.accentBright : colors.textMuted }]}>
                      {tx('Gün {0}', [k])}
                    </Text>
                    <Text numberOfLines={2} style={styles.dayFocus}>
                      {tx(d.focus)}
                    </Text>
                    <Text
                      style={[
                        styles.dayStatus,
                        {
                          color: st === 'done' ? colors.success : st === 'next' ? colors.accentBright : colors.textDim,
                        },
                      ]}>
                      {st === 'done' ? 'Tamamlandı' : st === 'next' ? 'Sıradaki' : tx(d.day)}
                    </Text>
                  </View>
                </PressScale>
              );
            })}
          </Row>

          <View style={{ gap: 6 }}>
            {day.exercises.map((e, i) => {
              const ex = exerciseById(e.exerciseId);
              return (
                <PressScale
                  key={e.exerciseId}
                  onPress={() => router.push(`/exercise/${e.exerciseId}`)}
                  style={styles.row}>
                  <Text style={styles.index}>{String(i + 1).padStart(2, '0')}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{ex?.trName ?? e.exerciseId}</Text>
                    <Text numberOfLines={1} style={styles.muscle}>
                      {ex?.primary.map((m) => tx(MUSCLES[m].name)).join(', ')}
                    </Text>
                  </View>
                  <Mono style={{ color: colors.textMuted }}>
                    {e.sets}×{e.reps}
                  </Mono>
                </PressScale>
              );
            })}
          </View>

          <Button
            title={active ? 'Antrenmana dön' : tx(`${dayDative(picked)} başla`)}
            variant={active ? 'outline' : 'primary'}
            icon={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
            onPress={() => onStart(day)}
          />
        </>
      )}

      <PressScale onPress={() => router.push('/plans')} style={styles.footer}>
        <Icon
          name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
          size={13}
          color={colors.textMuted}
        />
        <Text style={styles.footerText}>Sana özel program Pro'da</Text>
      </PressScale>
    </GradientCard>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.text },
  day: {
    gap: 4,
    padding: spacing.sm,
    minHeight: 92,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  dayKey: { fontFamily: fonts.mono, fontSize: 11 },
  dayFocus: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text, flex: 1 },
  dayStatus: { fontFamily: fonts.bodyBold, fontSize: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  index: { width: 20, fontFamily: fonts.mono, fontSize: 12, color: colors.textDim },
  name: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  muscle: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footerText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
}));
