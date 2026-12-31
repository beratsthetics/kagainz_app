import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LikeButton } from '@/components/Social';
import { Text } from '@/components/T';
import { Avatar, Body, Button, EmptyState, Icon, PressScale, Row, Sheet, SkeletonList, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { segmentFill, shortAgo, STORY_IMAGE_MS } from '@/lib/friendship';
import { useSignedUrl } from '@/lib/media';
import { deletePost, markStorySeen, reportPost, setLiked, useStoryViewers, useUserStories, type StoryRow } from '@/lib/posts';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

const TICK = 50;

export default function StoryViewer() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useLocalSearchParams<{ user: string }>();
  const { session } = useAuth();
  const me = session?.user.id;
  const { data: stories, setData } = useUserStories(user);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(STORY_IMAGE_MS);
  const [paused, setPaused] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const seen = useRef(new Set<number>());

  // İlk açılışta görülmemiş ilk hikayeden başla.
  useEffect(() => {
    if (!stories?.length) return;
    const first = stories.findIndex((s) => !s.seen);
    setIndex(first > 0 ? first : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories?.length]);

  const story = stories?.[index];
  const own = !!story && story.user_id === me;

  useEffect(() => {
    setElapsed(0);
    setDuration(STORY_IMAGE_MS);
    if (!story || !me || own || seen.current.has(story.id)) return;
    seen.current.add(story.id);
    markStorySeen(me, story.id);
  }, [story?.id, me, own]); // eslint-disable-line react-hooks/exhaustive-deps

  const hold = paused || viewersOpen || menuOpen;
  useEffect(() => {
    if (!story || hold) return;
    const id = setInterval(() => setElapsed((e) => e + TICK), TICK);
    return () => clearInterval(id);
  }, [story, hold]);

  useEffect(() => {
    if (story && elapsed >= duration) next();
  }, [elapsed, duration]); // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    if (!stories) return;
    if (index < stories.length - 1) setIndex(index + 1);
    else close();
  }
  function prev() {
    if (index > 0) setIndex(index - 1);
    else setElapsed(0);
  }
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/friends');
  }

  async function like() {
    if (!me || !story || !stories) return;
    const nextLiked = !story.liked;
    setData(stories.map((s) => (s.id === story.id ? { ...s, liked: nextLiked, likes: s.likes + (nextLiked ? 1 : -1) } : s)));
    const err = await setLiked(me, story.id, nextLiked);
    if (err) setNotice(err);
  }

  async function remove() {
    if (!story || !stories) return;
    setMenuOpen(false);
    const err = await deletePost(story);
    if (err) return setNotice(err);
    const rest = stories.filter((s) => s.id !== story.id);
    if (!rest.length) return close();
    setData(rest);
    setIndex(Math.min(index, rest.length - 1));
  }

  async function report() {
    if (!me || !story) return;
    setMenuOpen(false);
    const err = await reportPost(me, story, 'uygunsuz');
    setNotice(err ?? 'Şikayetin moderatörlere iletildi. Teşekkürler.');
  }

  if (stories === undefined) {
    return (
      <View style={[styles.root, { backgroundColor: '#000', paddingTop: insets.top + spacing.lg }]}>
        <SkeletonList variant="detail" />
      </View>
    );
  }
  if (!story) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + spacing.xl, padding: spacing.lg, gap: spacing.md }]}>
        <EmptyState icon={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }} title="Hikaye kalmadı" body="Hikayeler 24 saat sonra kaybolur." />
        <Button title="Kapat" variant="outline" onPress={close} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: '#000' }]}>
      <StoryMedia key={story.id} story={story} paused={hold} onDuration={setDuration} />

      {/* Ekranın solu geri, sağı ileri; basılı tutunca durur. */}
      <View style={StyleSheet.absoluteFill}>
        <Row style={{ flex: 1 }}>
          <Pressable style={{ flex: 1 }} onPress={prev} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel={tx('Önceki hikaye')} />
          <Pressable style={{ flex: 2 }} onPress={next} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel={tx('Sonraki hikaye')} />
        </Row>
      </View>

      <LinearGradient colors={['rgba(0,0,0,0.55)', 'transparent']} style={[styles.top, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Row gap={4}>
          {stories.map((s, i) => (
            <View key={s.id} style={styles.track}>
              <View style={[styles.fill, { width: `${segmentFill(i, index, elapsed / duration) * 100}%` }]} />
            </View>
          ))}
        </Row>
        <Row gap={spacing.sm} style={{ marginTop: spacing.sm }}>
          <PressScale accessibilityLabel={tx('@{0} profili', [story.username])} onPress={() => router.push({ pathname: '/u/[username]', params: { username: story.username } })} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Avatar name={story.username} path={story.avatar_url} size={34} />
            <Text raw style={styles.name}>
              {story.username}
            </Text>
          </PressScale>
          <Text style={styles.ago}>{shortAgo(story.created_at)}</Text>
          {story.pending && (
            <View style={styles.pill}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>Kontrol ediliyor</Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          {me && (
            <PressScale accessibilityLabel="Diğer" onPress={() => setMenuOpen(true)} style={{ padding: 6 }}>
              <Icon name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={20} color="#FFFFFF" />
            </PressScale>
          )}
          <PressScale accessibilityLabel="Kapat" onPress={close} style={{ padding: 6 }}>
            <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={20} color="#FFFFFF" />
          </PressScale>
        </Row>
      </LinearGradient>

      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
        {!!story.caption && (
          <Text raw style={styles.caption}>
            {story.caption}
          </Text>
        )}
        {notice && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: '#FFFFFF', opacity: 0.85 }}>{notice}</Text>}
        <Row style={{ justifyContent: 'space-between' }}>
          {own ? (
            <PressScale accessibilityLabel="Görüntüleyenler" onPress={() => setViewersOpen(true)}>
              <Row gap={6} style={{ paddingVertical: 6 }}>
                <Icon name={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }} size={20} color="#FFFFFF" />
                <Text style={styles.meta}>{tx('{0} görüntüleme', [story.views ?? 0])}</Text>
                {story.likes > 0 && <Text style={styles.meta}>{tx('· {0} beğeni', [story.likes])}</Text>}
              </Row>
            </PressScale>
          ) : (
            <View />
          )}
          {!own && me && <LikeButton light liked={story.liked} onPress={like} />}
        </Row>
      </LinearGradient>

      {own && <Viewers postId={viewersOpen ? story.id : null} onClose={() => setViewersOpen(false)} />}

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={`@${story.username}`}>
        <View style={{ gap: spacing.sm }}>
          {own ? (
            <Button title="Hikayeyi sil" variant="outline" onPress={remove} />
          ) : (
            <Button title="Şikayet et" variant="outline" onPress={report} />
          )}
          <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
            {own ? 'Hikayeler 24 saat sonra kendiliğinden kaybolur.' : 'Şikayetler yönetime iletilir; kime şikayet ettiğin karşı tarafa gösterilmez.'}
          </Body>
        </View>
      </Sheet>
    </View>
  );
}

