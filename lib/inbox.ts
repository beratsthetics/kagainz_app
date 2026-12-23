// Uygulama içi bildirim kutusu: sunucunun notifications tablosuna yazdığı her şey (push izni olmasa da görünür).
// Üst köşedeki zil ve kutu ekranı aynı veriyi paylaşır; uygulama öne gelince ve her dakika yenilenir.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import type { InboxItem } from './inboxView';
import { isSupabaseConfigured, supabase } from './supabase';

type State = { user: string | null; items: InboxItem[] | null; error: boolean };
const LIMIT = 50;

let state: State = { user: null, items: null, error: false };
const listeners = new Set<() => void>();
function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

export async function refreshInbox() {
  const user = state.user;
  if (!user || !isSupabaseConfigured) return;
  const res = await Promise.resolve(
    supabase.from('notifications').select('id, title, body, data, created_at, read_at').eq('user_id', user).order('created_at', { ascending: false }).limit(LIMIT),
  ).catch(() => null);
  // Yanıt gelene kadar hesap değiştiyse eski hesabın bildirimleri gösterilmez.
  if (state.user !== user) return;
  if (!res || res.error) return set({ ...state, error: true });
  set({ user, items: (res.data ?? []) as InboxItem[], error: false });
}

// Kutu açılınca hepsi okundu sayılır; zildeki sayı hemen sıfırlanır.
export async function markInboxRead() {
  const user = state.user;
  if (!user || !state.items?.some((i) => !i.read_at)) return;
  const now = new Date().toISOString();
  const newest = state.items[0].id;
  set({ ...state, items: state.items.map((i) => (i.read_at ? i : { ...i, read_at: now })) });
  // Görmediğin (bu arada gelen) bildirim okundu sayılmasın diye en yeni görülene kadar işaretlenir.
  await supabase.from('notifications').update({ read_at: now }).eq('user_id', user).is('read_at', null).lte('id', newest);
}

let users = 0;
let stop: (() => void) | null = null;
function start(user: string) {
  if (state.user !== user) set({ user, items: null, error: false });
  if (users++ > 0) return;
  refreshInbox();
  const timer = setInterval(() => AppState.currentState !== 'background' && refreshInbox(), 60_000);
  const sub = AppState.addEventListener('change', (s) => s === 'active' && refreshInbox());
  stop = () => {
    clearInterval(timer);
    sub.remove();
  };
}
function release() {
  if (--users > 0) return;
  stop?.();
  stop = null;
}

export function useInbox() {
  const { session } = useAuth();
  const user = session?.user.id ?? null;
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    if (!user) return;
    const changed = state.user !== user;
    start(user);
    if (changed && users > 1) refreshInbox();
    return release;
  }, [user]);
  const mine = s.user === user && user != null;
  const items = mine ? s.items : null;
  return { items, error: mine && s.error, unread: items?.filter((i) => !i.read_at).length ?? 0, reload: refreshInbox };
}
