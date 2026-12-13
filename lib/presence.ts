// Toplulukta "şimdi çevrimiçi": uygulama açıkken giriş yapmış kullanıcılar ortak bir Realtime
// presence kanalına katılır. Veritabanına yazılmaz; uygulama arka plana geçince kanaldan çıkılır.
// "Çevrimiçi görün" sohbetteki ayarla aynıdır (chat:showOnline). Kapatan kendini yayınlamaz
// ve sohbetteki kural gibi başkalarını da görmez.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { RealtimeChannel } from '@supabase/supabase-js';

import { useAuth } from './auth';
import { onlineUsers, type OnlineMeta } from './onlineNow';
import { useStored } from './store';
import { isSupabaseConfigured, supabase } from './supabase';

const CHANNEL = 'community:online';

let snapshot: Record<string, Partial<OnlineMeta>[]> = {};
let connected = false;
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((f) => f());
}

export function useOnlineVisible() {
  return useStored<boolean>('chat:showOnline', true);
}

// Kök düzende bir kez çağrılır.
export function useCommunityPresence() {
  const { session, profile } = useAuth();
  const [visible] = useOnlineVisible();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const uid = session?.user.id;
  const username = profile?.username ?? null;
  const avatar = profile?.avatar_url ?? null;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!uid || !active || !visible || !isSupabaseConfigured) return;
    const channel: RealtimeChannel = supabase
      .channel(CHANNEL, { config: { presence: { key: uid } } })
      .on('presence', { event: 'sync' }, () => {
        snapshot = channel.presenceState() as unknown as Record<string, Partial<OnlineMeta>[]>;
        emit();
      })
      .subscribe((status) => {
        connected = status === 'SUBSCRIBED';
        emit();
        if (connected && username) channel.track({ uid, u: username, a: avatar, at: Date.now() }).catch(() => {});
      });
    return () => {
      supabase.removeChannel(channel);
      snapshot = {};
      connected = false;
      emit();
    };
  }, [uid, active, visible, username, avatar]);

}

// Şeridin okuduğu liste. Engellenenler listede gösterilmez.
export function useOnlineNow() {
  const { session } = useAuth();
  const me = session?.user.id;
  const [, setV] = useState(0);
  const [blocked, setBlocked] = useState<string[]>([]);
  useEffect(() => {
    const f = () => setV((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  useEffect(() => {
    if (!me || !isSupabaseConfigured) return;
    supabase
      .from('blocks')
      .select('blocked_id')
      .eq('blocker_id', me)
      .then(({ data }) => setBlocked((data ?? []).map((b) => b.blocked_id as string)));
  }, [me]);
  return { connected, ...onlineUsers(snapshot, { me, blocked }) };
}

// Bugün (Türkiye saatiyle) toplulukta kaydedilen antrenman sayısı. Sunucu fonksiyonu yoksa null:
// şerit o kısmı göstermez.
export function useTodayWorkouts() {
  const { session } = useAuth();
  const [count, setCount] = useState<number | null>(null);
  const load = useCallback(async () => {
    if (!session || !isSupabaseConfigured) return setCount(null);
    const { data, error } = await supabase.rpc('community_today_workouts');
    setCount(error || typeof data !== 'number' ? null : data);
  }, [session]);
  useEffect(() => {
    load();
  }, [load]);
  return { count, reload: load };
}
