// Geçmişteki antrenmanı düzeltme: yanlış yazılan kilo ya da tekrar, fazla set. Kaydedince hacim ve rekorlar yeniden hesaplanır.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { NumberCell } from '@/components/NumberCell';
import { Text } from '@/components/T';
import { Body, Button, Card, EmptyState, Heading, Icon, PressScale, Row, Screen } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { exerciseById } from '@/lib/exercises';
import { makeStyles, useColors } from '@/lib/theme';
import { isWorking, setKind, useWorkouts, type ExerciseLog, type SetLog } from '@/lib/workouts';

export default function EditWorkoutScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history, editSession } = useWorkouts();
  const session = history.find((s) => s.id === id);
  const [draft, setDraft] = useState<ExerciseLog[]>(() => session?.exercises ?? []);

  if (!session) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }} title="Antrenman bulunamadı" body="Bu antrenman kaydı bu telefonda yok." />
        <Button title="Kapat" onPress={() => router.back()} />
      </Screen>
    );
  }

  const change = (ei: number, fn: (sets: SetLog[]) => SetLog[]) =>
    setDraft((d) => d.map((e, i) => (i === ei ? { ...e, sets: fn(e.sets) } : e)).filter((e) => e.sets.length > 0));
  const total = draft.reduce((n, e) => n + e.sets.length, 0);
  // Tekrarı boş set kaydedilmez; önce doldurulması ya da silinmesi gerekir.
  const broken = draft.some((e) => e.sets.some((s) => !s.reps || s.kg == null));

  return (
    <Screen edges={[]}>
      <Body muted style={{ fontSize: 13 }}>Yanlış yazdığın kilo ya da tekrarı düzelt. Hacmin ve rekorların yeniden hesaplanır.</Body>
      {draft.map((e, ei) => {
        const ex = exerciseById(e.exerciseId);
        const kind = setKind(ex);
        let n = 0;
        return (
          <Card key={`${e.exerciseId}-${ei}`} style={{ gap: spacing.sm }}>
            <Heading style={{ fontSize: 18 }}>{ex?.trName ?? e.exerciseId}</Heading>
            <Row gap={spacing.sm}>
              <Text style={[styles.head, { flex: 1 }]}>Set</Text>
              {kind !== 'time' && <Text style={[styles.head, styles.cell]}>{kind === 'body' ? '+ kg' : 'kg'}</Text>}
              <Text style={[styles.head, styles.cell]}>{kind === 'time' ? 'Saniye' : 'Tekrar'}</Text>
              <View style={{ width: 28 }} />
            </Row>
            {e.sets.map((s, si) => (
              <Row key={si} gap={spacing.sm}>
                <Text style={styles.set}>{isWorking(s) ? String(++n) : 'Isınma'}</Text>
                {kind !== 'time' && (
                  <NumberCell
                    value={kind === 'body' && !s.kg ? null : s.kg}
                    placeholder={kind === 'body' ? '0' : 'kg'}
                    decimal
                    width={80}
                    label="kg"
                    onChange={(v) => change(ei, (sets) => sets.map((x, j) => (j === si ? { ...x, kg: v ?? (kind === 'body' ? 0 : null) } : x)))}
                  />
                )}
                <NumberCell
                  value={s.reps}
                  placeholder="–"
                  width={80}
                  label={kind === 'time' ? 'Saniye' : 'Tekrar'}
                  onChange={(v) => change(ei, (sets) => sets.map((x, j) => (j === si ? { ...x, reps: v } : x)))}
                />
                <PressScale accessibilityLabel="Seti sil" onPress={() => change(ei, (sets) => sets.filter((_, j) => j !== si))} style={styles.remove}>
                  <Icon name={{ ios: 'minus.circle', android: 'remove_circle_outline', web: 'remove_circle_outline' }} size={20} color={colors.textMuted} />
                </PressScale>
              </Row>
            ))}
          </Card>
        );
      })}
      {broken && <Body style={{ fontSize: 13, color: colors.danger }}>Boş kalan kutuyu doldur ya da o seti sil.</Body>}
      {total === 0 && <Body muted style={{ fontSize: 13 }}>Hiç set kalmadı. Antrenmanı tamamen kaldırmak için geri dönüp Sil'e bas.</Body>}
      <Button
        title="Kaydet"
        disabled={broken || total === 0}
        onPress={() => {
          editSession(session.id, draft);
          router.back();
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  head: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  cell: { width: 80, textAlign: 'center' },
  set: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  remove: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' },
}));
