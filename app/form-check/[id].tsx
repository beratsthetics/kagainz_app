import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { BodyMap } from '@/components/BodyMap';
import { CheckinPhoto } from '@/components/CheckinPhoto';
import { Avatar, Body, Button, Card, EmptyState, Input, Label, Mono, PressScale, Reveal, Row, Screen, SkeletonList, Tag } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { exerciseById } from '@/lib/exercises';
import { FORM_CHECK_SELECT, formatClock, formCheckTitle, POSES, type FormCheck, type FormComment } from '@/lib/formcheck';
import { useSignedUrl } from '@/lib/media';
import { isSupabaseConfigured, PUBLIC_PROFILE, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';
import { userError } from '@/lib/userError';

export default function FormCheckDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // undefined: yükleniyor, null: bulunamadı / erişim yok.
  const [check, setCheck] = useState<FormCheck | null | undefined>(undefined);
  const [comments, setComments] = useState<FormComment[]>([]);
  const url = useSignedUrl('form-checks', check?.video_path);

  const loadComments = useCallback(() => {
    supabase
      .from('form_check_comments')
      .select(`id, form_check_id, author_id, body, at_seconds, created_at, profiles:profiles!form_check_comments_author_id_fkey(${PUBLIC_PROFILE})`)
      .eq('form_check_id', id)
      .order('at_seconds', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: true })
      .then(({ data }) => setComments((data ?? []) as unknown as FormComment[]));
  }, [id]);

  useEffect(() => {
    if (!isSupabaseConfigured || !id) return setCheck(null);
    supabase
      .from('form_checks')
      .select(FORM_CHECK_SELECT)
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => setCheck((data as unknown as FormCheck | null) ?? null));
    loadComments();
    const channel = supabase
      .channel(`form:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'form_check_comments', filter: `form_check_id=eq.${id}` }, loadComments)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, loadComments]);

  if (check === undefined) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }
  if (!check) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'questionmark.circle', android: 'help', web: 'help' }} title="Form check bulunamadı" />
      </Screen>
    );
  }

  // Fotoğraflar ve yorumlar hemen açılır; video imzalı bağlantısı gelince görünür
  // (bağlantı alınamazsa ekran iskelette takılı kalmaz).
  return <Detail check={check} url={url} comments={comments} onComment={loadComments} onReviewed={() => setCheck({ ...check, status: 'reviewed' })} />;
}

function Detail({
  check,
  url,
  comments,
  onComment,
  onReviewed,
}: {
  check: FormCheck;
  url: string | null;
  comments: FormComment[];
  onComment: () => void;
  onReviewed: () => void;
}) {
  const colors = useColors();
  const { session, isCoach } = useAuth();
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
  });
  const [now, setNow] = useState(0);
  const [text, setText] = useState('');
  const [stamp, setStamp] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pose, setPose] = useState(0);
  const [sending, setSending] = useState(false);
  const exercise = exerciseById(check.exercise_id);
  const hasVideo = url != null;

  useEffect(() => {
    const sub = player.addListener('timeUpdate', (e) => setNow(e.currentTime));
    return () => sub.remove();
  }, [player]);

  function seek(t: number) {
    player.currentTime = t;
    player.pause();
  }

  async function send() {
    const body = text.trim();
    if (!body || !session || sending) return;
    setError(null);
    setSending(true);
    const at = isCoach && stamp && hasVideo ? Math.round(player.currentTime * 10) / 10 : null;
    const { error: err } = await supabase
      .from('form_check_comments')
      .insert({ form_check_id: check.id, author_id: session.user.id, body, at_seconds: at });
    setSending(false);
    if (err) return setError(userError(err.message));
    if (isCoach && check.status !== 'reviewed') {
      await supabase.from('form_checks').update({ status: 'reviewed', reviewed_at: new Date().toISOString() }).eq('id', check.id);
      onReviewed();
    }
    setText('');
    onComment();
  }

  return (
    <Screen edges={[]}>
      {check.photos.length > 0 && (
        <Reveal index={0}>
          <View style={{ gap: spacing.sm }}>
            <CheckinPhoto key={check.photos[pose]} bucket="form-checks" path={check.photos[pose]} width="100%" />
            <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
              {check.photos.map((p, i) => (
                <PressScale key={p} flex onPress={() => setPose(i)} style={{ gap: 4, opacity: i === pose ? 1 : 0.55 }}>
                  <CheckinPhoto bucket="form-checks" path={p} width="100%" />
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, textAlign: 'center', color: i === pose ? colors.accentBright : colors.textMuted }}>
                    {POSES[i]?.label ?? ''}
                  </Text>
                </PressScale>
              ))}
            </Row>
          </View>
        </Reveal>
      )}

      {hasVideo && (
        <Reveal index={0}>
          <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000', aspectRatio: 9 / 12, maxHeight: 520 }}>
            <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls fullscreenOptions={{ enable: true }} />
          </View>
        </Reveal>
      )}

      <Reveal index={1}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 20, color: colors.text }}>{formCheckTitle(check)}</Text>
              <Mono style={{ color: colors.textMuted }}>
                @{check.profiles?.username ?? 'üye'} · {new Date(check.created_at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}
              </Mono>
            </View>
            {exercise && <BodyMap primary={exercise.primary} secondary={exercise.secondary} height={90} labels={false} />}
          </Row>
          {check.note && <Body style={{ fontSize: 14 }}>“{check.note}”</Body>}
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Yorumlar</Label>
            {check.status === 'reviewed' ? (
              <Tag color={colors.success} bg={colors.successSoft}>
                Yorumlandı
              </Tag>
            ) : (
              <Tag color={colors.gold} bg={colors.surfaceHigh}>
                Koç bekleniyor
              </Tag>
            )}
          </Row>
          {comments.length === 0 && (
            <Body muted style={{ fontSize: 14 }}>
              {isCoach
                ? hasVideo
                  ? 'Fotoğraflara ve videoya bak; formu, yağ ve kas durumu hakkında yorum yaz.'
                  : 'Fotoğraflara bak; formu, yağ ve kas durumu hakkında yorum yaz.'
                : 'Koçun yorumları burada görünecek.'}
            </Body>
          )}
          {comments.map((c) => {
            const active = c.at_seconds != null && Math.abs(now - c.at_seconds) < 1;
            return (
              <PressScale key={c.id} onPress={() => c.at_seconds != null && seek(c.at_seconds)} disabled={c.at_seconds == null}>
                <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
                  {c.at_seconds != null ? (
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: active ? colors.accent : colors.accentSoft,
                      }}>
                      <Mono style={{ fontSize: 12, color: active ? colors.primaryText : colors.accentBright }}>{formatClock(c.at_seconds)}</Mono>
                    </View>
                  ) : (
                    <Avatar name={c.profiles?.username} path={c.profiles?.avatar_url} size={26} />
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Row gap={8}>
                      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>@{c.profiles?.username ?? ''}</Text>
                      {c.profiles?.role === 'coach' && (
                        <Tag color={colors.primaryText} bg={colors.gold}>
                          Koç
                        </Tag>
                      )}
                    </Row>
                    <Body raw style={{ fontSize: 15 }}>{c.body}</Body>
                  </View>
                </Row>
              </PressScale>
            );
          })}
        </Card>
      </Reveal>

      <Reveal index={3}>
        <Card>
          {isCoach && hasVideo && (
            <PressScale onPress={() => setStamp((s) => !s)}>
              <Row gap={spacing.sm}>
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: colors.accent,
                    backgroundColor: stamp ? colors.accent : 'transparent',
                  }}
                />
                <Body style={{ fontSize: 14 }}>{tx('Videonun şu anki saniyesine ekle ({0})', [formatClock(now)])}</Body>
              </Row>
            </PressScale>
          )}
          <Input value={text} onChangeText={setText} placeholder={isCoach ? 'ör. Bel incelmiş, omuzlar dolmuş. Yağ biraz daha düşmeli.' : 'Koça soru sor...'} multiline maxLength={1000} />
          {error && <Text style={{ fontFamily: fonts.bodyBold, color: colors.danger }}>{error}</Text>}
          <Button title="Yorum gönder" arrow loading={sending} disabled={!text.trim() || sending} onPress={send} />
        </Card>
      </Reveal>
    </Screen>
  );
}
