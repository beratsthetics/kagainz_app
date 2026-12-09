// RevenueCat webhook'u: mağazadaki abonelik değişince üyenin paketini (profiles.tier) sunucuda yazar.
// Telefondan gelen hiçbir beyana güvenmez: olaydaki kullanıcı için güncel durumu RevenueCat API'sinden okur.
// Kurulum (README): supabase functions deploy revenuecat --no-verify-jwt
//   supabase secrets set REVENUECAT_WEBHOOK_AUTH=<uzun rastgele değer> REVENUECAT_SECRET_KEY=<sk_...>
//   RevenueCat > Integrations > Webhooks: URL bu fonksiyon, Authorization başlığı REVENUECAT_WEBHOOK_AUTH.
// RevenueCat'te entitlement kimlikleri: pro, plus, max.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Tier = 'free' | 'pro' | 'plus' | 'max';
type Entitlement = { expires_date: string | null; grace_period_expires_date?: string | null };
type Event = { app_user_id?: string; original_app_user_id?: string; aliases?: string[]; transferred_from?: string[]; transferred_to?: string[] };

const ORDER: Tier[] = ['max', 'plus', 'pro'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const AUTH = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
const SECRET = Deno.env.get('REVENUECAT_SECRET_KEY');

// Süresi dolmamış (ya da ödeme sorunu ek süresindeki) en yüksek paket.
export function activeTier(entitlements: Record<string, Entitlement>, now = Date.now()): Tier {
  const active = (e?: Entitlement) => {
    if (!e) return false;
    const until = [e.expires_date, e.grace_period_expires_date].filter(Boolean).map((d) => Date.parse(d!));
    return e.expires_date === null || until.some((t) => t > now);
  };
  return ORDER.find((t) => active(entitlements[t])) ?? 'free';
}

async function sync(userId: string) {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${SECRET}` },
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  const body = (await res.json()) as { subscriber?: { entitlements?: Record<string, Entitlement> } };
  const tier = activeTier(body.subscriber?.entitlements ?? {});
  const { error } = await admin.from('profiles').update({ tier }).eq('id', userId);
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (!AUTH || !SECRET) return new Response('ayarlanmamış', { status: 500 });
  if (req.headers.get('Authorization') !== AUTH) return new Response('yetkisiz', { status: 401 });
  const payload = (await req.json().catch(() => null)) as { event?: Event } | null;
  const e = payload?.event;
  if (!e) return new Response('olay yok', { status: 400 });

  // Aktarım (TRANSFER) olaylarında iki taraf da yeniden hesaplanır. Anonim RevenueCat kimlikleri atlanır.
  const ids = new Set(
    [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? []), ...(e.transferred_from ?? []), ...(e.transferred_to ?? [])]
      .filter((id): id is string => !!id && UUID.test(id)),
  );
  try {
    for (const id of ids) await sync(id);
  } catch (err) {
    // 5xx döndüğünde RevenueCat olayı birkaç kez yeniden dener.
    return new Response(String(err), { status: 500 });
  }
  return new Response('ok', { status: 200 });
});
