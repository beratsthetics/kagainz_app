// Chat ekranının saf yardımcıları: satır listesi (tarih ayırıcı, okunmamış çizgisi, gruplama),
// @bahsetme, düzenleme süresi, ağ hatası ayrımı. Testler: lib/chat.test.ts.

// Sunucudaki edit_message ile aynı (0021).
export const EDIT_WINDOW_MIN = 15;
// Aynı kişinin bu kadar dakika içindeki ardışık mesajları tek grup görünür.
export const GROUP_GAP_MIN = 5;

export type ChatItem = { id: number; user_id: string; created_at: string };
export type Row<M> =
  | { type: 'date'; key: string; label: string }
  | { type: 'unread'; key: string }
  | { type: 'msg'; key: string; message: M; first: boolean; last: boolean };

function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function dateLabel(iso: string, now: Date, locale: string) {
  const d = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(now)) return 'Bugün';
  if (dayKey(d) === dayKey(yesterday)) return 'Dün';
  return d.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

// unreadAfter: bu id'den sonraki ilk başkasının mesajının önüne "okunmamış" çizgisi konur.
export function buildRows<M extends ChatItem>(
  messages: M[],
  opts: { me?: string; unreadAfter?: number | null; now?: Date; locale?: string },
): Row<M>[] {
  const now = opts.now ?? new Date();
  const rows: Row<M>[] = [];
  let unreadPlaced = opts.unreadAfter == null;
  messages.forEach((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || dayKey(new Date(prev.created_at)) !== dayKey(new Date(m.created_at));
    if (newDay) rows.push({ type: 'date', key: `d${m.created_at.slice(0, 10)}-${m.id}`, label: dateLabel(m.created_at, now, opts.locale ?? 'tr-TR') });
    let breakHere = newDay;
    if (!unreadPlaced && m.id > (opts.unreadAfter as number) && m.user_id !== opts.me && m.id > 0) {
      rows.push({ type: 'unread', key: 'unread' });
      unreadPlaced = true;
      breakHere = true;
    }
    const first = breakHere || !sameGroup(prev, m);
    const nextBreaks =
      !next ||
      dayKey(new Date(next.created_at)) !== dayKey(new Date(m.created_at)) ||
      (!unreadPlaced && next.id > (opts.unreadAfter as number) && next.user_id !== opts.me && next.id > 0);
    const last = nextBreaks || !sameGroup(m, next);
    rows.push({ type: 'msg', key: `m${m.id}`, message: m, first, last });
  });
  return rows;
}

function sameGroup(a: ChatItem | undefined, b: ChatItem | undefined) {
  if (!a || !b || a.user_id !== b.user_id) return false;
  return Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) <= GROUP_GAP_MIN * 60_000;
}

// Mesajı düz metin ve @bahsetme parçalarına böler (vurgulamak için). Kural lib/chatLocks.ts MENTION ile aynı.
export function splitMentions(body: string): { text: string; mention: boolean }[] {
  const parts: { text: string; mention: boolean }[] = [];
  const re = /(^|\s)(@[A-Za-z0-9._]{2,})/g;
  let at = 0;
  for (let m = re.exec(body); m; m = re.exec(body)) {
    const start = m.index + m[1].length;
    if (start > at) parts.push({ text: body.slice(at, start), mention: false });
    parts.push({ text: m[2], mention: true });
    at = start + m[2].length;
  }
  if (at < body.length) parts.push({ text: body.slice(at), mention: false });
  return parts;
}

// Yazının sonunda yazılmakta olan @kelime (öneri listesi için). Yoksa null.
export function mentionQuery(text: string): string | null {
  const m = /(^|\s)@([A-Za-z0-9._]*)$/.exec(text);
  return m ? m[2].toLowerCase() : null;
}

export function applyMention(text: string, username: string) {
  return text.replace(/@([A-Za-z0-9._]*)$/, `@${username} `);
}

export function suggestUsernames(query: string, recent: (string | null | undefined)[], self?: string | null, max = 5) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of recent) {
    if (!u || u === self || seen.has(u)) continue;
    seen.add(u);
    if (u.toLowerCase().startsWith(query)) out.push(u);
    if (out.length >= max) break;
  }
  return out;
}

export function canEdit(m: { created_at: string; audio_path?: string | null; deleted_at?: string | null }, now = Date.now()) {
  return !m.deleted_at && !m.audio_path && now - new Date(m.created_at).getTime() < EDIT_WINDOW_MIN * 60_000;
}

// Bağlantı yokken fetch'in verdiği hatalar: bu mesajlar kuyruğa alınır, diğer hatalar "gönderilemedi" olur.
export function isNetworkError(e: unknown) {
  const msg = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  return /network request failed|failed to fetch|networkerror|load failed|fetch failed|timeout|aborted/i.test(msg);
}

// Yazıyor göstergesi metni.
export function typingLabel(names: string[]) {
  if (names.length === 0) return null;
  if (names.length === 1) return { key: '@{0} yazıyor…', args: [names[0]] };
  if (names.length === 2) return { key: '@{0} ve @{1} yazıyor…', args: [names[0], names[1]] };
  return { key: '{0} kişi yazıyor…', args: [String(names.length)] };
}

export type SendStatus = 'sending' | 'queued' | 'failed' | 'sent' | 'read';
export function statusOf(m: { id: number; status?: 'sending' | 'queued' | 'failed' }, seenUpto: number): SendStatus {
  if (m.status) return m.status;
  return m.id <= seenUpto ? 'read' : 'sent';
}

// Gönderim kimliği (UUID v4 biçiminde). Güvenlik için değil, tekrar göndermede çift kaydı önlemek için.
export function newClientId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
