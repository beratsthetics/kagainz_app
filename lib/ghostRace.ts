// Hayalet modu: antrenmanda geçen seferki kendinle ya da bir arkadaşınla set set yarış.
// Karşılaştırma adil olsun diye sadece iki tarafta da olan hareketler sayılır ve
// her harekette senin bitirdiğin set sayısı kadar hayalet seti alınır.

export type GhostSet = { kg: number; reps: number };
export type GhostExercise = { id: string; sets: GhostSet[] };
type LiveSet = { kg: number | null; reps: number | null; done: boolean; type?: string };
type LiveExercise = { exerciseId: string; sets: LiveSet[] };
type PastSession = { title: string; endedAt?: string; exercises: LiveExercise[] };

export type Race = { me: number; ghost: number; ghostTotal: number; shared: number };

const vol = (s: GhostSet) => s.kg * s.reps;
const working = (s: LiveSet) => s.done && s.type !== 'warmup' && (s.reps ?? 0) > 0;

// Biten çalışma setlerini hayalet biçimine çevirir (sunucuya da bu biçimde gider).
export function toGhost(exercises: LiveExercise[]): GhostExercise[] {
  return exercises
    .map((e) => ({ id: e.exerciseId, sets: e.sets.filter(working).map((s) => ({ kg: s.kg ?? 0, reps: s.reps ?? 0 })) }))
    .filter((e) => e.sets.length > 0);
}

export function ghostRace(live: LiveExercise[], ghost: GhostExercise[]): Race {
  const byId = new Map(ghost.map((g) => [g.id, g.sets]));
  const seen = new Set<string>();
  let me = 0;
  let gh = 0;
  let ghostTotal = 0;
  for (const e of live) {
    const g = byId.get(e.exerciseId);
    if (!g || seen.has(e.exerciseId)) continue;
    seen.add(e.exerciseId);
    const mine = e.sets.filter(working).map((s) => ({ kg: s.kg ?? 0, reps: s.reps ?? 0 }));
    me += mine.reduce((n, s) => n + vol(s), 0);
    gh += g.slice(0, mine.length).reduce((n, s) => n + vol(s), 0);
    ghostTotal += g.reduce((n, s) => n + vol(s), 0);
  }
  return { me, ghost: gh, ghostTotal, shared: seen.size };
}

// Kendi hayaletin: aynı adlı son antrenman; yoksa en çok ortak hareketi olan son antrenman.
export function pickSelfGhost(history: PastSession[], active: { title: string; exercises: LiveExercise[] }): PastSession | null {
  const done = history.filter((h) => h.endedAt && toGhost(h.exercises).length > 0);
  for (let i = done.length - 1; i >= 0; i--) if (done[i].title === active.title) return done[i];
  const ids = new Set(active.exercises.map((e) => e.exerciseId));
  let best: PastSession | null = null;
  let bestShared = 0;
  for (let i = done.length - 1; i >= 0; i--) {
    const shared = new Set(done[i].exercises.map((e) => e.exerciseId).filter((id) => ids.has(id))).size;
    if (shared > bestShared) {
      best = done[i];
      bestShared = shared;
    }
  }
  return best;
}
