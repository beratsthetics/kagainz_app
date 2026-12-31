import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { createVideoPlayer, type VideoThumbnail } from 'expo-video';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Button, EmptyState, ErrorState, Icon, PressScale, Row, Skeleton } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useSignedUrl } from '@/lib/media';
import { cleanExpiredStories, useProfilePosts, useStoryRings, type PostRow, type StoryRing } from '@/lib/posts';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

// Hikayesi olan kişinin fotoğrafının çevresindeki halka: görülmemişse mavi, görüldüyse gri.
// Paket halkasının (AvatarRing) dışında durur, ikisi karışmaz.
export function StoryHalo({ state, size, children }: { state: 'none' | 'seen' | 'unseen'; size: number; children: ReactNode }) {
  const colors = useColors();
  if (state === 'none') return <>{children}</>;
  const edge = Math.max(2, Math.round(size * 0.035));
  const gap = Math.max(2, Math.round(size * 0.03));
  return (
    <View
      style={{
        padding: gap,
        borderRadius: 999,
        borderWidth: edge,
        borderColor: state === 'unseen' ? colors.accent : colors.borderStrong,
        alignSelf: 'flex-start',
      }}>
      {children}
    </View>
  );
}

// Hikaye şeridi: önce sen, sonra eklediğin kişiler (görülmemişler önde).
export function StoriesStrip({ me, myName, myAvatar }: { me: string; myName: string | null; myAvatar: string | null }) {
  const colors = useColors();
  const { data: rings, reload } = useStoryRings(true);
  useEffect(() => {
    cleanExpiredStories(me);
  }, [me]);
  // Hikayeden dönünce halkalar güncellensin.
  useEffect(() => {
    const id = setInterval(reload, 60_000);
    return () => clearInterval(id);
  }, [reload]);
  const mine = rings?.find((r) => r.is_me);
  const others = (rings ?? []).filter((r) => !r.is_me);
  const size = 62;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingVertical: 2 }}>
      <View style={{ alignItems: 'center', gap: 6, width: size + 14 }}>
        <PressScale
          accessibilityLabel={mine ? 'Hikayeni aç' : 'Hikaye ekle'}
          onPress={() => (mine ? router.push({ pathname: '/story/[user]', params: { user: me } }) : router.push({ pathname: '/post/new', params: { kind: 'story' } }))}>
          <StoryHalo state={mine ? 'seen' : 'none'} size={size}>
            <Avatar name={myName} path={myAvatar} size={mine ? size - 10 : size} />
          </StoryHalo>
        </PressScale>
        <View style={{ position: 'absolute', right: 4, top: size - 22 }}>
          <PressScale accessibilityLabel="Hikaye ekle" onPress={() => router.push({ pathname: '/post/new', params: { kind: 'story' } })}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={12} color={colors.onAccent} />
            </View>
          </PressScale>
        </View>
        <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted }}>
          Hikayen
        </Text>
      </View>
      {rings === undefined
        ? [0, 1, 2, 3].map((i) => (
            <View key={i} style={{ alignItems: 'center', gap: 6, width: size + 14 }}>
              <Skeleton width={size} height={size} radius={size / 2} />
              <Skeleton width={48} height={10} />
            </View>
          ))
        : others.map((r) => <RingItem key={r.user_id} ring={r} size={size} />)}
    </ScrollView>
  );
}

function RingItem({ ring, size }: { ring: StoryRing; size: number }) {
  const colors = useColors();
  return (
    <PressScale accessibilityLabel={tx('@{0} hikayesi', [ring.username])} onPress={() => router.push({ pathname: '/story/[user]', params: { user: ring.user_id } })}>
      <View style={{ alignItems: 'center', gap: 6, width: size + 14 }}>
        <StoryHalo state={ring.unseen > 0 ? 'unseen' : 'seen'} size={size}>
          <Avatar name={ring.username} path={ring.avatar_url} size={size - 10} />
        </StoryHalo>
        <Text raw numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: ring.unseen > 0 ? colors.text : colors.textMuted }}>
          {ring.username}
        </Text>
      </View>
    </PressScale>
  );
}

