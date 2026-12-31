// Sohbet, profil, gönderi ve hikaye fotoğrafını yayınlanmadan tarar (OpenAI omni-moderation, ücretsiz).
// Kurulum: supabase secrets set OPENAI_API_KEY=...  ve  supabase functions deploy moderate  (JWT denetimi açık kalır),
// sonra SQL Editor'da: update public.moderation_settings set photo_scan = true;
// Fonksiyon çalışmazsa ya da OpenAI cevap vermezse fotoğraf gizli kalır.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';

// "sexual" skoru 0-1. Ban yalnız çok netse; arada kalan gizlenir. Spor fotoğrafları (üstsüz vb.) için eşik yüksek.
const BAN_AT = 0.85;
const HIDE_AT = 0.4;

type Verdict = { result: 'ok' | 'review' | 'blocked'; score: number };

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function scan(file: Blob): Promise<Verdict> {
  const url = `data:${file.type || 'image/jpeg'};base64,${encodeBase64(new Uint8Array(await file.arrayBuffer()))}`;
  const res = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}` },
    body: JSON.stringify({ model: 'omni-moderation-latest', input: [{ type: 'image_url', image_url: { url } }] }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
  const score = (await res.json()).results?.[0]?.category_scores?.sexual;
  if (typeof score !== 'number') throw new Error('OpenAI cevabında skor yok');
  return { result: score >= BAN_AT ? 'blocked' : score >= HIDE_AT ? 'review' : 'ok', score };
}

async function download(bucket: string, path: string) {
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (error) throw new Error(`${bucket}: ${error.message}`);
  return data;
}

async function checkMessage(uid: string, id: number) {
  const { data: m } = await admin.from('messages').select('user_id, image_path, scan, deleted_at').eq('id', id).maybeSingle();
  if (!m || m.user_id !== uid || m.scan !== 'pending' || !m.image_path || m.deleted_at) return { result: 'skip' };
  const v = await scan(await download('chat', m.image_path));
  // Sadece hâlâ bekleyen mesaj güncellenir: aynı mesaj iki kez işlenmez.
  const patch =
    v.result === 'ok' ? { scan: 'ok', hidden: false }
    : v.result === 'review' ? { scan: 'review' }
    : { scan: 'blocked', image_path: null, body: '—', deleted_at: new Date().toISOString() };
  const { error } = await admin.from('messages').update(patch).eq('id', id).eq('scan', 'pending');
  if (error) throw error;
  if (v.result === 'blocked') await ban(uid, v.score);
  return { result: v.result };
}

async function checkPost(uid: string, id: number) {
  const { data: p } = await admin.from('posts').select('user_id, media_path, media_type, scan').eq('id', id).maybeSingle();
  if (!p || p.user_id !== uid || p.scan !== 'pending' || p.media_type !== 'image') return { result: 'skip' };
  const v = await scan(await download('social', p.media_path));
  if (v.result === 'blocked') {
    await admin.from('posts').delete().eq('id', id).eq('scan', 'pending');
    await admin.storage.from('social').remove([p.media_path]);
    await ban(uid, v.score);
    return { result: v.result };
  }
  const patch = v.result === 'ok' ? { scan: 'ok', hidden: false } : { scan: 'review' };
  const { error } = await admin.from('posts').update(patch).eq('id', id).eq('scan', 'pending');
  if (error) throw error;
  return { result: v.result };
}

async function checkAvatar(uid: string, path: string) {
  if (!path.startsWith(`${uid}/`) || path.includes('..')) return { result: 'skip' };
  const { data: p } = await admin.from('profiles').select('avatar_url, banned_at').eq('id', uid).single();
  if (!p || p.banned_at || p.avatar_url === path) return { result: 'skip' };
  const file = await download('avatars', path);
  const v = await scan(file);
  await admin.storage.from('avatars').remove([path]);
  if (v.result === 'blocked') await ban(uid, v.score);
  if (v.result !== 'ok') return { result: v.result };
  // Taranan baytlar yeni bir adla yazılır: tarama sırasında dosya değiştirilemez.
  const next = `${uid}/s-${Date.now()}.${path.split('.').pop()}`;
  const up = await admin.storage.from('avatars').upload(next, file, { contentType: file.type });
  if (up.error) throw up.error;
  const { error } = await admin.from('profiles').update({ avatar_url: next }).eq('id', uid);
  if (error) throw error;
  if (p.avatar_url) await admin.storage.from('avatars').remove([p.avatar_url]);
  return { result: 'ok' };
}

async function ban(uid: string, score: number) {
  const { error } = await admin.rpc('ban_for_photo', { target: uid, p_score: score });
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const { data: auth } = await admin.auth.getUser(token);
  const uid = auth?.user?.id;
  if (!uid) return json({ error: 'Giriş yapılmamış.' }, 401);
  const body = (await req.json().catch(() => ({}))) as { message?: number; avatar?: string; post?: number };
  try {
    if (typeof body.message === 'number') return json(await checkMessage(uid, body.message));
    if (typeof body.post === 'number') return json(await checkPost(uid, body.post));
    if (typeof body.avatar === 'string') return json(await checkAvatar(uid, body.avatar));
    return json({ error: 'Eksik istek.' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'Fotoğraf şu an kontrol edilemedi.' }, 500);
  }
});
