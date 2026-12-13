// Topluluk "şimdi çevrimiçi" şeridinin saf yardımcısı (Realtime presence durumundan liste).
// Testler: lib/onlineNow.test.ts.

export type OnlineMeta = { uid: string; u: string; a?: string | null; at?: number };

// presenceState(): anahtar → o kişinin açık cihazları. Her kişi bir kez sayılır.
// Sayıya sen de dahilsin; avatar listesinde sen ve engellediklerin yok, en son gelen önde.
export function onlineUsers(state: Record<string, Partial<OnlineMeta>[]>, opts: { me?: string | null; blocked?: string[] } = {}) {
  const people: OnlineMeta[] = [];
  for (const [key, metas] of Object.entries(state)) {
    const latest = [...(metas ?? [])]
      .filter((m): m is OnlineMeta => typeof m?.u === 'string' && m.u.length > 0)
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0];
    if (latest) people.push({ ...latest, uid: key });
  }
  const others = people
    .filter((p) => p.uid !== opts.me && !(opts.blocked ?? []).includes(p.uid))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return { count: people.length, others };
}
