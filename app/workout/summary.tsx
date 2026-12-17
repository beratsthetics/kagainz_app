import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Body, Button, Card, Chip, EmptyState, GradientCard, Hero, Label, Mono, PressScale, Reveal, Row, Screen, Stat } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth, useJoinStep } from '@/lib/auth';
import { canWriteChannel, channelById } from '@/lib/channels';
import { submitWorkout, type WorkoutPoints } from '@/lib/competition';
import { useProgress } from '@/lib/progress';
import { askReview } from '@/lib/review';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { useWorkouts, workoutMeta } from '@/lib/workouts';
import { locale, tx } from '@/lib/i18n';
import { useTrack } from '@/lib/analytics';

export default function SummaryScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history } = useWorkouts();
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
    if (err) return setError(err.message);
    bump('posts');
    setShared(true);
  }

  return (
    <Screen full edges={['top', 'bottom']}>
      <Reveal index={0}>
        <Text style={{ fontSize: 56 }}>{meta.prs.length ? '🏆' : '💪'}</Text>
        <Hero lines={['Antrenman', 'tamam']} size={48} />
      </Reveal>
      <Reveal index={1}>
        <GradientCard colors={tierColors.pro}>
          <Label>{meta.title}</Label>
          <Row gap={spacing.sm}>
            <Stat label="Süre" value={meta.minutes ? tx('{0} dk', [meta.minutes]) : '–'} />
            <Stat label="Set" value={`${meta.sets}`} />
            <Stat label="Hacim" value={tx('{0} kg', [meta.volume.toLocaleString(locale())])} />
          </Row>
          {meta.exercises.map((e) => (
            <Row key={e.name} style={{ justifyContent: 'space-between' }}>
              <Body style={{ fontSize: 14 }}>{e.name}</Body>
              <Mono style={{ color: colors.textMuted }}>{e.best}</Mono>
            </Row>
          ))}
        </GradientCard>
      </Reveal>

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

      {meta.prs.length > 0 && (
        <Reveal index={2}>
          <Card>
            <Label>Yeni rekorlar</Label>
            {meta.prs.map((p) => (
              <Row key={p} gap={spacing.sm}>
                <Text>🏆</Text>
                <Body style={{ fontSize: 14 }}>{p}</Body>
              </Row>
            ))}
          </Card>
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

      <View style={{ height: spacing.sm }} />
      <Button
        title="Hikâyede paylaş"
        variant="outline"
        icon={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
        onPress={() => router.push({ pathname: '/share', params: { kind: 'workout', id: s.id } })}
      />
      <Button title="Bitti" arrow onPress={() => router.back()} />
    </Screen>
  );
}
