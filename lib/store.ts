import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { fetchAll, PAGE_SIZE } from './pages';
import { mergeValues } from './syncMerge';
import { isSupabaseConfigured, supabase } from './supabase';

// Uygulamanın kalıcı verisi: önce telefonda (AsyncStorage) tutulur, böylece internetsiz de çalışır.
// Giriş yapılmışsa her değişiklik Supabase'deki user_data tablosuna da yazılır ve başka cihazda
// giriş yapınca oradan geri çekilir.
// Buluta henüz gitmemiş anahtarlar telefonda "bekleyen" olarak işaretlenir (uygulama kapansa da kalır).
// Bekleyen bir anahtar buluttaki eski kopyayla ezilmez: kimlikli listeler (antrenmanlar) birleştirilir,
// diğerlerinde telefondaki değer kalır. İnternet yoksa yazma sonra tekrar denenir.

const PREFIX = 'kagainz:';
const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();
// Hesabı bulutla eşitlenmiş kullanıcı; eşitleme bitene kadar null (o sırada hiçbir şey yazılmaz).
let userId: string | null = null;
// Girişi yapılmış ama buluttan henüz çekilememiş (internet yok) kullanıcı.
let target: string | null = null;
const pending = new Map<string, ReturnType<typeof setTimeout>>();
// Hesap değişince silinen anahtarlar: ekrandaki eski değer üzerine yazılmasın diye başlangıç değerinden devam edilir.
const cleared = new Set<string>();
// Buluta gitmemiş anahtarlar ve son başarılı yazmanın içeriği (aynısı tekrar yüklenmez).
const DIRTY = 'device:dirty';
let dirty = new Set<string>();
let dirtyLoaded: Promise<void> | null = null;
const synced = new Map<string, string>();
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const RETRY_MS = 30_000;

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

export async function readItem<T>(key: string, fallback: T): Promise<T> {
  if (cache.has(key)) return cache.get(key) as T;
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    const value = raw == null ? fallback : (JSON.parse(raw) as T);
    if (raw != null) cache.set(key, value);
    return value;
  } catch {
    return fallback;
  }
}

export function writeItem<T>(key: string, value: T, sync = true) {
  cache.set(key, value);
  cleared.delete(key);
  emit(key);
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => {});
  if (sync) schedulePush(key);
}

function loadDirty() {
  dirtyLoaded ??= readItem<string[]>(DIRTY, []).then((list) => {
    list.forEach((k) => dirty.add(k));
  });
  return dirtyLoaded;
}

function saveDirty() {
  writeItem(DIRTY, [...dirty], false);
}

function markDirty(key: string) {
  if (dirty.has(key)) return;
  dirty.add(key);
  saveDirty();
}

function scheduleRetry() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (target && !userId) attachUser(target);
    else flushDirty();
  }, RETRY_MS);
}

function schedulePush(key: string) {
  if (!isSupabaseConfigured) return;
  markDirty(key);
  if (!userId) return;
  clearTimeout(pending.get(key));
  pending.set(
    key,
    setTimeout(() => {
      pending.delete(key);
      push(key);
    }, 1200),
  );
}

async function push(key: string) {
  const uid = userId;
  if (!uid) return;
  const value = await readItem<unknown>(key, undefined);
  if (uid !== userId) return;
  if (value === undefined) {
    if (dirty.delete(key)) saveDirty();
    return;
  }
  const json = JSON.stringify(value);
  if (synced.get(key) === json) {
    if (dirty.delete(key)) saveDirty();
    return;
  }
  const { error } = await supabase.from('user_data').upsert({ user_id: uid, key, value, updated_at: new Date().toISOString() });
  if (uid !== userId) return;
  if (error) return scheduleRetry();
  synced.set(key, json);
  // Yazma sürerken değer değiştiyse anahtar bekleyen kalır; yeni değer kendi zamanlayıcısıyla gider.
  if (cache.get(key) === value && dirty.delete(key)) saveDirty();
}

function flushDirty() {
  if (!userId) return;
  for (const key of [...dirty]) if (!pending.has(key)) push(key);
}

