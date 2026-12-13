// Önizleme modu (EXPO_PUBLIC_PREVIEW=1): gerçek Supabase yerine bu sahte istemci kullanılır.
// Hiçbir ağ isteği yapmaz; tablolar lib/preview/fixtures.ts içindeki örnek satırlardan okunur,
// yazma işlemleri (insert/update/upsert/delete) sessizce başarılı döner.
import { PREVIEW_USER, previewTables, previewRpc } from './fixtures';

type Row = Record<string, unknown>;
type Result = { data: unknown; error: null; count: number | null; status: number };

const session = {
  access_token: 'preview',
  refresh_token: 'preview',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: PREVIEW_USER,
};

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

const bucket = () => ({
  list: async () => ({ data: [], error: null }),
  upload: async () => ({ data: { path: 'preview' }, error: null }),
  remove: async () => ({ data: [], error: null }),
  download: async () => ({ data: null, error: null }),
  getPublicUrl: (path: string) => ({ data: { publicUrl: path.startsWith('http') ? path : `https://picsum.photos/seed/${encodeURIComponent(path)}/600/600` } }),
  createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://picsum.photos/seed/${encodeURIComponent(path)}/600/600` }, error: null }),
  createSignedUrls: async (paths: string[]) => ({
    data: paths.map((p) => ({ path: p, signedUrl: `https://picsum.photos/seed/${encodeURIComponent(p)}/600/600`, error: null })),
    error: null,
  }),
});

export const mockSupabase = {
  from: (table: string) => query(table),
  rpc: async (name: string) => ({ data: previewRpc(name), error: null }),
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
