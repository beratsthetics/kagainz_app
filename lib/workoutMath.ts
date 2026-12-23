// Antrenman kaydının saf hesapları: set türü, 1RM, rekor, ilerleme önerisi, geçen seferle karşılaştırma.
// Ekran ve depolama yok; lib/workouts.tsx kullanır, lib/workoutMath.test.ts sınar.
import type { Equipment, Pattern } from './exercises';

// type yoksa normal set. Isınma setleri hacme, rekora ve ilerleme önerisine sayılmaz.
export type SetType = 'warmup' | 'drop' | 'failure';
export type SetLog = { kg: number | null; reps: number | null; done: boolean; type?: SetType; rpe?: number };
// superset: bu hareket bir sonrakiyle süperset; aralarında dinlenme sayacı başlamaz.
export type ExerciseLog = { exerciseId: string; target?: { sets: number; reps: string }; sets: SetLog[]; superset?: boolean };
// prev: rekordan önceki en iyi set (eski kayıtlarda yok). reps: aynı kiloda (ya da vücut ağırlığıyla) daha çok tekrar / saniye.
export type PR = { exerciseId: string; kg: number; reps: number; e1rm: number; kind: 'weight' | 'e1rm' | 'reps'; prev?: { kg: number; reps: number } };
export type Record_ = { kg: number; reps: number; e1rm: number; at: string };
export type Records = Record<string, Record_>;

// load: kilo × tekrar. body: vücut ağırlığı, kilo isteğe bağlı ek yük. time: süre (reps alanı saniyedir).
export type SetKind = 'load' | 'body' | 'time';
export function setKind(ex?: { equipment: Equipment; pattern: Pattern } | null): SetKind {
  if (ex?.pattern === 'plank') return 'time';
  return ex?.equipment === 'Vücut ağırlığı' ? 'body' : 'load';
}

export const isWorking = (s: SetLog) => s.type !== 'warmup';

// Tahmini 1 tekrar maksimum (Epley).
export function e1rm(kg: number, reps: number) {
  if (!kg || !reps) return 0;
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10;
}

type WithSets = { exercises: ExerciseLog[] };
export function sessionVolume(s: WithSets) {
  return s.exercises.reduce(
    (n, e) => n + e.sets.reduce((m, set) => m + (set.done && isWorking(set) ? (set.kg ?? 0) * (set.reps ?? 0) : 0), 0),
    0,
  );
}
export function doneSets(s: WithSets) {
  return s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
}

type Best = { heaviest: SetLog; strongest: SetLog; bestE: number };
// Hareketin en ağır seti (aynı kiloda en çok tekrar) ve tahmini 1RM'si en yüksek seti.
export function bestSets(sets: SetLog[]): Best | null {
  const work = sets.filter((s) => s.done && isWorking(s) && s.kg != null && s.reps != null && s.reps > 0);
  if (!work.length) return null;
  const heaviest = work.reduce((b, s) => (s.kg! > b.kg! || (s.kg === b.kg && s.reps! > b.reps!) ? s : b));
  const strongest = work.reduce((b, s) => (e1rm(s.kg!, s.reps!) > e1rm(b.kg!, b.reps!) ? s : b));
  return { heaviest, strongest, bestE: e1rm(strongest.kg!, strongest.reps!) };
}

