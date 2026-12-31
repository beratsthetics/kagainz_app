import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Body, Button, EmptyState, ErrorState, Icon, PressScale, Row, Segmented, Skeleton } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { exerciseById } from '@/lib/exercises';
import { useSignedUrl } from '@/lib/media';
import { cleanExpiredStories, useProfileCounts, useProfilePosts, useStoryRings, type PostRow, type StoryRing } from '@/lib/posts';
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

// Profildeki gönderi ızgarası: Gönderiler ya da yalnız Hareketler (hareket videoları).
export function PostGrid({ userId, self, counts: given }: { userId: string; self: boolean; counts?: { posts: number; moves: number } | null }) {
  // Sayılar verilmediyse (Profil sekmesi) kendisi okur; sekme başlıkları her yerde aynı görünsün.
  const { data: own } = useProfileCounts(given === undefined ? userId : undefined);
  const counts = given === undefined ? own : given;
  const [tab, setTab] = useState<'posts' | 'moves'>('posts');
  const { data: posts, error, reload } = useProfilePosts(userId, tab === 'moves');
  const [width, setWidth] = useState(0);
  const gap = 3;
  const cell = width ? (width - gap * 2) / 3 : 0;

  return (
    <View style={{ gap: spacing.sm }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Segmented
        options={[
          { value: 'posts', label: counts ? tx('Gönderiler {0}', [counts.posts]) : tx('Gönderiler') },
          { value: 'moves', label: counts ? tx('Hareketler {0}', [counts.moves]) : tx('Hareketler') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {self && (
        <Row gap={spacing.sm}>
          <View style={{ flex: 1 }}>
            <Button title="Gönderi paylaş" variant="outline" icon={{ ios: 'photo.on.rectangle', android: 'add_photo_alternate', web: 'add_photo_alternate' }} onPress={() => router.push({ pathname: '/post/new', params: { kind: 'post' } })} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Hareket paylaş" variant="outline" icon={{ ios: 'video.fill', android: 'videocam', web: 'videocam' }} onPress={() => router.push({ pathname: '/post/new', params: { kind: 'move' } })} />
          </View>
        </Row>
      )}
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
          icon={tab === 'moves' ? { ios: 'video.fill', android: 'videocam', web: 'videocam' } : { ios: 'square.grid.3x3.fill', android: 'grid_on', web: 'grid_on' }}
          title={tab === 'moves' ? (self ? 'İlk hareket videonu paylaş' : 'Henüz hareket videosu yok') : self ? 'İlk gönderini paylaş' : 'Henüz gönderi yok'}
          body={
            self
              ? tab === 'moves'
                ? 'Bir hareketi nasıl yaptığını çek; videon profilinde hareketin adıyla görünür.'
                : 'Antrenman fotoğrafın ya da kısa videon profilinde arkadaşlarına görünür.'
              : undefined
          }
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
          {posts.map((p) => (
            <MediaTile key={p.id} post={p} width={cell} />
          ))}
        </View>
      )}
      {posts && posts.length > 0 && (
        <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
          {tab === 'moves' ? 'Hareket videoları uygulamadaki herkese açık.' : 'Gönderiler uygulamadaki herkese açık.'}
        </Body>
      )}
    </View>
  );
}

function MediaTile({ post, width }: { post: PostRow; width: number }) {
  const colors = useColors();
  const height = width * 1.25;
  const url = useSignedUrl('social', post.media_type === 'image' ? post.media_path : null);
  const move = post.exercise_id ? exerciseById(post.exercise_id)?.trName : null;
  return (
    <PressScale accessibilityLabel={move ?? tx('Gönderi')} onPress={() => router.push({ pathname: '/post/[id]', params: { id: String(post.id) } })}>
      <View style={{ width, height, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}>
        {post.media_type === 'image' ? (
          url && <Image source={{ uri: url }} style={{ width, height }} contentFit="cover" transition={150} />
        ) : (
          <LinearGradient colors={[colors.surfaceHigh, colors.surface]} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.sm }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={16} color={colors.accentBright} />
            </View>
          </LinearGradient>
        )}
        {post.media_type === 'video' && (
          <View style={{ position: 'absolute', top: 6, right: 6 }}>
            <Icon name={{ ios: 'video.fill', android: 'videocam', web: 'videocam' }} size={14} color="#FFFFFF" />
          </View>
        )}
        {(move || post.likes > 0) && (
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.72)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 6, paddingTop: 18, paddingBottom: 6, gap: 2 }}>
            {move && (
              <Text raw numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
                {move}
              </Text>
            )}
            {post.likes > 0 && (
              <Row gap={3}>
                <Icon name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={10} color="#FFFFFF" />
                <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: '#FFFFFF' }}>
                  {post.likes}
                </Text>
              </Row>
            )}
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
