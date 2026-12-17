// RevenueCat webhook'u: mağazadaki abonelik değişince üyenin mağaza paketini sunucuda yazar.
// Telefondan gelen hiçbir beyana güvenmez: olaydaki kullanıcı için güncel durumu RevenueCat API'sinden okur.
// Kurulum (README): supabase functions deploy revenuecat --no-verify-jwt
//   supabase secrets set REVENUECAT_WEBHOOK_AUTH=<uzun rastgele değer> REVENUECAT_SECRET_KEY=<sk_...>
//   RevenueCat > Integrations > Webhooks: URL bu fonksiyon, Authorization başlığı REVENUECAT_WEBHOOK_AUTH.
// Uygulama da satın almadan hemen sonra kendi oturumuyla çağırır ({ sync: true }); o zaman yalnız
// oturumdaki üyenin paketi RevenueCat'ten okunup yazılır, böylece webhook gecikse de paket hemen açılır.
// RevenueCat'te entitlement kimlikleri: pro, plus, max.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Tier = 'free' | 'pro' | 'plus' | 'max';
type Entitlement = { expires_date: string | null; grace_period_expires_date?: string | null };
type Event = {
  id?: string;
  type?: string;
  product_id?: string;
  period_type?: string;
  store?: string;
  environment?: string;
  price?: number | null;
  price_in_purchased_currency?: number | null;
  currency?: string | null;
  event_timestamp_ms?: number;
  is_trial_conversion?: boolean;
  app_user_id?: string; original_app_user_id?: string; aliases?: string[]; transferred_from?: string[]; transferred_to?: string[] };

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

// Mağaza paketini yazar. Geçerli paket (profiles.tier), mağaza paketi ile koçun elle verdiği paketten
// yüksek olanıdır (0045); böylece mağaza olayı koçun verdiği paketi geri almaz.
// onlyUpgrade: uygulamadan gelen istekte mağaza paketi yalnız yükseltilir (düşürme webhook ile olur).
async function sync(userId: string, onlyUpgrade = false): Promise<Tier> {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${SECRET}` },
  });
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  const body = (await res.json()) as { subscriber?: { entitlements?: Record<string, Entitlement> } };
  const tier = activeTier(body.subscriber?.entitlements ?? {});
  const { data, error } = await admin.rpc('apply_store_tier', { target: userId, new_tier: tier, only_upgrade: onlyUpgrade });
  if (!error) return (data as Tier | null) ?? tier;
  // 0045 henüz çalıştırılmadıysa eski davranış: paket doğrudan yazılır.
  if (error.code !== 'PGRST202') throw error;
  if (onlyUpgrade) {
    const { data: p } = await admin.from('profiles').select('tier').eq('id', userId).maybeSingle();
    const rank = (t: string) => ['free', 'pro', 'plus', 'max'].indexOf(t);
    const current = (p?.tier ?? 'free') as Tier;
    if (rank(tier) <= rank(current)) return current;
  }
  const { error: updateError } = await admin.from('profiles').update({ tier }).eq('id', userId);
  if (updateError) throw updateError;
  return tier;
}

// Panel > Gelir için olayı saklar. Aynı olay (RevenueCat yeniden denese de) bir kez yazılır.
// Kullanıcı bizde yoksa (silinmiş hesap) olay kullanıcısız saklanır.
async function record(e: Event) {
  if (!e.id || !e.type) return;
  const uid = [e.app_user_id, e.original_app_user_id].find((id) => !!id && UUID.test(id)) ?? null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const row = {
    event_id: String(e.id).slice(0, 100),
    user_id: uid,
    type: String(e.type).slice(0, 40),
    product_id: e.product_id?.slice(0, 100) ?? null,
    period_type: e.period_type?.slice(0, 20) ?? null,
    store: e.store?.slice(0, 30) ?? null,
    environment: e.environment?.slice(0, 20) ?? null,
    price: num(e.price_in_purchased_currency),
    currency: e.currency?.slice(0, 3) ?? null,
    price_usd: num(e.price),
    trial_conversion: e.is_trial_conversion === true,
    at: new Date(num(e.event_timestamp_ms) ?? Date.now()).toISOString(),
  };
  let { error } = await admin.from('revenue_events').upsert(row, { onConflict: 'event_id', ignoreDuplicates: true });
  if (error?.code === '23503') ({ error } = await admin.from('revenue_events').upsert({ ...row, user_id: null }, { onConflict: 'event_id', ignoreDuplicates: true }));
  if (error) throw error;
}

Deno.serve(async (req) => {
  if (!AUTH || !SECRET) return new Response('ayarlanmamış', { status: 500 });
  const auth = req.headers.get('Authorization') ?? '';
  if (auth !== AUTH) {
    // Uygulamadan gelen istek: yalnız oturum sahibinin kendi paketi yenilenir.
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const { data } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!data.user) return new Response('yetkisiz', { status: 401 });
    try {
      const tier = await sync(data.user.id, true);
      return new Response(JSON.stringify({ tier }), { headers: { 'Content-Type': 'application/json' } });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err) }), { status: 502, headers: { 'Content-Type': 'application/json' } });
    }
  }
  const payload = (await req.json().catch(() => null)) as { event?: Event } | null;
  const e = payload?.event;
  if (!e) return new Response('olay yok', { status: 400 });

  // Aktarım (TRANSFER) olaylarında iki taraf da yeniden hesaplanır. Anonim RevenueCat kimlikleri atlanır.
  const ids = new Set(
    [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? []), ...(e.transferred_from ?? []), ...(e.transferred_to ?? [])]
      .filter((id): id is string => !!id && UUID.test(id)),
  );
  try {
    await record(e);
    for (const id of ids) await sync(id);
  } catch (err) {
    // 5xx döndüğünde RevenueCat olayı birkaç kez yeniden dener.
    return new Response(String(err), { status: 500 });
  }
  return new Response('ok', { status: 200 });
});
