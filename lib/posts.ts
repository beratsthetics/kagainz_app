import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';

import { checkMedia, type PickedMedia } from './friendship';
import { uploadFile } from './media';
import { scanPhoto } from './moderation';
import { hasProfanity } from './profanity';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Tier } from './tiers';
import { userError } from './userError';

// Gönderi, hareket videosu ve 24 saatlik hikaye. Sunucu tarafı: supabase/migrations/0070.

export type PostKind = 'post' | 'story';
export type ComposeKind = 'post' | 'move' | 'story';

export type PostRow = {
  id: number;
  user_id: string;
  kind: PostKind;
  media_path: string;
  media_type: 'image' | 'video';
  caption: string | null;
  exercise_id: string | null;
  created_at: string;
  likes: number;
  liked: boolean;
  pending: boolean;
};

export type PostDetail = PostRow & { username: string; avatar_url: string | null; tier: Tier };

export type StoryRow = Omit<PostRow, 'kind' | 'exercise_id'> & {
  username: string;
  avatar_url: string | null;
  expires_at: string;
  seen: boolean;
  views: number | null;
};

export type StoryRing = { user_id: string; username: string; avatar_url: string | null; tier: Tier; stories: number; unseen: number; last_at: string; is_me: boolean };
export type StoryViewer = { user_id: string; username: string; avatar_url: string | null; tier: Tier; liked: boolean; seen_at: string };
export type Suggestion = { id: string; username: string; avatar_url: string | null; tier: Tier; mutuals: number };
export type ProfileCounts = { posts: number; moves: number; friends: number; has_story: boolean; story_unseen: boolean };

// Sayılar Postgres'ten bigint olarak metin gelebilir.
const num = (v: unknown) => Number(v ?? 0);

function useRpc<T>(name: string, args: Record<string, unknown> | null, map: (data: unknown) => T) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(args);
  const load = useCallback(async () => {
    if (!args || !isSupabaseConfigured) return setData(map(null));
    const { data: d, error: err } = await supabase.rpc(name, args);
    setError(err ? userError(err.message) : null);
    setData(map(err ? null : d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, key]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, setData, error, reload: load };
}

const rowsOf = <T,>(d: unknown, fix: (r: T) => T) => ((d ?? []) as T[]).map(fix);
const fixPost = <T extends { likes: unknown }>(r: T) => ({ ...r, likes: num(r.likes) });

export function useProfilePosts(userId: string | undefined, moves: boolean) {
  return useRpc<PostRow[]>('profile_posts', userId ? { p_user: userId, p_moves: moves } : null, (d) => rowsOf<PostRow>(d, fixPost));
}

export function usePost(id: number | null) {
  return useRpc<PostDetail | null>('post_detail', id ? { p_id: id } : null, (d) => rowsOf<PostDetail>(d, fixPost)[0] ?? null);
}

export function useUserStories(userId: string | undefined) {
  return useRpc<StoryRow[]>('user_stories', userId ? { p_user: userId } : null, (d) =>
    rowsOf<StoryRow>(d, (r) => ({ ...r, likes: num(r.likes), views: r.views == null ? null : num(r.views) })),
  );
}

export function useStoryRings(enabled: boolean) {
  return useRpc<StoryRing[]>('story_rings', enabled ? {} : null, (d) => rowsOf<StoryRing>(d, (r) => ({ ...r, stories: num(r.stories), unseen: num(r.unseen) })));
}

export function useStoryViewers(postId: number | null) {
  return useRpc<StoryViewer[]>('story_viewers', postId ? { p_id: postId } : null, (d) => (d ?? []) as StoryViewer[]);
}

export function useFriendSuggestions(enabled: boolean) {
  return useRpc<Suggestion[]>('friend_suggestions', enabled ? {} : null, (d) => rowsOf<Suggestion>(d, (r) => ({ ...r, mutuals: num(r.mutuals) })));
}

export function useProfileCounts(userId: string | undefined) {
  return useRpc<ProfileCounts | null>('profile_counts', userId ? { p_user: userId } : null, (d) => {
    const r = ((d ?? []) as ProfileCounts[])[0];
    return r ? { ...r, posts: num(r.posts), moves: num(r.moves), friends: num(r.friends) } : null;
  });
}

// Galeriden ya da kameradan fotoğraf/video seçer. Hareket videosu yalnız video kabul eder.
export async function pickMedia(kind: ComposeKind, camera: boolean) {
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: kind === 'move' ? ['videos'] : ['images', 'videos'],
    quality: 0.7,
    videoMaxDuration: 60,
    videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
    ...(kind === 'post' && { allowsEditing: true, aspect: [4, 5] as [number, number] }),
  };
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return null;
  const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return res.canceled ? null : (res.assets[0] ?? null);
}

