import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Group, LinkRow } from '@/components/LinkList';
import { BodyMap, MuscleFigure } from '@/components/BodyMap';
import { ExerciseMediaView } from '@/components/ExerciseMediaView';
import { LineChart } from '@/components/Charts';
import { MovementAnim } from '@/components/MovementAnim';
import { Body, Button, Card, Chip, EmptyState, Input, Label, LockedCard, Mono, PressScale, Reveal, Row, Screen, Sheet, Stat, Tag, Title } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { deleteExerciseMedia, pickExerciseMedia, saveExerciseMedia, useExerciseMedia, type ExerciseMedia as ExerciseMediaRow } from '@/lib/exerciseMedia';
import { removeExercise, renameExercise, restoreExercise, useExercises } from '@/lib/exerciseCatalog';
import { exerciseById, isCustom, isHidden, isUnlocked, MUSCLES } from '@/lib/exercises';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { e1rm, isWorking, setKind, useWorkouts } from '@/lib/workouts';
import { setText } from '@/lib/setFormat';
import { locale, tx } from '@/lib/i18n';

export default function ExerciseScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tier, isCoach } = useAuth();
  const { records, history, active, addExercise } = useWorkouts();
  // Koçun eklediği hareketler sunucudan gelince sayfa yenilensin.
  const all = useExercises(true);
  const ex = all.find((e) => e.id === id) ?? exerciseById(id ?? '');
  // Koçun animasyonu ücretli üyelere ve koça gösterilir; diğerleri çizim animasyonunu görür.
  const { media, view, hasVideo } = useExerciseMedia(ex?.id, isCoach || tier !== 'free');
  const [animWidth, setAnimWidth] = useState(0);
  // Videosu olmayan harekette önce parlayan kaslar; hareketin çizimi bir dokunuş ötede.
  const [showMove, setShowMove] = useState(false);

  if (!ex) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'questionmark.circle', android: 'help', web: 'help' }} title="Hareket bulunamadı" />
      </Screen>
    );
  }

  const open = isUnlocked(ex, hasFeature(tier, 'full_library'));
  const rec = records[ex.id];
  const kind = setKind(ex);
  // Son yapılışlar, en yenisi üstte.
  const recent = [...history].reverse().filter((s) => s.exercises.some((x) => x.exerciseId === ex.id)).slice(0, 3);
  // Her antrenmandaki en iyi tahmini 1RM; vücut ağırlığı ve süreli harekette en çok tekrar / saniye.
  const points = history
    .map((s) => {
      const e = s.exercises.find((x) => x.exerciseId === ex.id);
      if (!e) return null;
      const best = Math.max(0, ...e.sets.filter((x) => x.done && isWorking(x)).map((x) => (kind === 'load' ? e1rm(x.kg ?? 0, x.reps ?? 0) : (x.reps ?? 0))));
      return best > 0 ? { date: new Date(s.startedAt), v: best } : null;
    })
    .filter((x): x is { date: Date; v: number } => x != null)
    .slice(-12);

  // Aynı ana kası çalıştıran, aynı kalıpta olmayan en fazla 4 hareket (yerine geçecek alternatifler).
  const similar = all
    .filter((x) => x.id !== ex.id && x.primary[0] === ex.primary[0] && x.pattern !== ex.pattern && isUnlocked(x, hasFeature(tier, 'full_library')))
    .slice(0, 4);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: '' }} />
      <Reveal index={0}>
        {/* Adlar İngilizce: büyük harfe İngilizce kuralıyla çevir ("LYING", "LYİNG" değil). */}
        <Title style={{ fontSize: 34, lineHeight: 44 }}>{ex.trName.toLocaleUpperCase('en-US')}</Title>
        <Row gap={8} style={{ marginTop: spacing.xs, flexWrap: 'wrap' }}>
          <Tag>{MUSCLES[ex.primary[0]].group}</Tag>
          <Tag color={colors.textMuted} bg={colors.surfaceAlt}>
            {ex.equipment}
          </Tag>
          {/* Türkçe adı, sadece Türkçe arayüzde. */}
          {ex.name !== ex.trName && locale() === 'tr-TR' && <Text raw style={styles.en}>{ex.name}</Text>}
        </Row>
      </Reveal>

      {!open ? (
        <LockedCard
          tier="pro"
          title="Bu hareket Pro'da"
          body="Tüm hareket kütüphanesi, animasyonlar ve kas haritası Pro ile açılır."
          preview={[['Hedef kas', MUSCLES[ex.primary[0]].group], ['Set × tekrar', '4 × 8-10'], ['Dinlenme', '90 sn']]}
          onPress={() => router.push('/plans')}
        />
      ) : (
        <>
          <Reveal index={1}>
            <View style={styles.anim} onLayout={(ev) => setAnimWidth(Math.round(ev.nativeEvent.layout.width))}>
              {/* Koçun videosu kartın tüm genişliğini kullanır. */}
              {view ? (
                animWidth > 0 && <ExerciseMediaView url={view.source} kind={view.kind} size={animWidth - 2} height={Math.round(animWidth * 0.8)} />
              ) : showMove ? (
                <MovementAnim pattern={ex.pattern} exerciseId={ex.id} size={300} />
              ) : (
                <View style={{ paddingVertical: spacing.md }}>
                  <MuscleFigure primary={ex.primary} secondary={ex.secondary} size={300} />
                </View>
              )}
            </View>
            {!view && (
              <Row gap={spacing.sm} style={{ justifyContent: 'center', marginTop: spacing.sm }}>
                <Chip label="Kaslar" active={!showMove} onPress={() => setShowMove(false)} />
                <Chip label="Animasyon" active={showMove} onPress={() => setShowMove(true)} />
              </Row>
            )}
            {hasVideo && !view && tier === 'free' && !isCoach && (
              <PressLink onPress={() => router.push('/plans')}>Koçun hazırladığı gerçek hareket videosu Pro üyelerde açılır →</PressLink>
            )}
            {isCoach && <CoachMediaControls exerciseId={ex.id} media={media} />}
            {isCoach && <CoachCatalogControls exerciseId={ex.id} />}
          </Reveal>

          <Reveal index={2}>
            <Card>
              <Label>Çalışan kaslar</Label>
              {(!!view || showMove) && <BodyMap primary={ex.primary} secondary={ex.secondary} height={230} />}
              <Row gap={spacing.md} style={{ justifyContent: 'center' }}>
                <Row gap={8}>
                  <View style={[styles.dot, { backgroundColor: colors.accentBright }]} />
                  <Text style={styles.legend}>{ex.primary.map((m) => tx(MUSCLES[m].name)).join(', ')}</Text>
                </Row>
              </Row>
              {ex.secondary.length > 0 && (
                <Row gap={8} style={{ justifyContent: 'center' }}>
                  <View style={[styles.dot, { backgroundColor: colors.accent, opacity: 0.5 }]} />
                  <Text style={[styles.legend, { color: colors.textMuted }]}>{tx('Yardımcı: {0}', [ex.secondary.map((m) => tx(MUSCLES[m].name)).join(', ')])}</Text>
                </Row>
              )}
            </Card>
          </Reveal>

          <Reveal index={3}>
            <Card>
              <Label>Nasıl yapılır</Label>
              {ex.steps.map((s, i) => (
                <Row key={i} gap={spacing.md} style={{ alignItems: 'flex-start' }}>
                  <View style={styles.step}>
                    <Text style={styles.stepText}>{i + 1}</Text>
                  </View>
                  <Body style={{ flex: 1, fontSize: 15 }}>{s}</Body>
                </Row>
              ))}
              <View style={styles.tip}>
                <Text style={styles.tipLabel}>İpucu</Text>
                <Body style={{ fontSize: 14 }}>{ex.tip}</Body>
              </View>
            </Card>
          </Reveal>

          <Reveal index={4}>
            <Card>
              <Label>Senin rekorların</Label>
              {rec ? (
                <>
                  <Row gap={spacing.sm}>
                    <Stat label={kind === 'load' ? 'En ağır' : 'En iyi'} value={setText(ex.id, rec.kg, rec.reps)} />
                    {rec.e1rm > 0 && <Stat label="Tahmini 1RM" value={tx('{0} kg', [Math.round(rec.e1rm)])} color={colors.accentBright} />}
                  </Row>
                  {points.length > 1 && (
                    <LineChart
                      values={points.map((p) => p.v)}
                      labels={points.map((p) => p.date.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }))}
                      unit={kind === 'load' ? 'kg 1RM' : kind === 'time' ? tx('sn') : tx('tekrar')}
                      color={colors.fat}
                    />
                  )}
                  {recent.map((s) => (
                    <PressScale key={s.id} onPress={() => router.push({ pathname: '/workout/summary', params: { id: s.id, from: 'history' } })}>
                      <Row gap={spacing.md} style={styles.recent}>
                        <Text raw style={styles.recentDate}>{new Date(s.startedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}</Text>
                        <Text raw style={styles.recentSets}>
                          {s.exercises
                            .filter((x) => x.exerciseId === ex.id)
                            .flatMap((x) => x.sets.filter((y) => y.done && isWorking(y)))
                            .map((y) => setText(ex.id, y.kg ?? 0, y.reps ?? 0))
                            .join('  ·  ')}
                        </Text>
                      </Row>
                    </PressScale>
                  ))}
                </>
              ) : (
                <Body muted style={{ fontSize: 14 }}>
                  Bu hareketi kaydettiğinde en iyi kilon ve gelişim grafiğin burada görünecek.
                </Body>
              )}
              {active && !active.exercises.some((e) => e.exerciseId === ex.id) && (
                <Button
                  title="Antrenmana ekle"
                  variant="outline"
                  icon={{ ios: 'plus', android: 'add', web: 'add' }}
                  onPress={() => {
                    addExercise(ex.id);
                    router.push('/workout');
                  }}
                />
              )}
              {kind === 'load' && !rec && <Body muted style={{ fontSize: 12 }}>1RM: Epley formülüyle tahmin edilir.</Body>}
            </Card>
          </Reveal>
          {similar.length > 0 && (
            <Reveal index={5}>
              <Group title="Benzer hareketler">
                {similar.map((x, i) => (
                  <LinkRow
                    key={x.id}
                    icon={{ ios: 'figure.strengthtraining.traditional', android: 'fitness_center', web: 'fitness_center' }}
                    label={x.trName}
                    sub={x.equipment}
                    href={`/exercise/${x.id}`}
                    last={i === similar.length - 1}
                  />
                ))}
              </Group>
            </Reveal>
          )}
        </>
      )}
    </Screen>
  );
}

