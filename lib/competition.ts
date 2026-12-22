// Rekabet: sunucu puanı, haftalık lig, düello (0031_competition.sql).
// Telefon sadece ham kaydı gönderir; puanı ve sınırları sunucu hesaplar.
import { decode } from 'base64-arraybuffer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Share } from 'react-native';

import { useAuth } from './auth';
import { toGhost, type GhostExercise } from './ghostRace';
import { useDaily } from './daily';
import { locale, tx } from './i18n';
import { dayKey, useStored } from './store';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Tier } from './tiers';
import { isWorking, useWorkouts, type Session } from './workouts';
import { track } from './analytics';
import { trDay } from './league';

export type LeagueRow = {
  rank: number;
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  tier: Tier;
  points: number;
  is_me: boolean;
  division: number;
  size: number;
  week: string;
};
export type LeagueResult = {
  week: string;
  division: number;
  new_division: number;
  final_rank: number;
  final_points: number;
  result: 'up' | 'down' | 'stay';
  shield_used: boolean;
  size: number;
};
export type Duel = {
  id: number;
  code: string;
  created_at: string;
  starts_at: string | null;
  ends_at: string | null;
  them_username: string | null;
  them_avatar: string | null;
  my_points: number;
  their_points: number;
  // 0061: rövanş için rakibin kimliği ve "bu davet bana geldi" bilgisi.
  them_id?: string | null;
  incoming?: boolean;
};
export type WorkoutPoints = { points: number; prs: number; qualified?: boolean; duplicate?: boolean };

// Puan değişince açık ekranlar yeniden yüklensin.
const listeners = new Set<() => void>();
function changed() {
  listeners.forEach((f) => f());
}
function usePointsVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const f = () => setV((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  return v;
}

export function serverMessage(err: { code?: string; message: string }) {
  if (err.code === 'PGRST202' || err.code === '42P01' || err.code === '42883') {
    return "Sunucu güncel değil: supabase/migrations klasöründeki son SQL dosyasını Supabase'de çalıştır.";
  }
  return err.message;
}

export async function submitWorkout(s: Session): Promise<WorkoutPoints | null> {
  if (!isSupabaseConfigured || !s.endedAt) return null;
  const exercises = s.exercises
    .map((e) => ({
      id: e.exerciseId,
      sets: e.sets.filter((x) => x.done && isWorking(x) && x.reps).map((x) => ({ kg: x.kg ?? 0, reps: x.reps ?? 0 })),
    }))
    .filter((e) => e.sets.length > 0);
  const { data, error } = await supabase.rpc('submit_workout', {
    p_client_id: s.id.slice(0, 64),
    p_started: s.startedAt,
    p_ended: s.endedAt,
    p_exercises: exercises,
  });
  if (error) return null;
  changed();
  // Arkadaşların hayalet olarak seçebilsin diye setler ayrıca saklanır (puanı etkilemez).
  supabase.rpc('save_ghost', { p_client_id: s.id.slice(0, 64), p_title: s.title, p_exercises: toGhost(s.exercises) }).then(() => undefined);
  return data as WorkoutPoints;
}

export async function submitWeight(kg: number) {
  if (!isSupabaseConfigured) return;
  track('weight');
  const { data } = await supabase.rpc('submit_weight', { p_kg: kg });
  if (data) changed();
}

// Bitmiş ama gönderilmemiş antrenmanları (son 72 saat) ve günün beslenme özetini gönderir.
// Sunucu aynı kaydı iki kez saymaz; internet yokken biten antrenman sonra gider.
export function useCompetitionSync() {
  const { session } = useAuth();
  const { history } = useWorkouts();
  const { entries, totals, goals } = useDaily();
  const [sent, setSent, sentLoaded] = useStored<string[]>('device:points-sent', []);
  const [nutriDay, setNutriDay] = useStored<string>('device:points-nutrition', '');
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId || !sentLoaded) return;
    const since = Date.now() - 72 * 3600_000;
    const todo = history.filter((s) => s.endedAt && new Date(s.endedAt).getTime() > since && !sent.includes(s.id));
    if (todo.length === 0) return;
    let alive = true;
    (async () => {
      const ok: string[] = [];
      for (const s of todo) if (await submitWorkout(s)) ok.push(s.id);
      if (alive && ok.length) setSent((prev) => [...prev, ...ok].slice(-50));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, sentLoaded, history]);

  const meals = new Set(entries.map((e) => e.meal ?? 'snack')).size;
  const today = dayKey();
  useEffect(() => {
    if (!userId || !isSupabaseConfigured || nutriDay === today || meals < 3) return;
    if (totals.kcal < goals.kcal * 0.8 || totals.kcal > goals.kcal * 1.2) return;
    const t = setTimeout(() => {
      supabase
        .rpc('submit_nutrition', { p_meals: meals, p_kcal: Math.round(totals.kcal), p_target: Math.round(goals.kcal) })
        .then(({ data, error }) => {
          if (error) return;
          setNutriDay(today);
          if (data) changed();
        });
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, meals, totals.kcal, goals.kcal, today, nutriDay]);
}

function useRpc<T>(fn: string, enabled: boolean) {
  const v = usePointsVersion();
  const [data, setData] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!enabled || !isSupabaseConfigured) return setData([]);
    const { data: rows, error: err } = await supabase.rpc(fn);
    if (err) {
      setError(serverMessage(err));
      return setData([]);
    }
    setError(null);
    setData((rows ?? []) as T[]);
  }, [fn, enabled]);
  useEffect(() => {
    load();
  }, [load, v]);
  return { data, error, reload: load };
}

