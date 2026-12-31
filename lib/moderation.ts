// Kullanıcıyı şikayet etme ve engelleme (mağaza şartı: kullanıcı içeriği olan uygulamalarda
// kötüye kullanan kişiyi bildirme ve engelleme yolu olmalı). Tablolar: 0002 reports/blocks,
// mesajsız profil şikayeti için 0035.
import { useCallback, useEffect, useState } from 'react';

import { isSupabaseConfigured, supabase } from './supabase';
import { userError } from '@/lib/userError';

export const REPORT_REASONS = [
  ['spam', 'Spam veya reklam'],
  ['taciz', 'Taciz veya hakaret'],
  ['uygunsuz', 'Uygunsuz içerik'],
  ['sahte', 'Sahte hesap'],
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number][0];

export function moderationError(message: string) {
  if (message.includes('duplicate key') && message.includes('reports')) return 'Bu kişiyi zaten şikayet ettin. Koç inceleyecek.';
  if (message.includes('duplicate key') && message.includes('blocks')) return null;
  return userError(message);
}

export async function reportUser(me: string, target: string, reason: ReportReason) {
  const { error } = await supabase.from('reports').insert({ reporter_id: me, reported_user_id: target, reason });
  return error ? moderationError(error.message) : null;
}

export async function setBlocked(me: string, target: string, block: boolean) {
  const { error } = block
    ? await supabase.from('blocks').insert({ blocker_id: me, blocked_id: target })
    : await supabase.from('blocks').delete().match({ blocker_id: me, blocked_id: target });
  return error ? moderationError(error.message) : null;
}

// Bu kişiyi engelledin mi? Profil ekranında düğme metni için.
export function useIsBlocked(me: string | undefined, target: string | undefined) {
  const [blocked, setState] = useState<boolean | null>(null);
  const load = useCallback(async () => {
    if (!me || !target || me === target || !isSupabaseConfigured) return setState(false);
    const { data } = await supabase.from('blocks').select('blocked_id').eq('blocker_id', me).eq('blocked_id', target).maybeSingle();
    setState(Boolean(data));
  }, [me, target]);
  useEffect(() => {
    load();
  }, [load]);
  return [blocked, setState] as const;
}

export const SUPPORT_EMAIL = 'destek@kagainz.com';

// Fotoğraf taraması (supabase/functions/moderate, 0063). Fonksiyon yoksa ya da hata verirse fotoğraf gizli kalır;
// tarama kapalıysa fonksiyona gerek yoktur ve 'skip' döner.
export type ScanResult = 'ok' | 'review' | 'blocked' | 'skip' | 'error';

export async function scanPhoto(target: { message: number } | { avatar: string } | { post: number }): Promise<ScanResult> {
  const { data, error } = await supabase.functions.invoke<{ result: ScanResult }>('moderate', { body: target });
  return error || !data ? 'error' : data.result;
}

// Küfür filtresine takılan mesajı bildirir; sunucu tekrarında susturur. Susturma süresi (dakika) ya da 0.
export async function reportProfanity(body: string) {
  const { data } = await supabase.rpc('report_profanity', { body });
  return typeof data === 'number' ? data : 0;
}