function PressLink({ children, onPress }: { children: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Text onPress={onPress} style={styles.link}>
      {children}
    </Text>
  );
}

// Sadece koçta görünür: hareketi kütüphaneden kaldır ya da geri ekle. Koçun eklediği hareket silinir,
// uygulamayla gelen hareket gizlenir. Üyelerin geçmişi ve programları etkilenmez.
function CoachCatalogControls({ exerciseId }: { exerciseId: string }) {
  const styles = useStyles();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [trName, setTrName] = useState('');
  const [name, setName] = useState('');
  const hidden = isHidden(exerciseId);
  const custom = isCustom(exerciseId);

  function openRename() {
    const ex = exerciseById(exerciseId);
    setTrName(ex?.trName ?? '');
    setName(ex?.name ?? '');
    setNotice(null);
    setRenaming(true);
  }

  async function saveName() {
    if (trName.trim().length < 2) return setNotice('Hareketin adını yaz.');
    setBusy(true);
    const err = await renameExercise(exerciseId, custom, trName.trim(), name.trim());
    setBusy(false);
    setRenaming(false);
    setNotice(err ?? 'Hareketin adı değişti.');
  }

  async function run(fn: () => Promise<string | null>, done: string, leave = false) {
    setBusy(true);
    const err = await fn();
    setBusy(false);
    setConfirm(false);
    if (err) return setNotice(err);
    if (leave) return router.back();
    setNotice(done);
  }

  return (
    <View style={styles.coach}>
      <Text style={styles.coachLabel}>Koç · Kütüphane</Text>
      <Button title="Adını değiştir" variant="outline" onPress={openRename} />
      {hidden ? (
        <Button
          title="Listeye geri ekle"
          variant="outline"
          loading={busy}
          onPress={() => run(() => restoreExercise(exerciseId), 'Hareket tekrar listede.')}
        />
      ) : (
        <Button title="Hareketi kaldır" variant="ghost" onPress={() => setConfirm(true)} />
      )}
      {notice && <Text style={styles.notice}>{notice}</Text>}
      <Sheet visible={confirm} onClose={() => setConfirm(false)} title="Hareketi kaldır">
        <Body muted>
          {custom
            ? 'Bu hareket kütüphaneden silinecek. Üyelerin geçmiş antrenmanları silinmez.'
            : 'Hareket listelerden kaldırılacak. İstediğin zaman buradan geri ekleyebilirsin.'}
        </Body>
        <Button
          title="Evet, kaldır"
          loading={busy}
          onPress={() => run(() => removeExercise(exerciseId, custom), 'Hareket listeden kaldırıldı.', custom)}
        />
        <Button title="Vazgeç" variant="ghost" onPress={() => setConfirm(false)} />
      </Sheet>
      <Sheet visible={renaming} onClose={() => setRenaming(false)} title="Adını değiştir">
        <Label>Adı (uygulamada görünen)</Label>
        <Input value={trName} onChangeText={setTrName} placeholder="ör. Cable fly" maxLength={80} />
        <Label>Türkçe adı (aramada bulunsun)</Label>
        <Input value={name} onChangeText={setName} placeholder="ör. Kablo fly" maxLength={80} />
        {notice && <Text style={styles.notice}>{notice}</Text>}
        <Button title="Kaydet" loading={busy} onPress={saveName} />
        <Button title="Vazgeç" variant="ghost" onPress={() => setRenaming(false)} />
      </Sheet>
    </View>
  );
}

