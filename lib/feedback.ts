// Geri bildirim: üye (ya da web önizlemesini deneyen ziyaretçi) öneri, hata ya da şikayet yazar.
// Sunucuda send_feedback (SQL 0071) kaydeder ve koça bildirim düşer; yönetim Panel > Geri bildirimler'de okur.
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { isDemo } from './demo';
import { supabase } from './supabase';

export type FeedbackKind = 'oneri' | 'hata' | 'sikayet';
export type FeedbackStatus = 'yeni' | 'okundu' | 'cozuldu';

export const FEEDBACK_KINDS: { id: FeedbackKind; label: string; sub: string }[] = [
  { id: 'oneri', label: 'Öneri', sub: 'Eklenmesini ya da değişmesini istediğin bir şey' },
  { id: 'hata', label: 'Hata', sub: 'Çalışmayan ya da yanlış görünen bir şey' },
  { id: 'sikayet', label: 'Şikayet', sub: 'Hoşuna gitmeyen ya da seni rahatsız eden bir şey' },
];

// İsteğe bağlı: yazılanın uygulamanın hangi bölümüyle ilgili olduğu.
export const FEEDBACK_AREAS = [
  'Bugün',
  'Beslenme',
  'Antrenman',
  'İlerleme',
  'Topluluk',
  'Profil',
  'Paketler',
  'Genel',
] as const;

export const FEEDBACK_MAX = 1000;

export const kindLabel = (k: string) => FEEDBACK_KINDS.find((x) => x.id === k)?.label ?? k;

// Web önizlemesi sahte verilerle çalışır; geri bildirim ise gerçekten yönetime ulaşmalı.
// Bu yüzden önizlemede yalnız bu gönderim için oturumsuz gerçek bir istemci kullanılır.
let demoClient: ReturnType<typeof createClient> | null = null;
function client() {
  if (!isDemo) return supabase;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  if (!url || !key) return null;
  demoClient ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return demoClient;
}

export async function sendFeedback(input: {
  kind: FeedbackKind;
  message: string;
  area?: string | null;
  contact?: string | null;
}) {
  const c = client();
  if (!c) return { error: 'Şu an gönderilemiyor.' };
  const { error } = await c.rpc('send_feedback', {
    p_kind: input.kind,
    p_message: input.message.trim().slice(0, FEEDBACK_MAX),
    p_contact: input.contact?.trim() || null,
    p_screen: input.area ?? null,
    p_platform: Platform.OS,
    p_app_version: Constants.expoConfig?.version ?? null,
  });
  return { error: error?.message ?? null };
}