// Profildeki gönderi ızgarası: fotoğraf ve videolar, yeniden eskiye.
export function PostGrid({ userId, self }: { userId: string; self: boolean }) {
  const { data: posts, error, reload } = useProfilePosts(userId);
  const [width, setWidth] = useState(0);
  const gap = 3;
  const cell = width ? (width - gap * 2) / 3 : 0;

  return (
    <View style={{ gap: spacing.sm }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {self && <Button title="Paylaş" variant="outline" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={() => router.push('/post/new')} />}
      {error && !posts?.length ? (
        <ErrorState title="Gönderiler yüklenemedi" body={error} onRetry={reload} />
      ) : posts === undefined || !cell ? (
        <View style={{ flexDirection: 'row', gap }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width={cell || 100} height={(cell || 100) * 1.25} radius={4} />
          ))}
        </View>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={{ ios: 'square.grid.3x3.fill', android: 'grid_on', web: 'grid_on' }}
          title={self ? 'İlk gönderini paylaş' : 'Henüz gönderi yok'}
          body={self ? 'Antrenmandan bir fotoğraf ya da kısa video çek; profilinde görünür.' : undefined}
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {posts.map((p) => (
            <MediaTile key={p.id} post={p} width={cell} />
          ))}
        </View>
      )}
    </View>
  );
}

// Videonun ilk saniyesinden kapak resmi: bir kez üretilir, dosya adına göre saklanır.
const covers = new Map<string, VideoThumbnail>();
function useVideoCover(path: string | null) {
  const url = useSignedUrl('social', path);
  const [cover, setCover] = useState<VideoThumbnail | null>(() => (path ? (covers.get(path) ?? null) : null));
  useEffect(() => {
    // Web'de expo-video kapak üretemiyor; orada oynatma simgeli kutu kalır.
    if (!path || !url || covers.has(path) || Platform.OS === 'web') return;
    let alive = true;
    const player = createVideoPlayer(url);
    player.muted = true;
    Promise.resolve()
      .then(() => player.generateThumbnailsAsync(0.5, { maxWidth: 480 }))
      .then(([t]) => {
        if (!t) return;
        covers.set(path, t);
        if (alive) setCover(t);
      })
      .catch(() => {})
      .finally(() => player.release());
    return () => {
      alive = false;
    };
  }, [path, url]);
  return cover;
}

function MediaTile({ post, width }: { post: PostRow; width: number }) {
  const colors = useColors();
  const height = width * 1.25;
  const url = useSignedUrl('social', post.media_type === 'image' ? post.media_path : null);
  const cover = useVideoCover(post.media_type === 'video' ? post.media_path : null);
  return (
    <PressScale accessibilityLabel={post.media_type === 'video' ? 'Video' : 'Gönderi'} onPress={() => router.push({ pathname: '/post/[id]', params: { id: String(post.id) } })}>
      <View style={{ width, height, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}>
        {post.media_type === 'image' ? (
          url && <Image source={{ uri: url }} style={{ width, height }} contentFit="cover" transition={150} />
        ) : cover ? (
          <Image source={cover} style={{ width, height }} contentFit="cover" transition={150} />
        ) : (
          <LinearGradient colors={['#1F2937', '#0B0F14']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={18} color="#FFFFFF" />
            </View>
          </LinearGradient>
        )}
        {post.media_type === 'video' && (
          <View style={{ position: 'absolute', top: 6, right: 6 }}>
            <Icon name={{ ios: 'video.fill', android: 'videocam', web: 'videocam' }} size={14} color="#FFFFFF" />
          </View>
        )}
        {post.likes > 0 && (
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 6, paddingTop: 16, paddingBottom: 6 }}>
            <Row gap={3}>
              <Icon name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={10} color="#FFFFFF" />
              <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
                {post.likes}
              </Text>
            </Row>
          </LinearGradient>
        )}
        {post.pending && (
          <View style={{ position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm, backgroundColor: 'rgba(0,0,0,0.6)' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 10, color: '#FFFFFF' }}>Kontrol ediliyor</Text>
          </View>
        )}
      </View>
    </PressScale>
  );
}

// Beğen düğmesi: kalp ve sayı.
export function LikeButton({ liked, count, onPress, light }: { liked: boolean; count?: number; onPress: () => void; light?: boolean }) {
  const colors = useColors();
  const fg = light ? '#FFFFFF' : colors.text;
  return (
    <PressScale accessibilityLabel={liked ? 'Beğeniyi geri al' : 'Beğen'} onPress={onPress}>
      <Row gap={6} style={{ paddingVertical: 6, paddingHorizontal: 4 }}>
        <Icon name={liked ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' } : { ios: 'heart', android: 'favorite_border', web: 'favorite_border' }} size={24} color={liked ? colors.danger : fg} />
        {count != null && (
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: fg }}>
            {count}
          </Text>
        )}
      </Row>
    </PressScale>
  );
}
