// Odalardaki okunmamış sayısı ve bildirim ayarı (0021 room_unread). Sekme rozeti ve oda listesi
// aynı veriyi paylaşır; uygulama öne gelince, her dakika ve bir oda okununca yenilenir.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import { isSupabaseConfigured, supabase } from './supabase';

export type NotifyMode = 'all' | 'mentions' | 'none';
export type RoomState = { unread: number; notify: NotifyMode; lastReadId: number };

let state: Record<string, RoomState> = {};
const listeners = new Set<() => void>();
let inflight = false;

export async function refreshUnread() {
  if (!isSupabaseConfigured || inflight) return;
  inflight = true;
  // Ağ hatasında da bayrak inmeli; yoksa sayaç bir daha hiç yenilenmez.
  const res = await Promise.resolve(supabase.rpc('room_unread')).catch(() => null);
  inflight = false;
  const data = res?.data;
  if (!res || res.error || !data) return;
  const next: Record<string, RoomState> = {};
  for (const r of data as { room_id: string; unread: number; notify: NotifyMode; last_read_id: number }[]) {
    next[r.room_id] = { unread: r.unread, notify: r.notify, lastReadId: Number(r.last_read_id) };
  }
  state = next;
  listeners.forEach((l) => l());
}

// Odayı açık tutarken sayacı yerelde sıfırla (sunucuya mark_read ayrıca gider).
export function setRoomLocal(room: string, patch: Partial<RoomState>) {
  const base: RoomState = state[room] ?? { unread: 0, notify: 'mentions', lastReadId: 0 };
  state = { ...state, [room]: { ...base, ...patch } };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Kaç ekran kullanırsa kullansın tek zamanlayıcı çalışır.
let users = 0;
let stop: (() => void) | null = null;
function startPolling() {
  if (users++ > 0) return;
  refreshUnread();
  const timer = setInterval(() => AppState.currentState !== 'background' && refreshUnread(), 60_000);
  const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshUnread());
  stop = () => {
    clearInterval(timer);
    sub.remove();
  };
}
function stopPolling() {
  if (--users > 0) return;
  stop?.();
  stop = null;
}

export function useUnread() {
  const { session } = useAuth();
  const rooms = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    if (!session) return;
    startPolling();
    return stopPolling;
  }, [session]);
  const total = Object.values(rooms).reduce((n, r) => n + (r.notify === 'none' ? 0 : r.unread), 0);
  return { rooms: session ? rooms : {}, total: session ? total : 0 };
}