export function useLeague() {
  const { session } = useAuth();
  const { data, error, reload } = useRpc<LeagueRow>('my_league', !!session);
  return { rows: data, error, reload };
}

export function useLeagueResult() {
  const { session } = useAuth();
  const { data } = useRpc<LeagueResult>('my_league_result', !!session);
  return data?.[0] ?? null;
}

export function useWeekPoints() {
  const { session } = useAuth();
  const { data } = useRpc<{ kind: string; points: number }>('my_week_points', !!session);
  const byKind = Object.fromEntries((data ?? []).map((r) => [r.kind, r.points])) as Record<string, number>;
  const total = Object.values(byKind).reduce((a, b) => a + b, 0);
  return { byKind, total, loaded: data != null };
}

export function useDuels() {
  const { session } = useAuth();
  const { data, error, reload } = useRpc<Duel>('my_duels', !!session);
  return { duels: data, error, reload };
}

export async function createDuel(): Promise<{ code?: string; error?: string }> {
  track('duel');
  const { data, error } = await supabase.rpc('create_duel');
  if (error) return { error: serverMessage(error) };
  changed();
  return { code: data as string };
}

// Takipleştiğin, bu hafta aynı ligde olduğun ya da daha önce düello yaptığın kişiyi doğrudan çağırır (0061).
export async function inviteDuel(targetId: string): Promise<{ code?: string; error?: string }> {
  track('duel');
  const { data, error } = await supabase.rpc('invite_duel', { p_target: targetId });
  if (error) return { error: serverMessage(error) };
  changed();
  return { code: data as string };
}

export async function declineDuel(id: number): Promise<string | null> {
  const { error } = await supabase.rpc('decline_duel', { p_id: id });
  if (error) return serverMessage(error);
  changed();
  return null;
}

// Kendi lig seviyen: bu hafta henüz puan almadıysan my_league boş döner, seviye yine buradan bilinir.
export function useMyDivision() {
  const { session } = useAuth();
  const v = usePointsVersion();
  const me = session?.user.id;
  const [division, setDivision] = useState<number | null>(null);
  useEffect(() => {
    if (!me || !isSupabaseConfigured) return;
    let live = true;
    supabase.from('league_status').select('division').eq('user_id', me).maybeSingle().then(({ data }) => {
      if (live) setDivision((data as { division: number } | null)?.division ?? 0);
    });
    return () => {
      live = false;
    };
  }, [me, v]);
  return division;
}

