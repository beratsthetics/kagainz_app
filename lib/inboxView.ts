// Bildirim kutusunun saf yardımcıları. Testler: lib/inbox.test.ts.
export type InboxItem = {
  id: number;
  title: string;
  body: string;
  data: { route?: unknown; kind?: unknown; b?: unknown } | null;
  created_at: string;
  read_at: string | null;
};
export type InboxKind = 'duel' | 'league' | 'season' | 'coach' | 'chat' | 'social' | 'news';

// Türü: önce sunucunun yazdığı kind, yoksa gideceği ekran.
export function inboxKind(n: Pick<InboxItem, 'data'>): InboxKind {
  if (n.data?.kind === 'broadcast') return 'news';
  if (n.data?.kind === 'season') return 'season';
  const first = String(n.data?.route ?? '').split(/[/?]/)[1] ?? '';
  if (first === 'duel') return 'duel';
  if (first === 'league') return 'league';
  if (first === 'season' || first === 'prize') return 'season';
  if (first === 'checkin' || first === 'form-check' || first === 'coach' || first === 'dm') return 'coach';
  if (first === 'chat' || first === 'community') return 'chat';
  if (first === 'u' || first === 'invite' || first === 'friends') return 'social';
  return 'news';
}

export function badgeCount(n: number): string | null {
  return n <= 0 ? null : n > 9 ? '9+' : String(n);
}

// Hâlâ açık düello daveti yukarıda düğmeleriyle durur; aynı davet listede ikinci kez görünmez.
export function withoutOpenInvites<T extends Pick<InboxItem, 'data'>>(items: T[], openCodes: string[]): T[] {
  return items.filter((n) => !(n.data?.kind === 'duel_invite' && openCodes.includes(String(n.data?.route ?? '').replace('/duel/', ''))));
}
