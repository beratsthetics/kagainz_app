// Seri paylaşım kartının saf yardımcıları. Testler: lib/shareStreak.test.ts.
// Aktif gün tanımı lib/progress.tsx computeStreak ile aynı: öğün, antrenman ya da dondurma.

type DayActivity = { m?: number; w?: number; f?: boolean };

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365];

function key(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Son n gün (eskiden bugüne): o gün kayıt var mı.
export function recentDays(activity: Record<string, DayActivity>, n = 14, now = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (n - 1 - i));
    const a = activity[key(d)];
    return Boolean(a && ((a.m ?? 0) > 0 || (a.w ?? 0) > 0 || a.f));
  });
}

// Bir sonraki seri hedefi ve kalan gün (en üst hedef geçildiyse null).
export function nextMilestone(streak: number) {
  const target = STREAK_MILESTONES.find((m) => m > streak);
  return target == null ? null : { target, left: target - streak };
}