// Sadece koçta görünür: bu harekete animasyon yükle, değiştir ya da kaldır.
function CoachMediaControls({ exerciseId, media }: { exerciseId: string; media: ExerciseMediaRow | null }) {
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function upload() {
    const asset = await pickExerciseMedia();
    if (!asset) return;
    setBusy(true);
    setNotice(null);
    const err = await saveExerciseMedia(exerciseId, asset, media);
    setBusy(false);
    setNotice(err ?? 'Animasyon kaydedildi. Üyeler bu hareketi açınca otomatik görecek.');
  }

  async function remove() {
    if (!media) return;
    setBusy(true);
    const err = await deleteExerciseMedia(media);
    setBusy(false);
    setNotice(err ?? 'Animasyon kaldırıldı, çizim animasyonu gösterilecek.');
  }

  return (
    <View style={styles.coach}>
      <Text style={styles.coachLabel}>Koç · Hareket animasyonu</Text>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button
            title={media ? 'Değiştir' : 'Video / GIF yükle'}
            variant="outline"
            icon={{ ios: 'square.and.arrow.up', android: 'upload', web: 'upload' }}
            loading={busy}
            onPress={upload}
          />
        </View>
        {media && !busy && <Button title="Kaldır" variant="ghost" onPress={remove} />}
      </Row>
      {notice && <Text style={styles.notice}>{notice}</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  recent: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'flex-start' },
  recentDate: { width: 52, fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  recentSets: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright, marginTop: spacing.sm, textAlign: 'center' },
  coach: { marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent, gap: spacing.sm },
  coachLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  notice: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  en: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, alignSelf: 'center' },
  anim: {
    alignItems: 'center',
    overflow: 'hidden',
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legend: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  step: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontFamily: fonts.mono, fontSize: 12, color: colors.text },
  tip: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.accentSoft, gap: 4 },
  tipLabel: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
}));