// Sohbette ismin yanındaki lig rozeti (0060 chat_divisions; Gümüş ve üstü). Sunucuda yoksa rozet çıkmaz.
export function useDivisions(userIds: string[]) {
  const { session } = useAuth();
  const [map, setMap] = useState<Record<string, number>>({});
  const asked = useRef(new Set<string>());
  const key = userIds.join(',');
  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;
    const fresh = key.split(',').filter((id) => id && !asked.current.has(id)).slice(0, 200);
    if (!fresh.length) return;
    fresh.forEach((id) => asked.current.add(id));
    supabase.rpc('chat_divisions', { p_users: fresh }).then(({ data }) => {
      const rows = (data ?? []) as { user_id: string; division: number }[];
      if (rows.length) setMap((prev) => ({ ...prev, ...Object.fromEntries(rows.map((r) => [r.user_id, r.division])) }));
    });
  }, [key, session]);
  return map;
}

// Bugün kazandığın puanlar (points_ledger; RLS sadece kendi satırlarını gösterir).
export function useTodayPoints() {
  const { session } = useAuth();
  const v = usePointsVersion();
  const [sum, setSum] = useState<number | null>(null);
  const day = trDay();
  useEffect(() => {
    if (!session || !isSupabaseConfigured) return setSum(0);
    let alive = true;
    supabase
      .from('points_ledger')
      .select('points')
      .eq('user_id', session.user.id)
      .eq('day', day)
      .then(({ data }) => {
        if (alive) setSum(((data ?? []) as { points: number }[]).reduce((a, r) => a + r.points, 0));
      });
    return () => {
      alive = false;
    };
  }, [session, day, v]);
  return sum;
}

export async function duelInvite(code: string) {
  const { data, error } = await supabase.rpc('duel_invite', { p_code: code });
  if (error) return { error: serverMessage(error) };
  const row = (data as { username: string | null; avatar_url: string | null; open: boolean; mine: boolean }[] | null)?.[0];
  return { invite: row ?? null };
}

export async function acceptDuel(code: string): Promise<string | null> {
  const { error } = await supabase.rpc('accept_duel', { p_code: code });
  if (error) return serverMessage(error);
  changed();
  return null;
}

export const duelLink = (code: string) => `kagainz://duel/${code}`;

export async function shareDuel(code: string) {
  await Share.share({ message: tx('Kagainz\'de seni 7 günlük düelloya çağırıyorum. En çok puanı alan kazanır 💪\n{0}', [duelLink(code)]) }).catch(() => {});
}

// ───────────────────────── Aylık sezon ve ödül (0034_engagement.sql) ─────────────────────────

export type SeasonRow = { rank: number; user_id: string; username: string | null; avatar_url: string | null; tier: Tier; points: number; is_me: boolean };
export type SeasonPrize = { season: string; place: number; title: string; image_path: string | null };
export type Trophy = { season: string; user_id: string; rank: number; points: number; trophy: 'gold' | 'silver' | 'bronze' | 'finalist'; prize: string | null };
export type PrizeClaim = {
  season: string;
  user_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  city: string;
  district: string;
  address: string;
  status: 'waiting' | 'shipped';
  tracking_code: string | null;
};
export type ClaimInput = Pick<PrizeClaim, 'first_name' | 'last_name' | 'phone' | 'city' | 'district' | 'address'>;
const CLAIM_SELECT = 'season, user_id, first_name, last_name, phone, city, district, address, status, tracking_code';

// Sezon = takvim ayı; anahtar ayın ilk günü (YYYY-MM-01).
export function seasonKey(d = new Date()) {
  return `${dayKey(d).slice(0, 7)}-01`;
}