// Biten antrenmanın rekorları ve güncel rekor tablosu. İlk kayıt rekor sayılmaz; önceki en iyiyi geçmek gerekir.
export function applyRecords(exercises: ExerciseLog[], records: Records, at: string): { prs: PR[]; records: Records } {
  const prs: PR[] = [];
  const next = { ...records };
  for (const e of exercises) {
    const b = bestSets(e.sets);
    if (!b) continue;
    const { heaviest: h, strongest: s, bestE } = b;
    const old = next[e.exerciseId];
    const prev = old && { kg: old.kg, reps: old.reps };
    if (old) {
      const set = { exerciseId: e.exerciseId, prev };
      if (h.kg! > old.kg) prs.push({ ...set, kg: h.kg!, reps: h.reps!, e1rm: e1rm(h.kg!, h.reps!), kind: 'weight' });
      else if (h.kg === old.kg && h.reps! > old.reps) prs.push({ ...set, kg: h.kg!, reps: h.reps!, e1rm: e1rm(h.kg!, h.reps!), kind: 'reps' });
      else if (bestE > old.e1rm) prs.push({ ...set, kg: s.kg!, reps: s.reps!, e1rm: bestE, kind: 'e1rm' });
    }
    const heavier = !old || h.kg! > old.kg;
    // Tarih sadece rekor ilerleyince değişir; "Son rekorlar" son çalışılanı değil son kırılanı gösterir.
    const improved = heavier || bestE > old.e1rm || (h.kg === old.kg && h.reps! > old.reps);
    next[e.exerciseId] = {
      kg: heavier ? h.kg! : old.kg,
      // Aynı kiloda daha az tekrar yapılınca eski (daha iyi) tekrar korunur.
      reps: heavier ? h.reps! : h.kg === old.kg ? Math.max(old.reps, h.reps!) : old.reps,
      e1rm: Math.max(old?.e1rm ?? 0, bestE),
      at: improved ? at : old.at,
    };
  }
  return { prs, records: next };
}

// Süren antrenmanda işaretlenen set rekoru geçiyor mu ("Yeni rekor" etiketi).
export function isRecordSet(s: SetLog, rec?: Record_): boolean {
  if (!rec || !isWorking(s) || s.kg == null || !s.reps) return false;
  return s.kg > rec.kg || (s.kg === rec.kg && s.reps > rec.reps) || e1rm(s.kg, s.reps) > rec.e1rm;
}

type Past = WithSets & { id: string; title: string; startedAt: string; endedAt?: string; prs?: PR[] };

// Geçmişteki bir antrenman düzeltilince ya da silinince rekorlar. Sadece o antrenmanın belirlediği rekorlar kalan
// geçmişten yeniden kurulur; geçmişten düşmüş (500 antrenman sınırı) eski rekorlara dokunulmaz.
export function repairRecords(records: Records, before: Past, history: Past[]): Records {
  const next = { ...records };
  for (const e of before.exercises) {
    const b = bestSets(e.sets);
    const rec = records[e.exerciseId];
    if (!b || !rec) continue;
    const setIt = (b.heaviest.kg === rec.kg && b.heaviest.reps! >= rec.reps) || b.bestE >= rec.e1rm;
    if (setIt) delete next[e.exerciseId];
  }
  const ids = new Set([...before.exercises.map((e) => e.exerciseId)]);
  let rebuilt: Records = {};
  for (const s of [...history].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    rebuilt = applyRecords(s.exercises.filter((e) => ids.has(e.exerciseId)), rebuilt, s.endedAt ?? s.startedAt).records;
  }
  for (const id of ids) {
    const r = rebuilt[id];
    if (!r) continue;
    const kept = next[id];
    // Düzeltme rekoru yükselttiyse de tabloya yansır.
    if (!kept || r.kg > kept.kg || r.e1rm > kept.e1rm) next[id] = r;
  }
  return next;
}

// ---- Öneri ----
export type Suggestion = { kg: number; reps: number; reason: 'up' | 'reps' | 'same' };

// Hedef aralığı: "6-8" -> [6, 8], "10" -> [10, 10]. Sayı yoksa null.
function repRange(target?: string): [number, number] | null {
  const m = target?.match(/(\d+)\s*(?:-\s*(\d+))?/);
  if (!m) return null;
  const lo = Number(m[1]);
  return [lo, m[2] ? Number(m[2]) : lo];
}

const STEP_KG: Partial<Record<Equipment, number>> = { Barbell: 2.5, Smith: 2.5, Dumbbell: 2.5, Makine: 5, Kablo: 5 };
// Dambıllar 10 kg'a kadar 1'er artar. Yine de en küçük adım kilonun %15'inden büyükse (10 kg'da 2,5 kg) tekrar
// aralığın 3 üstüne çıkmadan kilo önerilmez; küçük kaslarda bir anda dörtte bir ağır kiloya geçilmesin.
const BIG_STEP = 0.15;
const EXTRA_REPS = 3;

