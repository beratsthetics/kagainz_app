import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { BodyMap } from '@/components/BodyMap';
import { RecordHero } from '@/components/RecordHero';
import { Body, Button, Card, Chip, EmptyState, GradientCard, Hero, Icon, Label, PressScale, Reveal, Row, Screen, Sheet, Stat, Title, type IconName } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth, useJoinStep } from '@/lib/auth';
import { canWriteChannel, channelById } from '@/lib/channels';
import { submitWorkout, type WorkoutPoints } from '@/lib/competition';
import { useProgress } from '@/lib/progress';
import { askReview } from '@/lib/review';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { MUSCLES, exerciseById, type Muscle } from '@/lib/exercises';
import { deltaText, num, setText } from '@/lib/setFormat';
import { exerciseDelta, isWorking, previousSession } from '@/lib/workoutMath';
import { useWorkouts, workoutMeta } from '@/lib/workouts';
import { locale, tx } from '@/lib/i18n';
import { useTrack } from '@/lib/analytics';
import { userError } from '@/lib/userError';

export default function SummaryScreen() {
  const colors = useColors();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  // Geçmişten açılınca kutlama yerine kayıt görünür: tarih, düzelt, sil, tekrarla.
  const past = from === 'history';
  const { history, active, deleteSession, repeatSession } = useWorkouts();
  const [confirmDelete, setConfirmDelete] = useState(false);
  useTrack('workout');
  const { session, tier, canPost, isCoach } = useAuth();
  const join = useJoinStep();
  const { bump } = useProgress();
  const [room, setRoom] = useState('antrenmanlar');
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = history.find((x) => x.id === id);
  const [points, setPoints] = useState<WorkoutPoints | null>(null);
  // Sunucu aynı antrenmanı iki kez saymaz; burada sadece kazanılan puanı göstermek için.
  useEffect(() => {
    if (past) return;
    if (s && session) submitWorkout(s).then(setPoints);
    // Rekor kırılan antrenman iyi bir an: mağaza puanı istenir (90 günde en fazla bir).
    if (s?.prs?.length) askReview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.id, session?.user.id]);

  if (!s) {
    return (
      <Screen full edges={['top', 'bottom']}>
        <EmptyState icon={{ ios: 'figure.strengthtraining.traditional', android: 'fitness_center', web: 'fitness_center' }} title="Antrenman bulunamadı" body="Bu antrenman kaydı bu telefonda yok." />
        <Button title="Kapat" onPress={() => router.back()} />
      </Screen>
    );
  }
  const meta = workoutMeta(s);
  const before = previousSession(history, s);
  const volumeDiff = before ? Math.round(meta.volume - (before.volume ?? 0)) : 0;
  const totalReps = s.exercises.reduce((n, e) => n + e.sets.reduce((m, x) => m + (x.done && isWorking(x) ? (x.reps ?? 0) : 0), 0), 0);
  const muscles = (Object.entries(meta.heat) as [Muscle, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const date = new Date(s.startedAt).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  // Paylaşılabilecek kanallar, Topluluk'taki adlarıyla: önce Antrenmanlar, sonra Genel ve üyeliğin açtığı salonlar.
  // Eski Plus kulüp odası yeni paylaşım almaz.
  const rooms = ['antrenmanlar', 'genel', 'pro', 'max']
    .map((id) => channelById(id))
    .filter((c): c is NonNullable<typeof c> => !!c && canWriteChannel(c, tier, isCoach))
    .map((c) => ({ id: c.id, label: c.name }));

  async function share() {
    if (!session || !isSupabaseConfigured || sharing || shared) return;
    setSharing(true);
    setError(null);
    const prs = meta.prs.length ? ` · ${meta.prs.length} rekor 🏆` : '';
    const body = meta.minutes
      ? tx('{0} bitti: {1} set, {2} kg, {3} dk{4}', [meta.title, meta.sets, meta.volume.toLocaleString(locale()), meta.minutes, prs])
      : tx('{0} bitti: {1} set, {2} kg{3}', [meta.title, meta.sets, meta.volume.toLocaleString(locale()), prs]);
    const { error: err } = await supabase.from('messages').insert({ room_id: room, user_id: session.user.id, body, kind: 'workout', meta });
    setSharing(false);
    if (err) return setError(userError(err.message));
    bump('posts');
    setShared(true);
  }

  return (
    <Screen full edges={['top', 'bottom']}>
      <Reveal index={0}>
        {past ? (
          <Row style={{ justifyContent: 'space-between' }} gap={spacing.md}>
            <View style={{ flex: 1 }}>
              <Title style={{ fontSize: 30, lineHeight: 40 }}>{s.title}</Title>
              <Body muted raw style={{ fontSize: 14 }}>{date}</Body>
            </View>
            <PressScale accessibilityLabel="Kapat" onPress={() => router.back()} style={{ padding: spacing.sm }}>
              <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={20} />
            </PressScale>
          </Row>
        ) : (
          <Hero lines={['Antrenman', 'tamam']} size={44} />
        )}
      </Reveal>

      {!!s.prs?.length && (
        <Reveal index={1}>
          <RecordHero prs={s.prs} />
        </Reveal>
      )}

      <Reveal index={1}>
        <GradientCard colors={tierColors.pro}>
          {!past && <Label>{meta.title}</Label>}
          <Row gap={spacing.sm}>
            <Stat label="Süre" value={meta.minutes ? tx('{0} dk', [meta.minutes]) : '–'} />
            <Stat label="Set" value={`${meta.sets}`} />
            {/* Sadece vücut ağırlığıyla yapılan antrenmanda hacim 0'dır; tekrar sayısı daha çok şey söyler. */}
            {meta.volume > 0 ? <Stat label="Hacim" value={tx('{0} kg', [num(meta.volume, 0)])} /> : <Stat label="Tekrar" value={num(totalReps, 0)} />}
          </Row>
          {before && meta.volume > 0 && (before.volume ?? 0) > 0 && (
            <Row gap={spacing.sm}>
              <Icon
                name={volumeDiff > 0 ? { ios: 'arrow.up.right', android: 'trending_up', web: 'trending_up' } : { ios: 'equal', android: 'compare_arrows', web: 'compare_arrows' }}
                size={18}
                color={volumeDiff > 0 ? colors.success : colors.textMuted}
              />
              <Body raw style={{ flex: 1, fontSize: 14, color: volumeDiff > 0 ? colors.success : colors.textMuted }}>
                {volumeDiff > 0
                  ? tx('Bir önceki {0} antrenmanından {1} kg fazla kaldırdın.', [s.title, num(volumeDiff, 0)])
                  : volumeDiff === 0
                    ? tx('Bir önceki {0} antrenmanınla aynı hacim.', [s.title])
                    : tx('Bir önceki {0} antrenmanında hacim {1} kg fazlaydı.', [s.title, num(-volumeDiff, 0)])}
              </Body>
            </Row>
          )}
        </GradientCard>
      </Reveal>

      <Reveal index={2}>
        <Card style={{ gap: 0 }}>
          <Row style={{ justifyContent: 'space-between', paddingBottom: spacing.sm }}>
            <Label>Hareketler</Label>
            <Body muted style={{ fontSize: 12 }}>geçen sefere göre</Body>
          </Row>
          {s.exercises.map((e, i) => {
            const delta = exerciseDelta(history, s, e.exerciseId);
            const d = delta && deltaText(e.exerciseId, delta);
            const work = e.sets.filter((x) => x.done && isWorking(x));
            return (
              <View key={`${e.exerciseId}-${i}`} style={{ paddingVertical: 10, gap: 2, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
                  <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{exerciseById(e.exerciseId)?.trName ?? e.exerciseId}</Text>
                  <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: d?.sign === 1 ? colors.success : colors.textMuted }}>{d ? d.text : tx('ilk kez')}</Text>
                </Row>
                <Body muted raw style={{ fontSize: 13 }}>{work.map((x) => setText(e.exerciseId, x.kg ?? 0, x.reps ?? 0)).join('  ·  ') || tx('Sadece ısınma')}</Body>
              </View>
            );
          })}
        </Card>
      </Reveal>

      {muscles.length > 0 && (
        <Reveal index={2}>
          <Card>
            <Label>Çalışan kaslar</Label>
            <Row gap={spacing.md}>
              <BodyMap heat={meta.heat} height={150} labels={false} />
              <View style={{ flex: 1, gap: 6 }}>
                {muscles.map(([m, v]) => (
                  <Row key={m} style={{ justifyContent: 'space-between' }}>
                    <Body style={{ fontSize: 13 }}>{MUSCLES[m].name}</Body>
                    <Body raw muted style={{ fontSize: 13 }}>{tx('{0} set', [num(v, 1)])}</Body>
                  </Row>
                ))}
              </View>
            </Row>
          </Card>
        </Reveal>
      )}

      {points && (
        <Reveal index={2}>
          <PressScale onPress={() => router.push('/league')} accessibilityLabel="Ligi gör">
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Label>Lig puanı</Label>
                <Body muted style={{ fontSize: 13 }}>
                  {points.points > 0
                    ? points.prs > 0
                      ? tx('{0} rekor dahil. Ligde yerini gör.', [points.prs])
                      : 'Ligde yerini gör.'
                    : points.qualified !== true
                      ? 'Puan için en az 15 dakika ve 6 set gerekir; günde 2 antrenman, arada 4 saat.'
                      : 'Bugünkü puan sınırına ulaştın.'}
                </Body>
              </View>
              <Text style={{ fontFamily: fonts.display, fontSize: 32, color: points.points > 0 ? colors.accent : colors.textMuted }}>
                +{points.points}
              </Text>
            </Row>
          </Card>
          </PressScale>
        </Reveal>
      )}

      <Reveal index={3}>
        <Card>
          <Label>Toplulukla paylaş</Label>
          {canPost ? (
            <>
              <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
                {rooms.map((r) => (
                  <Chip key={r.id} label={r.label} active={room === r.id} onPress={() => setRoom(r.id)} />
                ))}
              </Row>
              <Button
                title={shared ? 'Paylaşıldı' : 'Kart olarak paylaş'}
                icon={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                disabled={shared}
                loading={sharing}
                onPress={share}
              />
              {error && <Text style={{ fontFamily: fonts.bodyBold, color: colors.danger }}>{error}</Text>}
            </>
          ) : (
            <>
              <Body muted style={{ fontSize: 13.5 }}>
                {join?.hint}
              </Body>
              <Button title={join?.title ?? ''} variant="outline" onPress={() => join && router.push(join.href)} />
            </>
          )}
        </Card>
      </Reveal>

      <Button
        title="Hikâyede paylaş"
        variant="outline"
        icon={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
        onPress={() => router.push({ pathname: '/share', params: { kind: 'workout', id: s.id } })}
      />
      {past ? (
        <>
          <Button
            title={active ? 'Süren antrenmana dön' : 'Bu antrenmanı tekrarla'}
            icon={{ ios: 'arrow.clockwise', android: 'replay', web: 'replay' }}
            onPress={() => {
              if (!active) repeatSession(s);
              router.replace('/workout');
            }}
          />
          <Row style={{ justifyContent: 'center' }} gap={spacing.xl}>
            <Action icon={{ ios: 'pencil', android: 'edit', web: 'edit' }} label="Düzenle" onPress={() => router.push({ pathname: '/workout/edit', params: { id: s.id } })} />
            <Action icon={{ ios: 'trash', android: 'delete', web: 'delete' }} label="Sil" color={colors.danger} onPress={() => setConfirmDelete(true)} />
          </Row>
          <Sheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} title="Antrenmanı sil">
            <Body muted>Bu antrenman geçmişinden ve rekorlarından çıkar. Daha önce kazandığın lig puanı değişmez.</Body>
            <Button
              title="Evet, sil"
              onPress={() => {
                setConfirmDelete(false);
                router.back();
                deleteSession(s.id);
              }}
            />
            <Button title="Vazgeç" variant="ghost" onPress={() => setConfirmDelete(false)} />
          </Sheet>
        </>
      ) : (
        <Button title="Bitti" arrow onPress={() => router.back()} />
      )}
    </Screen>
  );
}

function Action({ icon, label, color, onPress }: { icon: IconName; label: string; color?: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <PressScale onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Row gap={6}>
        <Icon name={icon} size={16} color={color ?? colors.text} />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: color ?? colors.text }}>{label}</Text>
      </Row>
    </PressScale>
  );
}
