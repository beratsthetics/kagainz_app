// Rekabet: sunucu puanı, haftalık lig, düello (0031_competition.sql).
// Telefon sadece ham kaydı gönderir; puanı ve sınırları sunucu hesaplar.
import { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';

import { useAuth } from './auth';
import { toGhost, type GhostExercise } from './ghostRace';
import { useDaily } from './daily';
import { tx } from './i18n';
import { dayKey, useStored } from './store';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Tier } from './tiers';
import { isWorking, useWorkouts, type Session } from './workouts';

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
  const { data } = await supabase.rpc('submit_weight', { p_kg: kg });
  if (data) changed();
}

// Bitmiş ama gönderilmemiş antrenmanları (son 36 saat) ve günün beslenme özetini gönderir.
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
    const since = Date.now() - 36 * 3600_000;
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
  const { data, error } = await supabase.rpc('create_duel');
  if (error) return { error: serverMessage(error) };
  changed();
  return { code: data as string };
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
export type SeasonPrize = { season: string; place: number; title: string; emoji: string };
export type Trophy = { season: string; user_id: string; rank: number; points: number; trophy: 'gold' | 'silver' | 'bronze' | 'finalist'; prize: string | null };
export type PrizeClaim = { season: string; user_id: string; full_name: string; phone: string; address: string; status: 'waiting' | 'shipped' };

// Sezon = takvim ayı; anahtar ayın ilk günü (YYYY-MM-01).
export function seasonKey(d = new Date()) {
  return `${dayKey(d).slice(0, 7)}-01`;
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
    const { data } = await supabase.from('season_prizes').select('season, place, title, emoji').eq('season', season).order('place');
    setPrizes((data ?? []) as SeasonPrize[]);
  }, [season]);
  useEffect(() => {
    load();
  }, [load]);
  return { prizes, reload: load };
}

// Boş başlık o sıranın ödülünü kaldırır.
export async function saveSeasonPrize(season: string, place: number, title: string, emoji: string): Promise<string | null> {
  const t = title.trim();
  const { error } = t
    ? await supabase.from('season_prizes').upsert({ season, place, title: t, emoji: emoji.trim() || '🎁' })
    : await supabase.from('season_prizes').delete().eq('season', season).eq('place', place);
  return error ? serverMessage(error) : null;
}

export function trophyEmoji(t: Trophy['trophy']) {
  return t === 'gold' ? '🏆' : t === 'silver' ? '🥈' : t === 'bronze' ? '🥉' : '🎖️';
}

export function useTrophies(userId: string | null | undefined) {
  const [list, setList] = useState<Trophy[]>([]);
  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    supabase
      .from('season_results')
      .select('season, user_id, rank, points, trophy, prize')
      .eq('user_id', userId)
      .order('season', { ascending: false })
      .then(({ data }) => setList((data ?? []) as Trophy[]));
  }, [userId]);
  return list;
}

// Kargo bilgileri: üye kendi kaydını, koç hepsini görür.
export function useClaims(enabled: boolean) {
  const [list, setList] = useState<PrizeClaim[]>([]);
  const load = useCallback(async () => {
    if (!enabled || !isSupabaseConfigured) return;
    const { data } = await supabase.from('prize_claims').select('season, user_id, full_name, phone, address, status').order('season', { ascending: false });
    setList((data ?? []) as PrizeClaim[]);
  }, [enabled]);
  useEffect(() => {
    load();
  }, [load]);
  return { claims: list, reload: load };
}

export async function claimPrize(season: string, name: string, phone: string, address: string): Promise<string | null> {
  const { error } = await supabase.rpc('claim_prize', { p_season: season, p_name: name, p_phone: phone, p_address: address });
  return error ? serverMessage(error) : null;
}

export async function markShipped(season: string, userId: string): Promise<string | null> {
  const { error } = await supabase.from('prize_claims').update({ status: 'shipped' }).eq('season', season).eq('user_id', userId);
  return error ? serverMessage(error) : null;
}

// ───────────────────────── Hayalet antrenman ─────────────────────────

export type GhostFriend = { username: string; avatar_url: string | null; title: string; ended_at: string; exercises: GhostExercise[] };

export function useGhostFriends(enabled: boolean) {
  const { session } = useAuth();
  return useRpc<GhostFriend>('ghost_friends', enabled && !!session).data;
}
