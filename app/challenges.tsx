import { useEffect, useState } from 'react';
import { Emoji } from '@/components/Emoji';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Avatar, Body, Button, Card, GradientCard, Heading, Label, Mono, ProgressBar, Reveal, Row, Screen, Skeleton, Tag } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { challengeProgress, CHALLENGES, currentChallenge, weekDays } from '@/lib/challenges';
import { useProgress } from '@/lib/progress';
import { isSupabaseConfigured, PUBLIC_PROFILE, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

const DAY_SHORT = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
type Finisher = { user_id: string; created_at: string; profiles: { username: string | null; avatar_url?: string | null } | null };

export default function ChallengesScreen() {
  const colors = useColors();
  const { session } = useAuth();
  const { activity } = useProgress();
  const ch = challengeProgress(activity);
  const days = weekDays();
  const [finishers, setFinishers] = useState<Finisher[]>([]);
  // loading: yükleniyor, 'error': okunamadı, 'ok': liste hazır.
  const [listState, setListState] = useState<'loading' | 'error' | 'ok'>('loading');
  const [reload, setReload] = useState(0);
  const left = 7 - ((new Date().getDay() + 6) % 7) - 1;

  // Tamamlayınca topluluk listesine yazılır (aynı hafta için bir kez).
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setListState('ok');
      return;
    }
    let alive = true;
    setListState('loading');
    const load = () =>
      supabase
        .from('challenge_completions')
        .select(`user_id, created_at, profiles:profiles!challenge_completions_user_id_fkey(${PUBLIC_PROFILE})`)
        .eq('challenge_key', ch.key)
        .order('created_at', { ascending: true })
        .limit(100)
        .then(
          ({ data, error }) => {
            if (!alive) return;
            if (error) return setListState('error');
            setFinishers((data ?? []) as unknown as Finisher[]);
            setListState('ok');
          },
          () => alive && setListState('error'),
        );
    if (ch.done && session) {
      supabase
        .from('challenge_completions')
        .upsert({ user_id: session.user.id, challenge_key: ch.key }, { onConflict: 'user_id,challenge_key', ignoreDuplicates: true })
        .then(load, load);
    } else load();
    return () => {
      alive = false;
    };
  }, [ch.key, ch.done, session, reload]);

  const next = [1, 2, 3].map((w) => {
    const d = new Date();
    d.setDate(d.getDate() + 7 * w);
    return currentChallenge(d).challenge;
  });

  return (
    <Screen edges={[]}>
      <Reveal index={0}>
        <GradientCard colors={ch.done ? [colors.success, colors.success] : tierColors.pro}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>{tx('{0} · Hafta {1}', ch.weekId.split('-W'))}</Label>
            {ch.done ? (
              <Tag color={colors.success} bg={colors.successSoft}>
                Tamamlandı
              </Tag>
            ) : (
              <Mono style={{ color: colors.textMuted }}>{left > 1 ? tx('{0} gün kaldı', [left]) : left === 1 ? tx('1 gün kaldı') : tx('Son gün')}</Mono>
            )}
          </Row>
          <Emoji char={ch.challenge.emoji} size={64} />
          <Heading style={{ fontSize: 30 }}>{ch.challenge.title}</Heading>
          <Body muted>{ch.challenge.description}</Body>
          <Row style={{ justifyContent: 'space-between' }}>
            <Mono>
              {ch.value}/{ch.challenge.target} {ch.challenge.unit}
            </Mono>
            <Mono style={{ color: colors.textMuted }}>{tx('%{0}', [Math.round((ch.value / ch.challenge.target) * 100)])}</Mono>
          </Row>
          <ProgressBar value={ch.value / ch.challenge.target} color={ch.done ? colors.success : colors.accent} />
          <Row style={{ justifyContent: 'space-between', marginTop: spacing.xs }}>
            {days.map((d, i) => {
              const a = activity[d] ?? {};
              // Gün, bu haftanın görevine sayıldıysa işaretlenir (ör. Protein haftasında yalnız hedefin dolduğu günler).
              const active = ch.challenge.measure([a]) > 0;
              const today = i === (new Date().getDay() + 6) % 7;
              return (
                <View key={d} style={{ alignItems: 'center', gap: 4 }}>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? colors.accent : colors.surfaceHigh,
                      borderWidth: today ? 2 : 0,
                      borderColor: colors.text,
                    }}>
                    <Text style={{ fontSize: 12 }}>{active ? ((a.w ?? 0) > 0 && ch.challenge.measure([{ w: a.w }]) > 0 ? '💪' : '✓') : ''}</Text>
                  </View>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: colors.textMuted }}>{DAY_SHORT[i]}</Text>
                </View>
              );
            })}
          </Row>
        </GradientCard>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Bu hafta tamamlayanlar</Label>
            {listState === 'ok' ? <Mono style={{ color: colors.textMuted }}>{finishers.length}</Mono> : null}
          </Row>
          {listState === 'loading' ? (
            <View style={{ gap: spacing.sm }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={28} />
              ))}
            </View>
          ) : listState === 'error' ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <Body muted style={{ fontSize: 14, flex: 1 }}>
                Liste yüklenemedi.
              </Body>
              <Button title="Tekrar dene" variant="ghost" onPress={() => setReload((r) => r + 1)} />
            </Row>
          ) : finishers.length ? (
            finishers.map((f, i) => (
              <Row key={f.user_id} gap={spacing.sm}>
                <Mono style={{ width: 22, color: i < 3 ? colors.accentBright : colors.textMuted }}>{i + 1}</Mono>
                <Avatar name={f.profiles?.username} path={f.profiles?.avatar_url} size={28} />
                <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: f.user_id === session?.user.id ? colors.accentBright : colors.text }}>
                  @{f.profiles?.username ?? 'anonim'}
                </Text>
                <Mono style={{ fontSize: 12, color: colors.textMuted }}>
                  {new Date(f.created_at).toLocaleDateString(locale(), { weekday: 'short' })}
                </Mono>
              </Row>
            ))
          ) : (
            <Body muted style={{ fontSize: 14 }}>
              Henüz kimse bitirmedi. İlk sen ol.
            </Body>
          )}
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Card>
          <Label>Sıradaki haftalar</Label>
          {next.map((c, i) => (
            <Row key={`${c.code}-${i}`} gap={spacing.md}>
              <Emoji char={c.emoji} size={28} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{c.title}</Text>
                <Body muted style={{ fontSize: 13 }}>
                  {c.description}
                </Body>
              </View>
            </Row>
          ))}
          <Body muted style={{ fontSize: 12 }}>{tx('{0} görev her hafta sırayla döner.', [CHALLENGES.length])}</Body>
        </Card>
      </Reveal>
    </Screen>
  );
}