function StoryMedia({ story, paused, onDuration }: { story: StoryRow; paused: boolean; onDuration: (ms: number) => void }) {
  const url = useSignedUrl('social', story.media_path);
  if (!url) return <View style={StyleSheet.absoluteFill} />;
  if (story.media_type === 'image') return <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />;
  return <StoryVideo url={url} paused={paused} onDuration={onDuration} />;
}

function StoryVideo({ url, paused, onDuration }: { url: string; paused: boolean; onDuration: (ms: number) => void }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.play();
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && player.duration > 0) onDuration(Math.min(60_000, player.duration * 1000));
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" />;
}

function Viewers({ postId, onClose }: { postId: number | null; onClose: () => void }) {
  const colors = useColors();
  const { data } = useStoryViewers(postId);
  return (
    <Sheet visible={postId != null} onClose={onClose} title={tx('Görüntüleyenler')}>
      {data === undefined ? (
        <SkeletonList count={3} />
      ) : data.length === 0 ? (
        <Body muted style={{ textAlign: 'center', paddingVertical: spacing.md }}>
          Henüz kimse görmedi.
        </Body>
      ) : (
        <View style={{ gap: spacing.xs }}>
          {data.map((v) => (
            <PressScale key={v.user_id} onPress={() => (onClose(), router.push({ pathname: '/u/[username]', params: { username: v.username } }))}>
              <Row gap={spacing.sm} style={{ paddingVertical: spacing.xs }}>
                <Avatar name={v.username} path={v.avatar_url} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                    @{v.username}
                  </Text>
                  {v.tier !== 'free' && <TierBadge tier={v.tier} />}
                </View>
                {v.liked && <Icon name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={18} color={colors.danger} />}
              </Row>
            </PressScale>
          ))}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md, paddingTop: spacing.xl, gap: spacing.sm },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  fill: { height: 3, backgroundColor: '#FFFFFF' },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: '#FFFFFF' },
  ago: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  meta: { fontFamily: fonts.bodyBold, fontSize: 14, color: '#FFFFFF' },
  caption: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: '#FFFFFF' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: 'rgba(0,0,0,0.5)' },
});
