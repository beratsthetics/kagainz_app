// Kullanım analizi: uygulama açılışı ve özellik kullanımı sunucuda günlük sayaç olarak tutulur
// (0034 track_usage). Dış servis yok; panel sadece toplu sayıları görür. Hata olursa sessiz geçer.
import { useEffect, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import { isSupabaseConfigured, supabase } from './supabase';

export type Feature =
  | 'open' | 'workout' | 'meal' | 'weight' | 'water' | 'chat' | 'duel' | 'league' | 'season' | 'ghost'
  | 'share' | 'plans' | 'purchase' | 'checkin' | 'form_check' | 'program' | 'library' | 'progress' | 'leaderboard' | 'onboarding';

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

// Canlı çevrimiçi sayısı: giriş yapmış her cihaz 'online' kanalına katılır (Realtime presence).
// Kanala kimlik konmaz, sadece rastgele cihaz anahtarı ve koç olup olmadığı; panel koçları saymaz.
const listeners = new Set<(n: number) => void>();
let online = 0;

function countOnline(ch: RealtimeChannel) {
  const state = ch.presenceState<{ coach?: boolean }>();
  online = Object.values(state).filter((metas) => metas.some((m) => !m.coach)).length;
  listeners.forEach((f) => f(online));
}

// Panelde canlı sayı. Kanal kök düzende açıktır; burada sadece dinlenir.
export function useOnlineCount() {
  const [n, setN] = useState(online);
  useEffect(() => {
    listeners.add(setN);
    setN(online);
    return () => {
      listeners.delete(setN);
    };
  }, []);
  return n;
}

// Kök düzende: oturum açıkken uygulama her öne geldiğinde "open" sayılır ve cihaz çevrimiçi görünür.
// Uygulama arka plana gidince çevrimiçi kaydı kalkar.
export function useAppOpenTracking() {
  const { session, isCoach } = useAuth();
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid || !isSupabaseConfigured) return;
    track('open');
    const key = Math.random().toString(36).slice(2, 12);
    const ch = supabase.channel('online', { config: { presence: { key } } });
    ch.on('presence', { event: 'sync' }, () => countOnline(ch));
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED' && AppState.currentState !== 'background') ch.track({ coach: isCoach }).catch(() => undefined);
    });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        track('open');
        ch.track({ coach: isCoach }).catch(() => undefined);
      } else if (s === 'background') ch.untrack().catch(() => undefined);
    });
    return () => {
      sub.remove();
      supabase.removeChannel(ch);
      online = 0;
      listeners.forEach((f) => f(0));
    };
  }, [uid, isCoach]);
}
