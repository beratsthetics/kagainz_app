// Hesap silme: üyenin tüm dosyalarını (profil fotoğrafı, check-in fotoğrafları, form videoları, sohbet dosyaları)
// sunucuda siler, sonra hesabı siler. Uygulama kapansa ya da bağlantı kopsa bile dosya geride kalmaz.
// Kurulum: npx supabase functions deploy delete-account   (JWT denetimi açık kalır; --no-verify-jwt kullanma)
// Çağıran yalnızca kendi hesabını silebilir: kullanıcı, isteğin Authorization başlığındaki oturumdan okunur.
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const PAGE = 1000;

// Bir klasördeki bütün dosyaların yolunu alt klasörlerle birlikte toplar.
async function collect(bucket: string, prefix: string, out: string[]) {
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: PAGE, offset });
    if (error) throw new Error(`${bucket}: ${error.message}`);
    for (const item of data ?? []) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) await collect(bucket, path, out);
      else out.push(path);
    }
    if (!data || data.length < PAGE) return;
  }
}

async function removeAll(bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
    if (error) throw new Error(`${bucket}: ${error.message}`);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Yalnızca POST.' }, 405);
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Giriş yapılmamış.' }, 401);
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  const uid = auth?.user?.id;
  if (authError || !uid) return json({ error: 'Giriş yapılmamış.' }, 401);

  try {
    for (const bucket of ['avatars', 'checkins', 'form-checks', 'social']) {
      const paths: string[] = [];
      await collect(bucket, uid, paths);
      await removeAll(bucket, paths);
    }
    // Sohbet dosyaları oda/kullanıcı/dosya diye durur.
    const { data: rooms, error } = await admin.storage.from('chat').list('', { limit: PAGE });
    if (error) throw new Error(`chat: ${error.message}`);
    for (const room of rooms ?? []) {
      if (room.id !== null) continue;
      const paths: string[] = [];
      await collect('chat', `${room.name}/${uid}`, paths);
      await removeAll('chat', paths);
    }
  } catch (e) {
    return json({ error: `Dosyalar silinemedi, hesap silinmedi: ${(e as Error).message}` }, 500);
  }

  const { error: delError } = await admin.auth.admin.deleteUser(uid);
  if (delError) return json({ error: delError.message }, 500);
  return json({ ok: true });
});
