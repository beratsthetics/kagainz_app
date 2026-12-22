// İlerleme ekranı için saf hesaplar: hedefe ilerleme, bu haftanın özeti, aktivite takvimi, son rekorlar.
// Veri telefonda zaten olanlardan gelir (tartılar, antrenman geçmişi, günlük kayıtlar); yeni bir şey uydurulmaz.

const DAY_MS = 86400000;

export type GoalProgress = {
  /** 0-1 arası: başlangıçtan hedefe ne kadar yol alındı. */
  pct: number;
  /** Hedefe kalan kg (her zaman pozitif). */
  leftKg: number;
  /** Bu hızla kaç hafta kalır; hız yoksa ya da ters yöndeyse null. */
  weeks: number | null;
  done: boolean;
};

export function goalProgress(startKg: number, currentKg: number, targetKg: number, weeklyRate: number | null): GoalProgress {
  const total = targetKg - startKg;
  const left = Math.round(Math.abs(targetKg - currentKg) * 10) / 10;
  const done = left < 0.1 || (total !== 0 && Math.sign(targetKg - currentKg) !== Math.sign(total));
  const pct = done ? 1 : total === 0 ? 0 : Math.max(0, Math.min(1, (currentKg - startKg) / total));
  let weeks: number | null = null;
  if (!done && weeklyRate != null && Math.abs(weeklyRate) >= 0.05 && Math.sign(weeklyRate) === Math.sign(targetKg - currentKg)) {
    weeks = Math.ceil(left / Math.abs(weeklyRate));
  }
  return { pct, leftKg: done ? 0 : left, weeks, done };
}

/** Pazartesi 00:00 (yerel saat). */
export function weekStart(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (d.getDay() + 6) % 7; // Pzt=0
  d.setDate(d.getDate() - dow);
  return d;
}

export type WeekSummary = { workouts: number; volume: number; lastWorkouts: number; lastVolume: number };

// Bu hafta (Pazartesiden bugüne) ve geçen hafta: antrenman sayısı ve toplam hacim (kg × tekrar).
export function weekSummary(sessions: { startedAt: string; volume: number }[], now = new Date()): WeekSummary {
  const start = weekStart(now).getTime();
  const prev = start - 7 * DAY_MS;
  let workouts = 0, volume = 0, lastWorkouts = 0, lastVolume = 0;
  for (const s of sessions) {
    const t = new Date(s.startedAt).getTime();
    if (t >= start && t <= now.getTime()) {
      workouts++;
      volume += s.volume;
    } else if (t >= prev && t < start) {
      lastWorkouts++;
      lastVolume += s.volume;
    }
  }
  return { workouts, volume: Math.round(volume), lastWorkouts, lastVolume: Math.round(lastVolume) };
}

export type DayCell = { day: string; level: 0 | 1 | 2; future: boolean };

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Son N haftanın takvimi (Pazartesiden başlar, satır = hafta). 0: kayıt yok, 1: öğün girildi, 2: antrenman yapıldı.
export function activityGrid(
  activity: Record<string, { m?: number; w?: number; f?: boolean }>,
  weeks = 5,
  now = new Date(),
): DayCell[][] {
  const first = weekStart(now);
  first.setDate(first.getDate() - (weeks - 1) * 7);
  const today = key(now);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date(first);
      d.setDate(first.getDate() + w * 7 + i);
      const k = key(d);
      const a = activity[k];
      const level: 0 | 1 | 2 = (a?.w ?? 0) > 0 ? 2 : (a?.m ?? 0) > 0 || a?.f ? 1 : 0;
      return { day: k, level, future: k > today };
    }),
  );
}

export type RecordRow = { exerciseId: string; kg: number; reps: number; e1rm: number; at: string };

// En yeni rekorlar önce.
export function recentRecords(records: Record<string, { kg: number; reps: number; e1rm: number; at: string }>, n = 5): RecordRow[] {
  return Object.entries(records)
    .filter(([, r]) => r.reps > 0)
    .map(([exerciseId, r]) => ({ exerciseId, ...r }))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, n);
}

// Son n haftanın antrenman sayısı, eskiden yeniye; son öğe bu hafta. Haftalar Pazartesi başlar ("Bu hafta" kartıyla aynı).
export function weeklyCounts(startedAt: string[], n: number, now = new Date()): number[] {
  const out = Array<number>(n).fill(0);
  const thisWeek = weekStart(now).getTime();
  for (const at of startedAt) {
    // Yaz saati geçişinde hafta 7×24 saat olmayabilir; yuvarlama bunu düzeltir.
    const back = Math.round((thisWeek - weekStart(new Date(at)).getTime()) / (7 * DAY_MS));
    if (back >= 0 && back < n) out[n - 1 - back]++;
  }
  return out;
}

// ---- Özet cümleleri: ekran metne çevirir ----
export type PaceInsight = { perWeek: number; before: number | null };
// Biten son 4 haftanın ortalaması ve ondan önceki 4 hafta. Bu hafta sayılmaz, daha bitmedi.
export function paceInsight(startedAt: string[], now = new Date()): PaceInsight | null {
  const w = weeklyCounts(startedAt, 9, now).slice(0, 8);
  const avg = (a: number[]) => Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10;
  const last = avg(w.slice(4));
  if (last === 0) return null;
  const before = avg(w.slice(0, 4));
  return { perWeek: last, before: before > 0 ? before : null };
}

export type StrengthInsight = { exerciseId: string; from: number; to: number; weeks: number };
// Son 6 haftada tahmini 1RM'si oranca en çok artan hareket (en az 3 antrenmanda yapılmış).
export function strengthInsight(points: { exerciseId: string; at: string; e1rm: number }[], now = new Date()): StrengthInsight | null {
  const since = now.getTime() - 42 * DAY_MS;
  const by = new Map<string, { at: number; v: number }[]>();
  for (const p of points) {
    const at = new Date(p.at).getTime();
    if (at < since || p.e1rm <= 0) continue;
    by.set(p.exerciseId, [...(by.get(p.exerciseId) ?? []), { at, v: p.e1rm }]);
  }
  let best: (StrengthInsight & { gain: number }) | null = null;
  for (const [exerciseId, list] of by) {
    if (list.length < 3) continue;
    list.sort((a, b) => a.at - b.at);
    const [first, last] = [list[0], list[list.length - 1]];
    const gain = last.v / first.v - 1;
    if (gain < 0.01 || (best && gain <= best.gain)) continue;
    best = { exerciseId, from: first.v, to: last.v, weeks: Math.max(1, Math.round((last.at - first.at) / (7 * DAY_MS))), gain };
  }
  return best && { exerciseId: best.exerciseId, from: best.from, to: best.to, weeks: best.weeks };
}

export type ProteinInsight = { hit: number; logged: number; gap: number };
// Kayıtlı günlerin kaçında protein hedefi tuttu (%5 pay), ortalama kaç gram eksik.
export function proteinInsight(grams: number[], goal: number): ProteinInsight | null {
  const days = grams.filter((g) => g > 0);
  if (!days.length || goal <= 0) return null;
  const avg = days.reduce((a, b) => a + b, 0) / days.length;
  return { hit: days.filter((g) => g >= goal * 0.95).length, logged: days.length, gap: Math.max(0, Math.round(goal - avg)) };
}
