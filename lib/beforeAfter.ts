// Önce / sonra karşılaştırması için saf yardımcılar (React yok, test edilebilir).
// Kaynaklar: check-in'ler (kilo, ölçüler, en fazla 3 fotoğraf: önden, yandan, arkadan) ve
// vücut formu form check'leri (3 fotoğraf, aynı sırada). Kilo kayıtta yoksa telefondaki tartıdan alınır.

export type MeasureKey = 'waist' | 'chest' | 'hip' | 'arm' | 'thigh';

export type Snapshot = {
  id: string;
  date: string; // YYYY-MM-DD
  source: 'checkin' | 'form';
  bucket: 'checkins' | 'form-checks';
  photos: string[];
  weight: number | null;
  weightFromLog: boolean;
  measures: Partial<Record<MeasureKey, number | null>>;
};

type CheckinRow = { id: string; week_start: string; created_at: string; weight: number | null; photos: string[] } & Partial<Record<MeasureKey, number | null>>;
type FormRow = { id: string; created_at: string; photos: string[]; exercise_id: string };
type WeightRow = { day: string; kg: number };

const MEASURE_KEYS: MeasureKey[] = ['waist', 'chest', 'hip', 'arm', 'thigh'];
const DAY = 86400000;

export const dayOf = (iso: string) => iso.slice(0, 10);

// En yakın tartı (en fazla `maxDays` gün uzakta).
export function nearestWeight(weights: WeightRow[], day: string, maxDays = 7): number | null {
  const t = new Date(`${day}T12:00:00Z`).getTime();
  let best: WeightRow | null = null;
  let bestGap = Infinity;
  for (const w of weights) {
    const gap = Math.abs(new Date(`${w.day}T12:00:00Z`).getTime() - t);
    if (gap < bestGap) {
      best = w;
      bestGap = gap;
    }
  }
  return best && bestGap <= maxDays * DAY ? best.kg : null;
}

// Tüm kayıtları eskiden yeniye tek listede toplar. Fotoğrafı da ölçüsü de olmayan kayıtlar atlanır.
export function buildSnapshots(checkins: CheckinRow[], forms: FormRow[], weights: WeightRow[] = []): Snapshot[] {
  const list: Snapshot[] = [];
  for (const c of checkins) {
    const measures = Object.fromEntries(MEASURE_KEYS.map((k) => [k, c[k] ?? null])) as Snapshot['measures'];
    const day = dayOf(c.created_at);
    const logged = c.weight == null ? nearestWeight(weights, day) : null;
    const hasData = c.photos.length > 0 || c.weight != null || MEASURE_KEYS.some((k) => c[k] != null);
    if (!hasData) continue;
    list.push({ id: `c:${c.id}`, date: day, source: 'checkin', bucket: 'checkins', photos: c.photos, weight: c.weight ?? logged, weightFromLog: c.weight == null && logged != null, measures });
  }
  for (const f of forms) {
    if (f.exercise_id !== 'physique' || f.photos.length === 0) continue;
    const day = dayOf(f.created_at);
    const logged = nearestWeight(weights, day);
    list.push({ id: `f:${f.id}`, date: day, source: 'form', bucket: 'form-checks', photos: f.photos, weight: logged, weightFromLog: logged != null, measures: {} });
  }
  return list.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));
}

// İki kayıtta da fotoğrafı olan pozlar (0 önden, 1 yandan, 2 arkadan).
export function sharedPoses(a: Snapshot, b: Snapshot): number[] {
  return [0, 1, 2].filter((i) => !!a.photos[i] && !!b.photos[i]);
}

export type Diff = { key: 'weight' | MeasureKey; before: number | null; after: number | null; delta: number | null };

// Kilo ve ölçü farkları; iki tarafta da boş olan satırlar gösterilmez.
export function diffs(a: Snapshot, b: Snapshot): Diff[] {
  const rows: Diff[] = [{ key: 'weight', before: a.weight, after: b.weight, delta: null }];
  for (const k of MEASURE_KEYS) rows.push({ key: k, before: a.measures[k] ?? null, after: b.measures[k] ?? null, delta: null });
  return rows
    .filter((r) => r.before != null || r.after != null)
    .map((r) => ({ ...r, delta: r.before != null && r.after != null ? Math.round((r.after - r.before) * 10) / 10 : null }));
}

export function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / DAY);
}
