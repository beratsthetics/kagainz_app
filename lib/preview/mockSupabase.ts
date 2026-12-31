// Önizleme modu (EXPO_PUBLIC_PREVIEW=1): gerçek Supabase yerine bu sahte istemci kullanılır.
// Hiçbir ağ isteği yapmaz; tablolar lib/preview/fixtures.ts içindeki örnek satırlardan okunur,
// yazma işlemleri (insert/update/upsert/delete) sessizce başarılı döner.
import { PREVIEW_USER, previewTables, previewRpc } from './fixtures';

type Row = Record<string, unknown>;
type Result = { data: unknown; error: null; count: number | null; status: number };

// ?previewGuest=1: girişsiz ekranlar.
const guest = typeof location !== 'undefined' && new URLSearchParams(location.search).get('previewGuest') === '1';
const signedIn = {
  access_token: 'preview',
  refresh_token: 'preview',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: PREVIEW_USER,
};
const session = guest ? null : signedIn;

function get(row: Row, col: string) {
  // "profiles.username" gibi iç içe sütunlar için basit erişim.
  return col.split('.').reduce<unknown>((v, k) => (v && typeof v === 'object' ? (v as Row)[k] : undefined), row);
}

function query(table: string) {
  let rows: Row[] = [...(previewTables()[table] ?? [])];
  let mode: 'many' | 'single' | 'maybe' = 'many';
  let write = false;
  let head = false;
  let limit: number | null = null;

  const filter = (fn: (r: Row) => boolean) => {
    rows = rows.filter((r) => {
      try {
        return fn(r);
      } catch {
        return true;
      }
    });
  };
  const has = (r: Row, col: string) => get(r, col) !== undefined;

  const result = (): Result => {
    if (write) return { data: mode === 'many' ? [] : null, error: null, count: null, status: 200 };
    const list = limit == null ? rows : rows.slice(0, limit);
    if (head) return { data: null, error: null, count: rows.length, status: 200 };
    if (mode !== 'many') return { data: list[0] ?? null, error: null, count: null, status: 200 };
    return { data: list, error: null, count: rows.length, status: 200 };
  };

  const builder: Record<string, unknown> = {};
  const chain = new Proxy(builder, {
    get(_t, prop: string) {
      if (prop === 'then') return (ok: (r: Result) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(result()).then(ok, bad);
      if (prop === 'catch' || prop === 'finally') return (fn: () => unknown) => Promise.resolve(result())[prop as 'finally'](fn);
      return (...args: unknown[]) => {
        const [a, b] = args as [string, unknown];
        switch (prop) {
          case 'select':
            if ((args[1] as { head?: boolean } | undefined)?.head) head = true;
            break;
          case 'insert':
          case 'update':
          case 'upsert':
          case 'delete':
            write = true;
            break;
          case 'eq':
            filter((r) => !has(r, a) || get(r, a) === b);
            break;
          case 'neq':
            filter((r) => !has(r, a) || get(r, a) !== b);
            break;
          case 'in':
            filter((r) => !has(r, a) || (b as unknown[]).includes(get(r, a)));
            break;
          case 'is':
            filter((r) => !has(r, a) || get(r, a) === b);
            break;
          case 'order': {
            const asc = (args[1] as { ascending?: boolean } | undefined)?.ascending ?? true;
            rows = [...rows].sort((x, y) => {
              const vx = get(x, a) as string | number;
              const vy = get(y, a) as string | number;
              if (vx === vy || vx == null || vy == null) return 0;
              return (vx > vy ? 1 : -1) * (asc ? 1 : -1);
            });
            break;
          }
          case 'limit':
            limit = Number(a);
            break;
          case 'range':
            rows = rows.slice(Number(a), Number(b) + 1);
            break;
          case 'single':
            mode = 'single';
            break;
          case 'maybeSingle':
            mode = 'maybe';
            break;
        }
        return chain;
      };
    },
  });
  return chain;
}

function channel() {
  const ch: Record<string, unknown> = {
    on: () => ch,
    subscribe: (cb?: (status: string) => void) => {
      setTimeout(() => cb?.('SUBSCRIBED'), 0);
      return ch;
    },
    unsubscribe: async () => 'ok',
    send: async () => 'ok',
    track: async () => 'ok',
    untrack: async () => 'ok',
    presenceState: () => ({}),
  };
  return ch;
}

const ok = async () => ({ data: { session, user: PREVIEW_USER }, error: null });

// Örnek fotoğraf: yerel çizilmiş silüet (ağ isteği yok). Yoldaki "preview-<n>-<poz>" sırası
// silüetin genişliğini belirler, böylece önce / sonra farkı görünür.
function samplePhoto(path: string) {
  const m = /preview-(\d+)-(\w+)/.exec(path);
  const step = m ? Number(m[1]) : 0;
  const pose = m?.[2] ?? 'front';
  const w = 74 - step * 7; // gövde genişliği
  const side = pose === 'side';
  const body = side ? w * 0.62 : w;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 300 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3442"/><stop offset="1" stop-color="#151a22"/></linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9a58a"/><stop offset=".5" stop-color="#e2c1a6"/><stop offset="1" stop-color="#b48f74"/></linearGradient></defs>
<rect width="300" height="400" fill="url(#g)"/>
<circle cx="150" cy="70" r="26" fill="url(#s)"/>
<rect x="${150 - 9}" y="92" width="18" height="16" fill="url(#s)"/>
<path d="M${150 - body} 112 Q150 98 ${150 + body} 112 L${150 + body * 0.82} 250 Q150 262 ${150 - body * 0.82} 250 Z" fill="url(#s)"/>
${side ? '' : `<rect x="${150 - body - 22}" y="116" width="20" height="120" rx="10" fill="url(#s)"/><rect x="${150 + body + 2}" y="116" width="20" height="120" rx="10" fill="url(#s)"/>`}
<rect x="${150 - body * 0.8}" y="238" width="${body * 1.6}" height="40" rx="6" fill="#1d2633"/>
<rect x="${150 - body * 0.72}" y="276" width="${body * 0.62}" height="110" rx="14" fill="url(#s)"/><rect x="${150 + body * 0.1}" y="276" width="${body * 0.62}" height="110" rx="14" fill="url(#s)"/>
<text x="150" y="392" fill="#ffffff66" font-family="sans-serif" font-size="11" text-anchor="middle">örnek fotoğraf</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
// Gönderi ve hikaye örnekleri: salon sahnesi (bar, plakalar), dört farklı renk tonu.
function sampleScene(path: string) {
  const n = Number(/social-sample-(\d+)/.exec(path)?.[1] ?? 0) % 4;
  const [a, b, plate] = [
    ['#1e3a5f', '#0b1422', '#3B82F6'],
    ['#134e4a', '#071816', '#2DD4BF'],
    ['#4a3412', '#160f05', '#FBBF24'],
    ['#2b2f36', '#0d0f12', '#A9AAB2'],
  ][n];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1000" viewBox="0 0 300 500">
<defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
<radialGradient id="l" cx="0.5" cy="0.15" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.18"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
<rect width="300" height="500" fill="url(#g)"/><rect width="300" height="500" fill="url(#l)"/>
<rect x="0" y="370" width="300" height="130" fill="#000" opacity="0.35"/>
<rect x="30" y="300" width="240" height="8" rx="4" fill="#c9ccd3"/>
<rect x="44" y="262" width="22" height="84" rx="5" fill="${plate}"/><rect x="70" y="272" width="14" height="64" rx="4" fill="${plate}" opacity="0.8"/>
<rect x="234" y="262" width="22" height="84" rx="5" fill="${plate}"/><rect x="216" y="272" width="14" height="64" rx="4" fill="${plate}" opacity="0.8"/>
<circle cx="150" cy="150" r="34" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="10"/>
<text x="150" y="236" fill="#ffffff55" font-family="sans-serif" font-size="11" text-anchor="middle">örnek fotoğraf</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
const photoUrl = (path: string) => (path.startsWith('http') ? path : path.startsWith('social-sample') ? sampleScene(path) : samplePhoto(path));

const bucket = () => ({
  list: async () => ({ data: [], error: null }),
  upload: async () => ({ data: { path: 'preview' }, error: null }),
  remove: async () => ({ data: [], error: null }),
  download: async () => ({ data: null, error: null }),
  getPublicUrl: (path: string) => ({ data: { publicUrl: photoUrl(path) } }),
  createSignedUrl: async (path: string) => ({ data: { signedUrl: photoUrl(path) }, error: null }),
  createSignedUrls: async (paths: string[]) => ({
    data: paths.map((p) => ({ path: p, signedUrl: photoUrl(p), error: null })),
    error: null,
  }),
});

export const mockSupabase = {
  from: (table: string) => query(table),
  rpc: async (name: string, args?: Record<string, unknown>) => ({ data: previewRpc(name, args), error: null }),
  channel,
  removeChannel: async () => 'ok',
  removeAllChannels: async () => [],
  getChannels: () => [],
  functions: { invoke: async () => ({ data: null, error: null }) },
  storage: { from: bucket },
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: PREVIEW_USER }, error: null }),
    onAuthStateChange: (cb: (event: string, s: typeof session) => void) => {
      setTimeout(() => cb('INITIAL_SESSION', session), 0);
      return { data: { subscription: { unsubscribe() {} } } };
    },
    refreshSession: ok,
    signInWithPassword: ok,
    signUp: ok,
    signInWithOtp: ok,
    verifyOtp: ok,
    signInWithOAuth: async () => ({ data: { url: null, provider: 'google' }, error: null }),
    signInWithIdToken: ok,
    exchangeCodeForSession: ok,
    updateUser: ok,
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    signOut: async () => ({ error: null }),
  },
};