export function seasonName(season: string) {
  return new Date(`${season}T12:00:00`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
}

export function prizeImageUrl(path: string | null | undefined) {
  if (!path || !isSupabaseConfigured) return null;
  return supabase.storage.from('prizes').getPublicUrl(path).data.publicUrl;
}

export function useSeason() {
  const { session } = useAuth();
  const { data, error, reload } = useRpc<SeasonRow>('season_board', !!session);
  return { rows: data, error, reload };
}

export function useSeasonPrizes(season = seasonKey()) {
  const [prizes, setPrizes] = useState<SeasonPrize[] | null>(null);
  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return setPrizes([]);
    const { data } = await supabase.from('season_prizes').select('season, place, title, image_path').eq('season', season).order('place');
    setPrizes((data ?? []) as SeasonPrize[]);
  }, [season]);
  useEffect(() => {
    load();
  }, [load]);
  return { prizes, reload: load };
}

// Panel: ödülü kaydeder. Boş başlık o sıranın ödülünü kaldırır.
export async function saveSeasonPrize(season: string, place: number, title: string, imagePath: string | null): Promise<string | null> {
  const t = title.trim();
  const { error } = t
    ? await supabase.from('season_prizes').upsert({ season, place, title: t, image_path: imagePath })
    : await supabase.from('season_prizes').delete().eq('season', season).eq('place', place);
  return error ? serverMessage(error) : null;
}

// Panel: küçük ürün fotoğrafını 'prizes' kovasına yükler, yolunu döner.
export async function uploadPrizeImage(season: string, place: number, base64: string, mime: string | undefined) {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const path = `${season}/${place}-${Date.now().toString(36)}.${ext}`;
  const { error } = await supabase.storage.from('prizes').upload(path, decode(base64), { contentType: mime ?? 'image/jpeg', upsert: false });
  if (error) return { error: error.message };
  return { path };
}

export function trophyEmoji(t: Trophy['trophy']) {
  return t === 'gold' ? '🏆' : t === 'silver' ? '🥈' : t === 'bronze' ? '🥉' : '🎖️';
}

export function useTrophies(userId: string | null | undefined) {
  return useTrophiesState(userId).list;
}

// loaded: ilk okuma bitti mi (ödül ekranı yüklenirken "bulunamadı" göstermesin).
function useTrophiesState(userId: string | null | undefined) {
  const [state, setState] = useState<{ list: Trophy[]; loaded: boolean }>({ list: [], loaded: false });
  const v = usePointsVersion();
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return setState({ list: [], loaded: true });
    let alive = true;
    supabase
      .from('season_results')
      .select('season, user_id, rank, points, trophy, prize')
      .eq('user_id', userId)
      .order('season', { ascending: false })
      .then(({ data }) => {
        if (alive) setState({ list: (data ?? []) as Trophy[], loaded: true });
      });
    return () => {
      alive = false;
    };
  }, [userId, v]);
  return state;
}

// Üyenin kazandığı fiziksel ödüller ve kargo durumu (profil, ana sayfa, /prize).
export type MyPrize = Trophy & { claim: PrizeClaim | null; image: string | null; expired: boolean };
export function useMyPrizes() {
  return useMyPrizesState().list;
}