export type Draft = { kind: ComposeKind; asset: PickedMedia & { uri: string }; caption: string; exerciseId: string | null };

// Dosyayı yükler, gönderiyi yazar; fotoğraf taraması açıksa kontrol ettirir.
export async function sharePost(userId: string, d: Draft): Promise<{ id?: number; error?: string; held?: boolean }> {
  const media = checkMedia(d.asset);
  if ('error' in media) return { error: media.error };
  const caption = d.caption.trim();
  if (caption && hasProfanity(caption)) return { error: 'Bu açıklama paylaşılamaz. Küfür ve hakaret içeren yazılara izin verilmiyor.' };
  if (d.kind === 'move' && !d.exerciseId) return { error: 'Videodaki hareketi seç.' };
  const path = `${userId}/${d.kind}-${Date.now()}.${media.ext}`;
  try {
    await uploadFile('social', path, d.asset.uri, media.mime);
  } catch (e) {
    return { error: userError(e instanceof Error ? e.message : String(e)) };
  }
  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: userId,
      kind: d.kind === 'story' ? 'story' : 'post',
      media_path: path,
      media_type: media.kind,
      caption: caption || null,
      exercise_id: d.kind === 'move' ? d.exerciseId : null,
    })
    .select('id, hidden')
    .single();
  if (error || !data) {
    await supabase.storage.from('social').remove([path]);
    return { error: userError(error?.message) };
  }
  const row = data as { id: number; hidden: boolean };
  if (!row.hidden) return { id: row.id };
  const result = await scanPhoto({ post: row.id });
  if (result === 'ok') return { id: row.id };
  if (result === 'blocked') return { error: 'Bu fotoğraf paylaşılamıyor.' };
  return { id: row.id, held: true };
}

export async function setLiked(userId: string, postId: number, like: boolean) {
  const { error } = like
    ? await supabase.from('post_likes').insert({ post_id: postId, user_id: userId })
    : await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', userId);
  return error && !error.message.includes('duplicate key') ? userError(error.message) : null;
}

export async function markStorySeen(userId: string, postId: number) {
  await supabase.from('story_views').insert({ post_id: postId, viewer_id: userId });
}

export async function deletePost(post: { id: number; media_path: string }) {
  const { error } = await supabase.from('posts').delete().eq('id', post.id);
  if (error) return userError(error.message);
  await supabase.storage.from('social').remove([post.media_path]);
  return null;
}

export async function reportPost(me: string, post: { id: number; user_id: string }, reason: string) {
  const { error } = await supabase.from('reports').insert({ reporter_id: me, reported_user_id: post.user_id, post_id: post.id, reason });
  if (error?.message.includes('duplicate key')) return 'Bu gönderiyi zaten şikayet ettin.';
  return error ? userError(error.message) : null;
}

// Süresi dolan kendi hikayelerinin dosyalarını siler (sunucu dosyayı SQL ile silemiyor).
export async function cleanExpiredStories(userId: string) {
  if (!isSupabaseConfigured) return;
  const { data } = await supabase
    .from('posts')
    .select('id, media_path')
    .eq('user_id', userId)
    .eq('kind', 'story')
    .lt('expires_at', new Date().toISOString())
    .limit(50);
  const rows = (data ?? []) as { id: number; media_path: string }[];
  if (!rows.length) return;
  await supabase.storage.from('social').remove(rows.map((r) => r.media_path));
  await supabase.from('posts').delete().in('id', rows.map((r) => r.id));
}
