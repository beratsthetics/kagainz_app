// Kullanım analizi: uygulama açılışı ve özellik kullanımı sunucuda günlük sayaç olarak tutulur
// (0034 track_usage). Dış servis yok; panel sadece toplu sayıları görür. Hata olursa sessiz geçer.
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import { isSupabaseConfigured, supabase } from './supabase';

export type Feature =
  | 'open' | 'workout' | 'meal' | 'weight' | 'water' | 'chat' | 'duel' | 'league' | 'season' | 'ghost'
  | 'share' | 'plans' | 'purchase' | 'checkin' | 'form_check' | 'program' | 'library' | 'progress' | 'leaderboard';

const last = new Map<Feature, number>();

// Aynı özellik dakikada en fazla bir kez gönderilir (sayaç şişmesin).
export function track(feature: Feature) {
  if (!isSupabaseConfigured) return;
  const now = Date.now();
  if (now - (last.get(feature) ?? 0) < 60_000) return;
  last.set(feature, now);
  supabase.rpc('track_usage', { p_feature: feature }).then(
    () => undefined,
    () => undefined,
  );
}

// Ekran açıldığında bir kez sayar.
export function useTrack(feature: Feature) {
  const { session } = useAuth();
  const uid = session?.user.id;
  useEffect(() => {
    if (uid) track(feature);
  }, [uid, feature]);
}

// Kök düzende: oturum açıkken uygulama her öne geldiğinde "open" sayılır.
export function useAppOpenTracking() {
  const { session } = useAuth();
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) return;
    track('open');
    const sub = AppState.addEventListener('change', (s) => s === 'active' && track('open'));
    return () => sub.remove();
  }, [uid]);
}
