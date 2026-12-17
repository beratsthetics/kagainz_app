import { useCallback, useEffect, useState } from 'react';

import { uploadBase64 } from './media';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Tier } from './tiers';
import { locale } from './i18n';

// Aylık check-in: kilo, ölçüler (cm), en fazla 3 fotoğraf ve not. yalnız Max, ayda bir kayıt (week_start kaydın haftasıdır).
export type Measure = 'waist' | 'chest' | 'hip' | 'arm' | 'thigh';

export type Checkin = {
  id: string;
  user_id: string;
  week_start: string;
  weight: number | null;
  photos: string[];
  note: string | null;
  coach_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  profiles?: { username: string | null; tier: Tier; avatar_url?: string | null } | null;
} & Record<Measure, number | null>;

export const MEASURES: { key: Measure; label: string }[] = [
  { key: 'waist', label: 'Bel' },
  { key: 'chest', label: 'Göğüs' },
  { key: 'hip', label: 'Kalça' },
  { key: 'arm', label: 'Kol' },
  { key: 'thigh', label: 'Bacak' },
];

export const CHECKIN_SELECT = '*, profiles:profiles!checkins_user_id_fkey(*)';

// Uygulamadaki hafta başlangıcı (yerel saat, pazartesi) "2026-10-19" biçiminde.
export function thisWeekKey(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Max ayda bir check-in yapar: kayıt bu takvim ayında mı girildi (yerel saat)?
export function inSameMonth(iso: string, now = new Date()) {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export function monthTitle(now = new Date()) {
  return now.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
}

// Check-in artık aylık: başlık kaydın ayıdır ("Aralık 2026"). Eski haftalık kayıtlar da ayıyla görünür.
export function weekTitle(weekStart: string) {
  return monthTitle(new Date(`${weekStart}T12:00:00`));
}

// Kaydın başlığı girildiği aydır: ayın ilk günleri bir önceki ayın haftasına düşse de
// (ör. 1 Ocak cuma -> hafta 28 Aralık) kayıt kendi ayıyla görünür.
export function checkinTitle(c: Pick<Checkin, 'created_at'>) {
  return monthTitle(new Date(c.created_at));
}

// "72,5" ya da "72.5" -> 72.5; boş ya da geçersizse null.
export function parseNum(text: string): number | null {
  const n = Number(text.replace(',', '.').trim());
  return text.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
}

export function fmt(n: number | null | undefined) {
  return n == null ? '–' : n.toLocaleString(locale(), { maximumFractionDigits: 1 });
}

export function serverError(message: string) {
  if (message.includes('checkins') && (message.includes('does not exist') || message.includes('schema cache'))) {
    return "Sunucu güncel değil: 0008 SQL dosyasını Supabase'de çalıştır.";
  }
  if (message.includes('row-level security')) return 'Check-in yalnız Max\'ta, ayda bir yapılır.';
  return message;
}

export function useMyCheckins(userId: string | undefined) {
  const [items, setItems] = useState<Checkin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) return setItems([]);
    setError(null);
    const { data, error: err } = await supabase.from('checkins').select('*').eq('user_id', userId).order('week_start', { ascending: false }).limit(104);
    if (err) setError(serverError(err.message));
    setItems((data ?? []) as Checkin[]);
  }, [userId]);
  useEffect(() => {
    load();
  }, [load]);
  return { items, error, reload: load };
}

export async function uploadCheckinPhoto(userId: string, base64: string, mime: string | undefined) {
  const type = mime === 'image/png' || mime === 'image/webp' ? mime : 'image/jpeg';
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${type.split('/')[1].replace('jpeg', 'jpg')}`;
  return uploadBase64('checkins', path, base64, type);
}

export async function removeCheckinPhotos(paths: string[]) {
  if (paths.length) await supabase.storage.from('checkins').remove(paths);
}
