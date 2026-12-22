// Herkese açık sporcu profili özeti (0039 athlete_stats). Kişi sıralamada görünmeyi kapattıysa
// başkasına sadece visible: false gelir.
export type AthleteBest = { exercise_id: string; e1rm: number; updated_at: string };
export type AthleteWeek = { week: string; volume: number; workouts: number };
export type AthleteStats =
  | { visible: false }
  | {
      visible: true;
      workouts: number;
      division: number | null;
      week_points: number;
      bests: AthleteBest[];
      volume: AthleteWeek[];
    };

const BIG_THREE = ['squat', 'bench_press', 'deadlift'];

// Profilde gösterilecek 3 rekor: önce squat, bench, deadlift; eksikse en yüksek diğerleri.
export function pickBests(bests: AthleteBest[], n = 3): AthleteBest[] {
  const big = BIG_THREE.map((id) => bests.find((b) => b.exercise_id === id)).filter((b): b is AthleteBest =>
    Boolean(b),
  );
  const rest = bests.filter((b) => !BIG_THREE.includes(b.exercise_id)).sort((a, b) => b.e1rm - a.e1rm);
  return [...big, ...rest].slice(0, n);
}

// Son 4 haftanın hacmi ve önceki 4 haftaya göre değişim (yüzde; önceki 0 ise null).
export function volumeTrend(weeks: AthleteWeek[]) {
  const v = weeks.map((w) => Number(w.volume) || 0);
  const last = v.slice(-4).reduce((a, b) => a + b, 0);
  const prev = v.slice(-8, -4).reduce((a, b) => a + b, 0);
  return { last, change: prev > 0 ? Math.round(((last - prev) / prev) * 100) : null };
}

// 1200 -> "1,2B" (tr) / "1.2K" (en). Profil sayaçlarında dar alana sığsın.
export function compact(n: number, lang: 'tr' | 'en' = 'tr') {
  const units: [number, string, string][] = [
    [1e6, 'Mn', 'M'],
    [1e3, 'B', 'K'],
  ];
  for (const [size, tr, en] of units) {
    if (n >= size) {
      const v = Math.floor((n / size) * 10) / 10;
      const s = v.toFixed(v < 10 && v % 1 ? 1 : 0);
      return (lang === 'tr' ? s.replace('.', ',') : s) + (lang === 'tr' ? tr : en);
    }
  }
  return String(n);
}

export type VersusRow = { key: string; exerciseId?: string; mine: number; theirs: number };

// Profilde "sen ve o": haftalık puan, toplam antrenman ve ikinizde de olan rekorlar.
export function versusRows(mine: AthleteStats | null | undefined, theirs: AthleteStats | null | undefined): VersusRow[] {
  if (!mine?.visible || !theirs?.visible) return [];
  const common = theirs.bests.filter((b) => mine.bests.some((m) => m.exercise_id === b.exercise_id));
  return [
    { key: 'week', mine: mine.week_points, theirs: theirs.week_points },
    { key: 'workouts', mine: mine.workouts, theirs: theirs.workouts },
    ...pickBests(common).map((b) => ({
      key: b.exercise_id,
      exerciseId: b.exercise_id,
      mine: Number(mine.bests.find((m) => m.exercise_id === b.exercise_id)!.e1rm),
      theirs: Number(b.e1rm),
    })),
  ];
}