// Girişte çağrılır: hesaptaki veriyi telefona indirir, telefonda olup hesapta olmayanı ya da buluta
// gitmemiş olanı yükler. İnternet yoksa sonra tekrar dener; o sırada yapılanlar bekleyen olarak kalır.
export async function attachUser(id: string | null) {
  // Hesap kontrolü bitene kadar hiçbir şey sunucuya yazılmaz.
  userId = null;
  target = id;
  if (!id || !isSupabaseConfigured) return;
  await loadDirty();
  // Bu cihazda daha önce başka bir hesap açıldıysa onun verisi (günlük, rozetler...) bu hesaba geçmesin.
  const owner = await readItem<string | null>(OWNER, null);
  if (owner && owner !== id) await clearAccountData();
  writeItem(OWNER, id, false);
  const rows = await fetchAll<{ key: string; value: unknown }>((after) => {
    const q = supabase.from('user_data').select('key, value', after ? undefined : { count: 'exact' }).eq('user_id', id);
    return (after ? q.gt('key', after) : q).order('key').limit(PAGE_SIZE);
  });
  if (target !== id) return;
  if (!rows) return scheduleRetry();
  synced.clear();
  const remote = new Set<string>();
  for (const row of rows) {
    remote.add(row.key);
    if (LOCAL_ONLY.some((p) => row.key.startsWith(p))) continue;
    if (dirty.has(row.key) && cache.has(row.key)) {
      const merged = mergeValues(row.key, cache.get(row.key), row.value);
      writeItem(row.key, merged, false);
    } else if (dirty.has(row.key)) {
      const local = await readItem<unknown>(row.key, undefined);
      if (local === undefined) {
        dirty.delete(row.key);
        writeItem(row.key, row.value, false);
        synced.set(row.key, JSON.stringify(row.value));
      } else writeItem(row.key, mergeValues(row.key, local, row.value), false);
    } else {
      writeItem(row.key, row.value, false);
      synced.set(row.key, JSON.stringify(row.value));
    }
  }
  userId = id;
  const keys = await AsyncStorage.getAllKeys();
  for (const full of keys) {
    const key = full.slice(PREFIX.length);
    if (!full.startsWith(PREFIX) || remote.has(key) || LOCAL_ONLY.some((p) => key.startsWith(p))) continue;
    dirty.add(key);
  }
  saveDirty();
  flushDirty();
}

// Uygulama öne gelince bekleyenleri tekrar dene (internet geri gelmiş olabilir).
if (typeof AppState?.addEventListener === 'function') {
  AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    if (target && !userId) attachUser(target);
    else flushDirty();
  });
}

// Cihaza özel ayarlar hesaba yazılmaz.
const LOCAL_ONLY = ['theme', 'device:'];
// Bu cihazdaki verinin hangi hesaba ait olduğu.
const OWNER = 'device:owner';

async function clearAccountData() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX) && !LOCAL_ONLY.some((p) => k.startsWith(PREFIX + p)));
  pending.forEach((t) => clearTimeout(t));
  pending.clear();
  dirty.clear();
  synced.clear();
  saveDirty();
  await AsyncStorage.multiRemove(keys);
  for (const full of keys) {
    const key = full.slice(PREFIX.length);
    cache.delete(key);
    cleared.add(key);
    emit(key);
  }
}

// Birden çok anahtarı birlikte okuyan ekranlar için: anahtar yazılınca haber verir.
export function subscribeItem(key: string, listener: () => void) {
  const set = listeners.get(key) ?? new Set();
  set.add(listener);
  listeners.set(key, set);
  return () => {
    set.delete(listener);
  };
}

export function useStored<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(() => (cache.has(key) ? (cache.get(key) as T) : initial));
  const [loaded, setLoaded] = useState(cache.has(key));

  useEffect(() => {
    let alive = true;
    const reload = () => alive && setValue(cache.has(key) ? (cache.get(key) as T) : initial);
    readItem(key, initial).then((v) => {
      if (!alive) return;
      setValue(v);
      setLoaded(true);
    });
    const set = listeners.get(key) ?? new Set();
    set.add(reload);
    listeners.set(key, set);
    return () => {
      alive = false;
      set.delete(reload);
    };
    // initial sadece ilk değer; değişmesi yeniden yükleme gerektirmez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = (cache.has(key) ? cache.get(key) : cleared.has(key) ? initial : value) as T;
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      writeItem(key, resolved, !LOCAL_ONLY.some((p) => key.startsWith(p)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, value],
  );

  return [value, update, loaded];
}

export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysAgo(n: number, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() - n);
  return d;
}