export function useMyPrizesState() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const { list: trophies, loaded: trophiesLoaded } = useTrophiesState(uid);
  const [claims, setClaims] = useState<PrizeClaim[]>([]);
  const [claimsKey, setClaimsKey] = useState<string | null>(null);
  const [images, setImages] = useState<Record<string, string | null>>({});
  const v = usePointsVersion();
  const won = trophies.filter((t) => t.prize);
  const key = won.map((t) => t.season).join(',');
  useEffect(() => {
    if (!uid || !key || !isSupabaseConfigured) return;
    supabase
      .from('prize_claims')
      .select(CLAIM_SELECT)
      .eq('user_id', uid)
      .then(({ data }) => {
        setClaims((data ?? []) as PrizeClaim[]);
        setClaimsKey(key);
      });
    supabase
      .from('season_prizes')
      .select('season, place, image_path')
      .in('season', key.split(','))
      .then(({ data }) => setImages(Object.fromEntries((data ?? []).map((p: { season: string; place: number; image_path: string | null }) => [`${p.season}:${p.place}`, p.image_path]))));
  }, [uid, key, v]);
  const oldest = new Date();
  oldest.setMonth(oldest.getMonth() - 1, 1);
  const list = won.map<MyPrize>((t) => {
    const claim = claims.find((c) => c.season === t.season) ?? null;
    return { ...t, claim, image: prizeImageUrl(images[`${t.season}:${t.rank}`]), expired: !claim && t.season < seasonKey(oldest) };
  });
  // Ödül varsa kargo kayıtları da okunmuş olmalı; yoksa form bir an boş açılır.
  const loaded = trophiesLoaded && (!key || claimsKey === key);
  return { list, loaded };
}

export async function claimPrize(season: string, c: ClaimInput): Promise<string | null> {
  const { error } = await supabase.rpc('claim_prize', {
    p_season: season,
    p_first: c.first_name,
    p_last: c.last_name,
    p_phone: c.phone,
    p_city: c.city,
    p_district: c.district,
    p_address: c.address,
  });
  if (!error) changed();
  return error ? serverMessage(error) : null;
}

// Panel: kazananlar ve kargo bilgileri (koç RLS ile hepsini görür).
// flagged: o ay insan temposuna sığmayan (puan almamış) antrenman sayısı; sunucuda 0043 yoksa 0 gelir.
export type Winner = Trophy & { username: string | null; claim: PrizeClaim | null; image: string | null; flagged: number; workouts: number };
export function useWinners(season: string) {
  const [list, setList] = useState<Winner[] | null>(null);
  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return setList([]);
    const [res, cl, pr, fl] = await Promise.all([
      supabase.from('season_results').select('season, user_id, rank, points, trophy, prize, profiles(username)').eq('season', season).lte('rank', 10).order('rank'),
      supabase.from('prize_claims').select(CLAIM_SELECT).eq('season', season),
      supabase.from('season_prizes').select('place, image_path').eq('season', season),
      supabase.rpc('season_flags', { p_season: season }),
    ]);
    const flags = (fl.data ?? []) as { user_id: string; flagged: number; workouts: number }[];
    const claims = (cl.data ?? []) as PrizeClaim[];
    const imgs = (pr.data ?? []) as { place: number; image_path: string | null }[];
    setList(
      ((res.data ?? []) as unknown as (Trophy & { profiles: { username: string | null } | null })[]).map((r) => ({
        ...r,
        username: r.profiles?.username ?? null,
        claim: claims.find((c) => c.user_id === r.user_id) ?? null,
        image: prizeImageUrl(imgs.find((p) => p.place === r.rank)?.image_path),
        flagged: flags.find((f) => f.user_id === r.user_id)?.flagged ?? 0,
        workouts: flags.find((f) => f.user_id === r.user_id)?.workouts ?? 0,
      })),
    );
  }, [season]);
  useEffect(() => {
    load();
  }, [load]);
  return { winners: list, reload: load };
}

export async function markShipped(season: string, userId: string, tracking: string): Promise<string | null> {
  const { error } = await supabase.rpc('mark_prize_shipped', { p_season: season, p_user: userId, p_tracking: tracking });
  return error ? serverMessage(error) : null;
}

// ───────────────────────── Hayalet antrenman ─────────────────────────

export type GhostFriend = { username: string; avatar_url: string | null; title: string; ended_at: string; exercises: GhostExercise[] };

export function useGhostFriends(enabled: boolean) {
  const { session } = useAuth();
  return useRpc<GhostFriend>('ghost_friends', enabled && !!session).data;
}