// Çift ilerleme: geçen sefer en ağır kiloda her çalışma seti aralığın üstüne ulaştıysa kilo artar ve tekrar
// aralığın altına iner; hepsi en az alt sınırdaysa bir tekrar eklenir; değilse aynı kiloda kalınır.
export function suggestNext(prev: SetLog[] | null, target?: string, equipment?: Equipment, repStep = 1): Suggestion | null {
  const range = repRange(target);
  const working = (prev ?? []).filter((s) => isWorking(s) && s.type !== 'drop' && s.kg != null && s.reps != null);
  if (!range || !working.length) return null;
  const [lo, hi] = range;
  const top = Math.max(...working.map((s) => s.kg!));
  const reps = working.filter((s) => s.kg === top).map((s) => s.reps!);
  const step = equipment === 'Dumbbell' && top < 10 ? 1 : equipment ? STEP_KG[equipment] : undefined;
  const ready = step && step > top * BIG_STEP ? hi + EXTRA_REPS : hi;
  if (reps.every((r) => r >= ready)) return step ? { kg: top + step, reps: lo, reason: 'up' } : { kg: top, reps: Math.max(hi, ...reps) + repStep, reason: 'reps' };
  if (reps.every((r) => r >= lo)) return { kg: top, reps: Math.min(ready, Math.min(...reps) + repStep), reason: 'reps' };
  return { kg: top, reps: lo, reason: 'same' };
}

// Süreli harekette (plank) ilerleme 5 saniyelik adımlarla.
export const repStep = (kind: SetKind) => (kind === 'time' ? 5 : 1);
// Süreli harekete tekrar aralığı yazılmış eski programlar ("10-12") saniye hedefine çevrilir.
export function targetReps(kind: SetKind, reps: string): string {
  const r = repRange(reps);
  return kind === 'time' && (!r || r[1] < 20) ? '30-45' : reps;
}

// Her satırın geçen seferki karşılığı: ısınma ısınmayla, çalışma seti çalışma setiyle sırayla eşleşir.
export function matchPrevious(sets: SetLog[], prev: SetLog[] | null): (SetLog | undefined)[] {
  const warm = (prev ?? []).filter((s) => !isWorking(s));
  const work = (prev ?? []).filter(isWorking);
  let w = 0;
  let n = 0;
  return sets.map((s) => (isWorking(s) ? work[n++] : warm[w++]));
}

// ---- Süren antrenmanda hareket sırası ----
// Süperset bağı "bir sonrakiyle" demektir: hareket kalkınca ya da yer değiştirince bozulan bağlar açılır.
export function removeAt(list: ExerciseLog[], index: number): ExerciseLog[] {
  return list
    .map((e, i) => (i === index - 1 && e.superset && !list[index].superset ? { ...e, superset: false } : e))
    .filter((_, i) => i !== index);
}
export function moveBy(list: ExerciseLog[], index: number, delta: -1 | 1): ExerciseLog[] {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const first = Math.min(index, to);
  const out = list.map((e, i) => (i >= first - 1 && i <= first + 1 && e.superset ? { ...e, superset: false } : e));
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

// ---- Geçen seferle karşılaştırma ----
// Aynı adlı bir önceki antrenman.
export function previousSession<T extends Past>(history: T[], s: Past): T | null {
  return history
    .filter((x) => x.id !== s.id && x.title === s.title && x.startedAt < s.startedAt)
    .reduce<T | null>((b, x) => (!b || x.startedAt > b.startedAt ? x : b), null);
}

export type Delta = { kg: number; reps: number };
// Hareketin bir önceki yapılışına göre en ağır setin farkı; ilk kez yapılıyorsa null.
export function exerciseDelta(history: Past[], s: Past, exerciseId: string): Delta | null {
  const now = bestSets(s.exercises.find((e) => e.exerciseId === exerciseId)?.sets ?? []);
  if (!now) return null;
  let last: { at: string; b: Best } | null = null;
  for (const x of history) {
    if (x.id === s.id || x.startedAt >= s.startedAt || (last && x.startedAt < last.at)) continue;
    const b = bestSets(x.exercises.find((e) => e.exerciseId === exerciseId)?.sets ?? []);
    if (b) last = { at: x.startedAt, b };
  }
  if (!last) return null;
  return {
    kg: Math.round((now.heaviest.kg! - last.b.heaviest.kg!) * 100) / 100,
    reps: now.heaviest.reps! - last.b.heaviest.reps!,
  };
}
