import { GhostBar } from '@/components/GhostBar';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/T';

import { Emoji } from '@/components/Emoji';
import { ExerciseMediaView } from '@/components/ExerciseMediaView';
import { MovementAnim } from '@/components/MovementAnim';
import { NumberCell } from '@/components/NumberCell';
import { Body, Button, Card, Chip, EmptyState, Heading, Icon, Input, Label, Mono, PressScale, ProgressBar, Ring, Row, Screen, Sheet, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useExerciseMedia } from '@/lib/exerciseMedia';
import { exerciseById } from '@/lib/exercises';
import { num, setText } from '@/lib/setFormat';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { useNow } from '@/lib/useNow';
import { isRecordSet, matchPrevious, repStep } from '@/lib/workoutMath';
import { doneSets, isWorking, sessionVolume, setKind, suggestNext, useWorkouts, type SetLog, type SetType } from '@/lib/workouts';
import { locale, tx } from '@/lib/i18n';

// 1 saati geçince s:dd:ss (açık kalmış antrenmanda "1285:12" gibi dakika yığını görünmesin).
const fmt = (sec: number) => {
  const t = Math.max(0, Math.floor(sec));
  const ss = String(t % 60).padStart(2, '0');
  if (t < 3600) return `${Math.floor(t / 60)}:${ss}`;
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${ss}`;
};

export default function WorkoutScreen() {
  const colors = useColors();
  const styles = useStyles();
  const w = useWorkouts();
  const now = useNow();
  const [confirm, setConfirm] = useState<null | 'finish' | 'discard'>(null);
  const active = w.active;

  if (!active) {
    return (
      <Screen full edges={['top', 'bottom']}>
        <EmptyState icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }} title="Aktif antrenman yok" />
        <Button title="Antrenman sekmesine dön" onPress={() => router.back()} />
      </Screen>
    );
  }

  const elapsed = (now - new Date(active.startedAt).getTime()) / 1000;
  const totalDone = doneSets(active);
  const totalSets = active.exercises.reduce((a, e) => a + e.sets.length, 0);
  const exDone = active.exercises.filter((e) => e.sets.length > 0 && e.sets.every((s) => s.done)).length;

  function finish() {
    const done = w.finish();
    setConfirm(null);
    if (done) router.replace({ pathname: '/workout/summary', params: { id: done.id } });
    else router.back();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        full
        edges={['top']}
        header={
          <Row style={{ justifyContent: 'space-between' }}>
            <PressScale accessibilityLabel="Küçült" onPress={() => router.back()} style={styles.round}>
              <Icon name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={20} />
            </PressScale>
            <View style={{ alignItems: 'center' }}>
              <Label>{active.title}</Label>
              <Text style={styles.clock}>{fmt(elapsed)}</Text>
            </View>
            <PressScale onPress={() => setConfirm('finish')} style={styles.finish}>
              <Text style={styles.finishText}>Bitir</Text>
            </PressScale>
          </Row>
        }>
        <Card>
          <Row gap={spacing.md} style={{ alignItems: 'center' }}>
            <Ring value={totalSets ? totalDone / totalSets : 0} size={64} stroke={7} gradient={[colors.accent, colors.water]}>
              <Text raw maxFontSizeMultiplier={1.2} style={styles.ringNum}>{`${totalDone}/${totalSets}`}</Text>
              <Text style={styles.ringSub}>set</Text>
            </Ring>
            <Stat wide emoji="⚖" tint={colors.silver} label="Hacim" value={tx('{0} kg', [Math.round(sessionVolume(active)).toLocaleString(locale())])} />
            <Stat emoji="💪" tint={colors.accentBright} label="Hareket" value={`${exDone}/${active.exercises.length}`} />
          </Row>
        </Card>

        <GhostBar />

        {active.exercises.map((e, ei) => (
          <ExerciseCard key={`${e.exerciseId}-${ei}`} index={ei} />
        ))}

        <Button title="Hareket ekle" variant="outline" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={() => router.push({ pathname: '/library', params: { pick: '1' } })} />
        <PressScale onPress={() => setConfirm('discard')} style={{ alignItems: 'center', paddingVertical: spacing.md }}>
          <Text style={[styles.finishText, { color: colors.danger }]}>Antrenmanı sil</Text>
        </PressScale>
        {/* Alttaki dinlenme çubuğu (telefonda iki satır) son kartın üstünü kapatmasın. */}
        <View style={{ height: 140 }} />
      </Screen>

      <RestBar />

      <Sheet visible={confirm != null} onClose={() => setConfirm(null)} title={confirm === 'finish' ? 'Antrenmanı bitir' : 'Antrenmanı sil'}>
        <Body muted>
          {confirm === 'finish'
            ? totalDone
              ? tx('{0} set kaydedilecek. İşaretlenmeyen setler kaydedilmez.', [totalDone])
              : 'Hiç set işaretlemedin; antrenman kaydedilmeden kapanacak.'
            : 'Bu antrenmandaki tüm setler silinecek.'}
        </Body>
        {confirm === 'finish' ? (
          <Button title="Bitir ve kaydet" arrow onPress={finish} />
        ) : (
          <Button
            title="Evet, sil"
            onPress={() => {
              w.discard();
              setConfirm(null);
              router.back();
            }}
          />
        )}
        <Button title="Vazgeç" variant="ghost" onPress={() => setConfirm(null)} />
      </Sheet>
    </View>
  );
}

// Üst özetteki küçük istatistik: renkli ikon + değer (Bugün kartındaki karolarla aynı dil).
function Stat({ emoji, tint, label, value, wide }: { emoji: string; tint: string; label: string; value: string; wide?: boolean }) {
  const styles = useStyles();
  return (
    <Row gap={spacing.sm} style={{ flex: wide ? 1.3 : 1 }}>
      <View style={[styles.chip, { backgroundColor: tint + '22' }]}>
        <Emoji char={emoji} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.statLabel}>{label}</Text>
        <Mono fit style={{ fontSize: 15 }}>{value}</Mono>
      </View>
    </Row>
  );
}

function ExerciseCard({ index }: { index: number }) {
  const colors = useColors();
  const styles = useStyles();
  const w = useWorkouts();
  const e = w.active!.exercises[index];
  const ex = exerciseById(e.exerciseId);
  const prev = w.lastSetsFor(e.exerciseId);
  const kind = setKind(ex);
  const next = suggestNext(prev, e.target?.reps, ex?.equipment, repStep(kind));
  const prevFor = matchPrevious(e.sets, prev);
  const pref = w.prefs[e.exerciseId];
  const rec = w.records[e.exerciseId];
  const count = w.active!.exercises.length;
  // Süperset: bu hareket sonrakiyle bağlıysa set sonrası dinlenme başlamaz, sıradaki harekete geçilir.
  const linkedNext = !!e.superset && index < count - 1;
  const linkedPrev = !!w.active!.exercises[index - 1]?.superset;
  const [edit, setEdit] = useState<number | null>(null);
  const [plates, setPlates] = useState(false);
  const { tier, isCoach } = useAuth();
  const { view } = useExerciseMedia(e.exerciseId, isCoach || tier !== 'free');
  const [big, setBig] = useState(false);
  const [bigWidth, setBigWidth] = useState(0);
  // Kilosu ya da tekrarı boş bir sete ✓ basılınca o satır kırmızı yanar.
  const [missing, setMissing] = useState<number | null>(null);
  // İşaretli seti olan hareket tek dokunuşla silinmez; önce sorulur.
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [menu, setMenu] = useState(false);

  function toggle(si: number, set: SetLog) {
    if (set.done) return w.updateSet(index, si, { done: false });
    const p = prevFor[si] ?? prev?.[prev.length - 1];
    // Vücut ağırlığında kilo boşsa ek yük yok demektir.
    const kg = set.kg ?? p?.kg ?? (kind === 'load' ? null : 0);
    const reps = set.reps ?? p?.reps ?? null;
    if (kg == null || reps == null) return setMissing(si);
    setMissing(null);
    w.updateSet(index, si, { kg, reps, done: true });
    // Rekorda güçlü, normal sette hafif titreşim.
    if (Platform.OS !== 'web')
      isRecordSet({ ...set, kg, reps }, rec) ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Son setten sonra dinlenme başlamaz; antrenman bitmiştir.
    const left = w.active!.exercises.reduce((n, x) => n + x.sets.filter((y) => !y.done).length, 0);
    if (!linkedNext && left > 1) w.startRest(pref?.rest ?? w.restSeconds, ex?.trName);
  }

  // Isınma setleri numara almaz (I); çalışma setleri 1'den sayılır.
  let n = 0;
  const setsDone = e.sets.filter((s) => s.done).length;
  const complete = e.sets.length > 0 && setsDone === e.sets.length;
  // Hareket tamamlanınca kart küçülür, sıradaki hareket hemen görünür; dokununca açılır. Bir set geri alınırsa kendiliğinden açılır.
  const [open, setOpen] = useState(false);
  const volume = sessionVolume({ exercises: [e] });
  const collapsed = complete && !open;
  const marks = e.sets.map((s) => (s.type === 'warmup' ? 'I' : s.type === 'drop' ? 'D' : s.type === 'failure' ? 'T' : String(++n)));

  return (
    <Card style={[(linkedNext || linkedPrev) && { borderColor: colors.accent }, complete && { borderColor: colors.success }]}>
      {(linkedNext || linkedPrev) && (
        <Row gap={6}>
          <Icon name={{ ios: 'link', android: 'link', web: 'link' }} size={14} color={colors.accentBright} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright }}>
            {linkedNext ? 'Süperset: setten sonra sıradaki harekete geç' : 'Süperset: bu setten sonra dinlen'}
          </Text>
        </Row>
      )}
      <Row style={{ justifyContent: 'space-between' }}>
        {/* Hareketin animasyonu: koçun videosu varsa o, yoksa çizim. Dokununca büyür. */}
        <PressScale onPress={() => setBig((b) => !b)} style={styles.thumb}>
          {view ? (
            <ExerciseMediaView url={view.source} kind={view.kind} size={64} interactive={false} />
          ) : ex ? (
            <MovementAnim pattern={ex.pattern} exerciseId={ex.id} size={64} still />
          ) : null}
        </PressScale>
        <PressScale flex onPress={() => router.push(`/exercise/${e.exerciseId}`)}>
          <Row gap={6}>
            <Heading style={{ fontSize: 18, flexShrink: 1 }}>{ex?.trName ?? e.exerciseId}</Heading>
            {complete && <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={18} color={colors.success} />}
          </Row>
          <Mono style={{ color: colors.textMuted, fontSize: 12 }}>
            {collapsed
              ? volume > 0
                ? tx('{0} set · {1} kg', [setsDone, num(volume, 0)])
                : tx('{0} set', [setsDone])
              : e.target
                ? tx(kind === 'time' ? 'Hedef {0}×{1} sn' : 'Hedef {0}×{1}', [e.target.sets, e.target.reps])
                : tx('Serbest')}
            {rec ? tx(' · Rekor {0}', [setText(e.exerciseId, rec.kg, rec.reps)]) : ''}
          </Mono>
        </PressScale>
        {complete && (
          <PressScale accessibilityLabel={collapsed ? 'Aç' : 'Küçült'} onPress={() => setOpen((o) => !o)} style={{ padding: 4 }}>
            <Icon name={collapsed ? { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' } : { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }} size={18} color={colors.textMuted} />
          </PressScale>
        )}
        <PressScale accessibilityLabel="Hareket seçenekleri" onPress={() => setMenu(true)} style={{ padding: 4 }}>
          <Icon name={{ ios: 'ellipsis', android: 'more_vert', web: 'more_vert' }} size={18} color={colors.textMuted} />
        </PressScale>
      </Row>
      <ProgressBar value={e.sets.length ? setsDone / e.sets.length : 0} color={complete ? colors.success : colors.accent} height={6} />

      {!collapsed && (<>
      {pref?.note ? (
        <PressScale onPress={() => setMenu(true)}>
          <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
            <Icon name={{ ios: 'note.text', android: 'sticky_note_2', web: 'sticky_note_2' }} size={15} color={colors.gold} />
            <Text raw style={{ flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text }}>{pref.note}</Text>
          </Row>
        </PressScale>
      ) : null}
      {big && (
        // Kartın tüm genişliğini kullanır, hareket rahat görünsün.
        <PressScale onPress={() => setBig(false)} style={styles.bigMedia}>
          <View style={{ alignSelf: 'stretch', alignItems: 'center' }} onLayout={(ev) => setBigWidth(Math.round(ev.nativeEvent.layout.width))}>
            {bigWidth > 0 &&
              (view ? (
                <ExerciseMediaView url={view.source} kind={view.kind} size={bigWidth} height={Math.round(bigWidth * 0.8)} interactive={false} />
              ) : ex ? (
                <MovementAnim pattern={ex.pattern} exerciseId={ex.id} size={Math.min(bigWidth, 320)} />
              ) : null)}
          </View>
        </PressScale>
      )}

      {next && !e.sets.some((s) => s.done) && (
        <Row gap={spacing.sm} style={[styles.tip, next.reason === 'up' && { backgroundColor: colors.accent + '1F' }]}>
          <Emoji char={next.reason === 'up' ? '⚡' : '🎯'} size={18} />
          <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 13, color: next.reason === 'up' ? colors.accentBright : colors.textMuted }}>
            {tx(
              next.reason === 'up'
                ? 'Kiloyu artır: bugün {0}. Geçen sefer bütün tekrarlar tamamdı.'
                : next.reason === 'reps'
                  ? 'Bugün her sette {0} dene.'
                  : 'Aynı yerde kal: {0}. Önce hedefi tamamla.',
              [setText(e.exerciseId, next.kg, next.reps)],
            )}
          </Text>
        </Row>
      )}
      <Row style={styles.headRow}>
        <Text style={[styles.head, { width: 26 }]}>Set</Text>
        <Text style={[styles.head, { flex: 1 }]}>Önceki</Text>
        {kind !== 'time' && <Text style={[styles.head, { width: 70, textAlign: 'center' }]}>{kind === 'body' ? '+ kg' : 'kg'}</Text>}
        <Text style={[styles.head, { width: 60, textAlign: 'center' }]}>{kind === 'time' ? 'Saniye' : 'Tekrar'}</Text>
        <View style={{ width: 38 }} />
      </Row>
      {e.sets.map((s, si) => {
        const p = prevFor[si];
        return (
          <Row key={si} style={[styles.setRow, s.done && { backgroundColor: colors.successSoft }, missing === si && { borderWidth: 1, borderColor: colors.danger }]}>
            <PressScale onPress={() => setEdit(si)} style={[styles.setBadge, s.done && { backgroundColor: colors.success + '33' }]}>
              <Text raw style={[styles.setIndex, s.type && { color: s.type === 'warmup' ? colors.textMuted : colors.accentBright }]}>{marks[si]}</Text>
              {s.rpe != null && <Text raw style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted }}>@{s.rpe}</Text>}
            </PressScale>
            {s.done && isRecordSet(s, rec) ? (
              <Text style={[styles.prev, { fontFamily: fonts.bodyBold, color: colors.accentBright }]}>Yeni rekor</Text>
            ) : (
              <Text style={styles.prev}>{!p ? '—' : kind === 'load' || p.kg ? `${num(p.kg ?? 0)}×${p.reps}` : kind === 'time' ? tx('{0} sn', [p.reps]) : `${p.reps}`}</Text>
            )}
            {kind !== 'time' && (
              <NumberCell
                value={kind === 'body' && !s.kg ? null : s.kg}
                placeholder={p?.kg ? num(p.kg) : kind === 'body' ? '0' : 'kg'}
                decimal
                width={70}
                label="kg"
                // Değeri silinen set işaretli kalmaz; yoksa bitirirken sessizce kaybolurdu.
                onChange={(v) => w.updateSet(index, si, { kg: v ?? (kind === 'body' ? 0 : null), ...(v == null && kind === 'load' ? { done: false } : {}) })}
              />
            )}
            <NumberCell
              value={s.reps}
              placeholder={p?.reps != null ? String(p.reps) : (e.target?.reps.split('-')[0] ?? '—')}
              width={60}
              label={kind === 'time' ? 'Saniye' : 'Tekrar'}
              onChange={(v) => w.updateSet(index, si, { reps: v, ...(v == null ? { done: false } : {}) })}
            />
            <CheckButton done={s.done} onPress={() => toggle(si, s)} />
          </Row>
        );
      })}
      {missing != null && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger, textAlign: 'center' }}>{kind === 'load' ? "Önce kilo ve tekrarı yaz, sonra ✓'ye bas." : kind === 'time' ? "Önce süreyi yaz, sonra ✓'ye bas." : "Önce tekrarı yaz, sonra ✓'ye bas."}</Text>}
      <Row style={{ justifyContent: 'space-around' }}>
        <PressScale onPress={() => w.addSet(index)} style={styles.addSet}>
          <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={14} color={colors.textMuted} />
          <Text style={[styles.head, { color: colors.textMuted, fontSize: 13 }]}>Set ekle</Text>
        </PressScale>
        {kind === 'load' && (
          <PressScale onPress={() => w.addWarmup(index)} style={styles.addSet}>
            <Icon name={{ ios: 'flame', android: 'local_fire_department', web: 'local_fire_department' }} size={14} color={colors.textMuted} />
            <Text style={[styles.head, { color: colors.textMuted, fontSize: 13 }]}>Isınma ekle</Text>
          </PressScale>
        )}
        {ex?.equipment === 'Barbell' && (
          <PressScale onPress={() => setPlates(true)} style={styles.addSet}>
            <Icon name={{ ios: 'circle.circle', android: 'album', web: 'album' }} size={14} color={colors.textMuted} />
            <Text style={[styles.head, { color: colors.textMuted, fontSize: 13 }]}>Plaka</Text>
          </PressScale>
        )}
      </Row>
      </>)}
      <SetSheet
        set={edit == null ? null : (e.sets[edit] ?? null)}
        canRemove={e.sets.length > 1}
        onClose={() => setEdit(null)}
        onChange={(patch) => edit != null && w.updateSet(index, edit, patch)}
        onRemove={() => {
          if (edit != null) w.removeSet(index, edit);
          setEdit(null);
        }}
      />
      <Sheet visible={menu} onClose={() => setMenu(false)} title={ex?.trName ?? e.exerciseId}>
        <View>
          <MenuRow
            icon={{ ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' }}
            label="Başka hareketle değiştir"
            onPress={() => (setMenu(false), router.push({ pathname: '/library', params: { swap: String(index) } }))}
          />
          {index > 0 && (
            <MenuRow icon={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }} label="Yukarı taşı" onPress={() => (setMenu(false), w.moveExercise(index, -1))} />
          )}
          {index < count - 1 && (
            <MenuRow icon={{ ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' }} label="Aşağı taşı" onPress={() => (setMenu(false), w.moveExercise(index, 1))} />
          )}
          {index < count - 1 && (
            <MenuRow
              icon={{ ios: 'link', android: 'link', web: 'link' }}
              label={e.superset ? 'Süperseti kaldır' : 'Sonraki hareketle süperset yap'}
              onPress={() => (setMenu(false), w.toggleSuperset(index))}
            />
          )}
          <MenuRow
            icon={{ ios: 'trash', android: 'delete', web: 'delete' }}
            label="Hareketi kaldır"
            danger
            onPress={() => {
              setMenu(false);
              if (setsDone > 0) setConfirmRemove(true);
              else w.removeExercise(index);
            }}
          />
        </View>
        <Label>Bu harekette dinlenme</Label>
        <Row gap={spacing.sm}>
          {[undefined, 60, 90, 120, 180].map((sec) => (
            <Chip key={String(sec)} fill label={sec == null ? 'Genel' : restLabel(sec)} active={pref?.rest === sec} onPress={() => w.setPref(e.exerciseId, { rest: sec })} />
          ))}
        </Row>
        <Label>Not (her antrenmanda görünür)</Label>
        <Input value={pref?.note ?? ''} onChangeText={(note) => w.setPref(e.exerciseId, { note })} placeholder="Ör. koltuk 4, dar tutuş" maxLength={120} />
        <Button title="Tamam" onPress={() => setMenu(false)} />
      </Sheet>
      <PlateSheet visible={plates} onClose={() => setPlates(false)} start={e.sets.find((s) => !s.done && isWorking(s))?.kg ?? next?.kg ?? 60} />
      <Sheet visible={confirmRemove} onClose={() => setConfirmRemove(false)} title="Hareketi kaldır">
        <Body muted raw>{ex?.trName ?? e.exerciseId}</Body>
        <Button
          title="Evet, kaldır"
          onPress={() => {
            setConfirmRemove(false);
            w.removeExercise(index);
          }}
        />
        <Button title="Vazgeç" variant="ghost" onPress={() => setConfirmRemove(false)} />
      </Sheet>
    </Card>
  );
}

const restLabel = (s: number) => (s < 120 ? tx('{0} sn', [s]) : tx('{0} dk', [s / 60]));

function MenuRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  const color = danger ? colors.danger : colors.text;
  return (
    <PressScale onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
      <Row gap={spacing.md}>
        <Icon name={icon} size={18} color={danger ? colors.danger : colors.accentBright} />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color }}>{label}</Text>
      </Row>
    </PressScale>
  );
}

const SET_TYPES: { type: SetType | undefined; label: string }[] = [
  { type: undefined, label: 'Normal' },
  { type: 'warmup', label: 'Isınma' },
  { type: 'drop', label: 'Drop set' },
  { type: 'failure', label: 'Tükeniş' },
];

// Set ayarları: set türü ve RPE (1-10 zorluk; 10 = bir tekrar daha yapamazdım).
function SetSheet({
  set,
  canRemove,
  onClose,
  onChange,
  onRemove,
}: {
  set: SetLog | null;
  canRemove: boolean;
  onClose: () => void;
  onChange: (patch: Partial<SetLog>) => void;
  onRemove: () => void;
}) {
  return (
    <Sheet visible={set != null} onClose={onClose} title="Set ayarları">
      <Label>Set türü</Label>
      <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
        {SET_TYPES.map((t) => (
          <Chip key={t.label} label={t.label} active={set?.type === t.type} onPress={() => onChange({ type: t.type })} />
        ))}
      </Row>
      <Label>RPE: ne kadar zordu?</Label>
      <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
        {[undefined, 6, 7, 8, 9, 10].map((r) => (
          <Chip key={String(r)} label={r == null ? 'Yok' : String(r)} active={set?.rpe === r} onPress={() => onChange({ rpe: r })} />
        ))}
      </Row>
      <Body muted style={{ fontSize: 13 }}>
        10 = bir tekrar daha yapamazdım, 8 = iki tekrar daha yapabilirdim.
      </Body>
      {canRemove && !set?.done && <Button title="Seti sil" variant="ghost" onPress={onRemove} />}
      <Button title="Tamam" onPress={onClose} />
    </Sheet>
  );
}

const BAR_KG = 20;
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

// Plaka hesaplayıcı: 20 kg bar için her tarafa hangi plakalar takılır.
function platesFor(kg: number): { plates: number[]; rest: number } {
  let side = Math.max(0, (kg - BAR_KG) / 2);
  const plates: number[] = [];
  for (const p of PLATES) {
    while (side >= p - 1e-9) {
      plates.push(p);
      side -= p;
    }
  }
  return { plates, rest: Math.round(side * 100) / 100 };
}

function PlateSheet({ visible, onClose, start }: { visible: boolean; onClose: () => void; start: number }) {
  const colors = useColors();
  const [kg, setKg] = useState(start);
  useEffect(() => {
    if (visible) setKg(start);
  }, [visible, start]);
  const { plates, rest } = platesFor(kg);
  return (
    <Sheet visible={visible} onClose={onClose} title="Plaka hesaplayıcı">
      <Row style={{ justifyContent: 'space-between' }}>
        <PressScale accessibilityLabel="Azalt" onPress={() => setKg((k) => Math.max(BAR_KG, k - 2.5))} style={{ padding: spacing.sm }}>
          <Icon name={{ ios: 'minus', android: 'remove', web: 'remove' }} size={20} color={colors.text} />
        </PressScale>
        <Mono style={{ fontSize: 28, color: colors.text }}>{tx('{0} kg', [kg.toLocaleString(locale())])}</Mono>
        <PressScale accessibilityLabel="Ekle" onPress={() => setKg((k) => k + 2.5)} style={{ padding: spacing.sm }}>
          <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} color={colors.text} />
        </PressScale>
      </Row>
      <Label>Her tarafa</Label>
      <Row gap={spacing.sm} style={{ flexWrap: 'wrap', minHeight: 44, alignItems: 'center' }}>
        {plates.length ? (
          plates.map((p, i) => (
            <View
              key={i}
              style={{
                height: 28 + p * 1.6,
                minWidth: 40,
                paddingHorizontal: 6,
                borderRadius: radius.sm,
                backgroundColor: p >= 20 ? colors.accent : colors.surfaceHigh,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text raw style={{ fontFamily: fonts.mono, fontSize: 13, color: p >= 20 ? colors.primaryText : colors.text }}>
                {p.toLocaleString(locale())}
              </Text>
            </View>
          ))
        ) : (
          <Body muted>Sadece bar.</Body>
        )}
      </Row>
      <Body muted style={{ fontSize: 13 }}>
        {rest > 0 ? tx('20 kg bar varsayıldı. Her tarafa {0} kg tam oturmuyor.', [rest.toLocaleString(locale())]) : '20 kg bar varsayıldı.'}
      </Body>
      <Button title="Tamam" onPress={onClose} />
    </Sheet>
  );
}

// Set onay düğmesi: işaretlenince kısa bir büyüyüp oturma animasyonu.
function CheckButton({ done, onPress }: { done: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const scale = useSharedValue(1);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current) scale.value = withSequence(withTiming(1.22, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 }));
    was.current = done;
  }, [done, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <PressScale accessibilityLabel="Seti tamamla" onPress={onPress}>
      <Animated.View style={[styles.check, done && styles.checkOn, pop]}>
        <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={15} color={done ? colors.primaryText : colors.textDim} />
      </Animated.View>
    </PressScale>
  );
}

// Dinlenme sayacı: set işaretlenince tam ekran geri sayım açılır (küçültülünce altta çubuk olur).
// Son 3 saniyede hafif titreşir, bitince titreşim ve ses gelir.
function RestBar() {
  const colors = useColors();
  const styles = useStyles();
  const { rest, stopRest, startRest, restSeconds, setRestSeconds, active } = useWorkouts();
  const now = useNow(250);
  const left = rest ? Math.max(0, (rest.endsAt - now) / 1000) : 0;
  const secs = Math.ceil(left);
  // Küçültme tercihi hatırlanır: çubuğu seçen üyenin önüne her sette tam ekran çıkmaz.
  const [minimized, setMinimized] = useStored('device:rest-minimized', false);
  const resting = rest != null;
  // Sıradaki set: önce dinlenilen hareketin kalan seti, bittiyse listedeki ilk kalan set.
  const pending = (active?.exercises ?? []).filter((e) => e.sets.some((s) => !s.done));
  const upcoming = pending.find((e) => exerciseById(e.exerciseId)?.trName === rest?.exercise) ?? pending[0];
  const upSet = upcoming?.sets.find((s) => !s.done);
  const upText = upcoming && upSet
    ? [exerciseById(upcoming.exerciseId)?.trName ?? '', upSet.kg != null && upSet.reps != null ? setText(upcoming.exerciseId, upSet.kg, upSet.reps) : null].filter(Boolean).join(' · ')
    : null;

  useEffect(() => {
    if (rest && secs > 0 && secs <= 3 && Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [rest, secs]);

  return (
    <View style={[styles.restBar, { backgroundColor: colors.background }]}>
      <Modal visible={resting && !minimized} transparent animationType="fade" onRequestClose={() => setMinimized(true)}>
        <View style={[styles.restFull, { backgroundColor: colors.background }]}>
          <View style={{ alignItems: 'center', gap: spacing.md }}>
            <Row gap={spacing.sm}>
              <Emoji char="💧" size={22} />
              <Text style={styles.restTitle}>DİNLEN</Text>
            </Row>
            <Ring
              value={rest ? left / rest.total : 0}
              size={260}
              stroke={18}
              color={colors.gold}
              gradient={secs <= 3 ? undefined : [colors.accent, colors.water]}>
              <Text style={[styles.restBig, { color: secs <= 3 ? colors.gold : colors.text }]}>{fmt(secs)}</Text>
              <Text raw style={styles.restTotal}>{`/ ${fmt(rest?.total ?? 0)}`}</Text>
            </Ring>
            {upText ? (
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Text style={styles.restNext}>Sıradaki set</Text>
                <Text raw style={styles.restSub}>{upText}</Text>
              </View>
            ) : null}
          </View>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button title="-15 sn" variant="outline" onPress={() => startRest(Math.max(5, Math.round(left) - 15))} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="+15 sn" variant="outline" onPress={() => startRest(Math.round(left) + 15)} />
            </View>
          </Row>
          <Button title="Sıradaki sete geç" arrow onPress={stopRest} />
          <PressScale onPress={() => setMinimized(true)} style={{ alignSelf: 'center' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted }}>Küçült</Text>
          </PressScale>
        </View>
      </Modal>
      {rest ? (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <PressScale onPress={() => setMinimized(false)} accessibilityLabel="Sayacı büyüt">
              <Row gap={6}>
                <Text style={styles.restClock}>{fmt(Math.ceil(left))}</Text>
                <Icon name={{ ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }} size={18} color={colors.textMuted} />
              </Row>
            </PressScale>
            <Row gap={spacing.sm}>
              <Chip label="-15" onPress={() => startRest(Math.max(5, Math.round(left) - 15))} />
              <Chip label="+15" onPress={() => startRest(Math.round(left) + 15)} />
              <Chip label="Geç" onPress={stopRest} />
            </Row>
          </Row>
          <ProgressBar value={left / rest.total} color={secs <= 3 ? colors.gold : colors.accent} height={6} />
          {upText ? <Text raw numberOfLines={1} style={styles.restHint}>{tx('Sıradaki: {0}', [upText])}</Text> : null}
        </>
      ) : (
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', rowGap: spacing.sm }}>
          <Label>Dinlenme süresi</Label>
          <Row gap={spacing.xs}>
            {[60, 90, 120, 180].map((s) => (
              <Chip key={s} label={restLabel(s)} active={restSeconds === s} onPress={() => setRestSeconds(s)} />
            ))}
          </Row>
        </Row>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  bigMedia: {
    alignItems: 'center',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  round: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clock: { fontFamily: fonts.mono, fontSize: 20, color: colors.text, marginTop: 4 },
  finish: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.sm, backgroundColor: colors.success },
  finishText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primaryText },
  ringNum: { fontFamily: fonts.display, fontSize: 16, lineHeight: 22, color: colors.text },
  ringSub: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  chip: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  statLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  tip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.sheen },
  setBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheen },
  headRow: { gap: spacing.sm, paddingHorizontal: 8 },
  head: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  setRow: { gap: spacing.sm, paddingHorizontal: 8, paddingVertical: 8, borderRadius: radius.sm },
  setIndex: { fontFamily: fonts.mono, fontSize: 14, color: colors.text },
  prev: { flex: 1, fontFamily: fonts.mono, fontSize: 13, color: colors.textDim },
  check: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.success, borderColor: colors.success },
  addSet: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: spacing.sm },
  restBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  restClock: { fontFamily: fonts.mono, fontSize: 24, color: colors.text },
  restFull: { flex: 1, justifyContent: 'center', gap: spacing.lg, paddingHorizontal: spacing.lg },
  restBig: { fontFamily: fonts.display, fontSize: 72, lineHeight: 94 },
  restTotal: { fontFamily: fonts.mono, fontSize: 13, color: colors.textDim },
  restTitle: { fontFamily: fonts.display, fontSize: 22, lineHeight: 30, color: colors.text },
  restSub: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text, textAlign: 'center' },
  restNext: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  restHint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
}));
