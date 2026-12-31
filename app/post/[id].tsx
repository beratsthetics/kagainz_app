import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { LikeButton } from '@/components/Social';
import { Text } from '@/components/T';
import { Avatar, Body, Button, EmptyState, ErrorState, Icon, PressScale, Reveal, Row, Screen, Sheet, SkeletonList, Tag, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { exerciseById } from '@/lib/exercises';
import { shortAgo } from '@/lib/friendship';
import { useSignedUrl } from '@/lib/media';
import { REPORT_REASONS } from '@/lib/moderation';
import { deletePost, reportPost, setLiked, usePost } from '@/lib/posts';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

export default function PostScreen() {
  const colors = useColors();
  const { id, held } = useLocalSearchParams<{ id: string; held?: string }>();
  const { session } = useAuth();
  const me = session?.user.id;
  const { data: post, setData, error, reload } = usePost(Number(id) || null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(held ? 'Fotoğraf kontrol ediliyor. Onaylanınca herkes görebilir.' : null);

  if (post === undefined) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }
  if (!post) {
    return (
      <Screen edges={[]}>
        {error ? (
          <ErrorState title="Gönderi açılamadı" body={error} onRetry={reload} />
        ) : (
          <EmptyState icon={{ ios: 'photo', android: 'image', web: 'image' }} title="Gönderi bulunamadı" body="Silinmiş ya da kaldırılmış olabilir." />
        )}
      </Screen>
    );
  }

  const own = post.user_id === me;
  const exercise = post.exercise_id ? exerciseById(post.exercise_id) : null;

  async function like() {
    if (!me || !post || own) return;
    const next = !post.liked;
    setData({ ...post, liked: next, likes: post.likes + (next ? 1 : -1) });
    const err = await setLiked(me, post.id, next);
    if (err) setNotice(err);
  }

  async function remove() {
    if (!post) return;
    setMenuOpen(false);
    const err = await deletePost(post);
    if (err) return setNotice(err);
    router.back();
  }

  async function report(reason: string) {
    if (!me || !post) return;
    setReportOpen(false);
    const err = await reportPost(me, post, reason);
    setNotice(err ?? 'Şikayetin moderatörlere iletildi. Teşekkürler.');
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen
        options={{
          title: tx(exercise ? 'HAREKET' : 'GÖNDERİ'),
          headerRight: me
            ? () => (
                <PressScale accessibilityLabel="Diğer" onPress={() => setMenuOpen(true)} style={{ padding: 4 }}>
                  <Icon name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={20} color={colors.text} />
                </PressScale>
              )
            : undefined,
        }}
      />
      <Reveal index={0}>
        <PressScale accessibilityLabel={tx('@{0} profili', [post.username])} onPress={() => router.push({ pathname: '/u/[username]', params: { username: post.username } })}>
          <Row gap={spacing.sm}>
            <Avatar name={post.username} path={post.avatar_url} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={6}>
                <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                  @{post.username}
                </Text>
                {post.tier !== 'free' && <TierBadge tier={post.tier} />}
              </Row>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{shortAgo(post.created_at)}</Text>
            </View>
          </Row>
        </PressScale>
      </Reveal>

      <Reveal index={1}>
        <PostMedia path={post.media_path} type={post.media_type} onDoubleTap={own || post.liked ? undefined : like} />
      </Reveal>

      <Reveal index={2} style={{ gap: spacing.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          {own ? (
            <Row gap={6}>
              <Icon name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={20} color={colors.danger} />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{tx('{0} beğeni', [post.likes])}</Text>
            </Row>
          ) : (
            <LikeButton liked={post.liked} count={post.likes} onPress={like} />
          )}
          {post.pending && (
            <Tag color={colors.textMuted} bg={colors.surfaceAlt}>
              Kontrol ediliyor
            </Tag>
          )}
        </Row>
        {exercise && (
          <PressScale onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })} accessibilityLabel={tx('{0} hareketini aç', [exercise.trName])}>
            <Row gap={spacing.sm} style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
              <Icon name={{ ios: 'figure.strengthtraining.traditional', android: 'fitness_center', web: 'fitness_center' }} size={18} color={colors.accentBright} />
              <Text raw style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                {exercise.trName}
              </Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright }}>Hareketi aç</Text>
            </Row>
          </PressScale>
        )}
        {!!post.caption && (
          <Body raw style={{ fontSize: 15, lineHeight: 22 }}>
            {post.caption}
          </Body>
        )}
        {notice && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>{notice}</Text>}
      </Reveal>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={tx(own ? 'Gönderin' : 'Gönderi')}>
        <View style={{ gap: spacing.sm }}>
          {own ? <Button title="Gönderiyi sil" variant="outline" onPress={remove} /> : <Button title="Şikayet et" variant="outline" onPress={() => (setMenuOpen(false), setReportOpen(true))} />}
        </View>
      </Sheet>

      <Sheet visible={reportOpen} onClose={() => setReportOpen(false)} title="Neden şikayet ediyorsun?">
        <View style={{ gap: spacing.sm }}>
          {REPORT_REASONS.map(([key, label]) => (
            <Button key={key} title={label} variant="outline" onPress={() => report(key)} />
          ))}
          <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
            Şikayetler koça gider; kime şikayet ettiğin karşı tarafa gösterilmez.
          </Body>
        </View>
      </Sheet>
    </Screen>
  );
}

function PostMedia({ path, type, onDoubleTap }: { path: string; type: 'image' | 'video'; onDoubleTap?: () => void }) {
  const colors = useColors();
  const url = useSignedUrl('social', path);
  const [last, setLast] = useState(0);
  const box = { width: '100%', aspectRatio: 4 / 5, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceHigh } as const;
  const tapped = () => {
    const now = Date.now();
    if (now - last < 300) onDoubleTap?.();
    setLast(now);
  };
  if (!url) return <View style={box} />;
  if (type === 'video') return <PostVideo url={url} style={box} />;
  return (
    <Pressable onPress={tapped} accessibilityLabel={tx('Gönderi fotoğrafı')}>
      <Image source={{ uri: url }} style={box} contentFit="cover" transition={150} />
    </Pressable>
  );
}

function PostVideo({ url, style }: { url: string; style: object }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={style} contentFit="contain" nativeControls surfaceType="textureView" />;
}
