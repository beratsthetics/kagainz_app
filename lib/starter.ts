// Ücretsiz başlangıç programı: 4 hafta, haftada 3 gün tam vücut (A/B/C sırayla).
// İlerleme telefondaki antrenman geçmişinden sayılır: Session.starter dolu her bitmiş antrenman bir gündür.
// Hareketlerin hepsi exercises.ts'te free: true; kütüphane Pro'ya geçse de bu program açık kalır.
import type { ProgramDay, ProgramExercise } from './program';

export const STARTER_WEEKS = 4;
export type StarterKey = 'A' | 'B' | 'C';
export const STARTER_KEYS: StarterKey[] = ['A', 'B', 'C'];

type Base = {
  key: StarterKey;
  focus: string;
  weekday: number;
  day: string;
  short: string;
  exercises: ProgramExercise[];
};

const BASE: Base[] = [
  {
    key: 'A',
    focus: 'Squat + itiş',
    weekday: 1,
    day: 'Pazartesi',
    short: 'Pzt',
    exercises: [
      { exerciseId: 'squat', sets: 3, reps: '6-8' },
      { exerciseId: 'bench_press', sets: 3, reps: '6-8' },
      { exerciseId: 'db_shoulder_press', sets: 3, reps: '8-10' },
      { exerciseId: 'triceps_pushdown', sets: 2, reps: '10-12' },
      { exerciseId: 'standing_calf_raise', sets: 2, reps: '12-15' },
    ],
  },
  {
    key: 'B',
    focus: 'Deadlift + çekiş',
    weekday: 3,
    day: 'Çarşamba',
    short: 'Çar',
    exercises: [
      { exerciseId: 'deadlift', sets: 3, reps: '5' },
      { exerciseId: 'lat_pulldown', sets: 3, reps: '8-10' },
      { exerciseId: 'seated_row', sets: 3, reps: '8-10' },
      { exerciseId: 'barbell_curl', sets: 2, reps: '10-12' },
    ],
  },
  {
    key: 'C',
    focus: 'Tam vücut',
    weekday: 5,
    day: 'Cuma',
    short: 'Cum',
    exercises: [
      { exerciseId: 'leg_press', sets: 3, reps: '10-12' },
      { exerciseId: 'chest_press', sets: 3, reps: '10-12' },
      { exerciseId: 'db_row', sets: 3, reps: '10-12' },
      { exerciseId: 'lateral_raise', sets: 3, reps: '12-15' },
    ],
  },
];

export const STARTER_EXERCISE_IDS = [...new Set(BASE.flatMap((d) => d.exercises.map((e) => e.exerciseId)))];

// 3. ve 4. haftada günün ilk iki hareketine birer set eklenir (yavaş artan hacim).
export function starterDay(key: StarterKey, week: number): ProgramDay {
  const b = BASE.find((d) => d.key === key)!;
  const extra = week >= 3 ? 1 : 0;
  return {
    day: b.day,
    short: b.short,
    focus: b.focus,
    weekday: b.weekday,
    starter: key,
    exercises: b.exercises.map((e, i) => ({ ...e, sets: e.sets + (i < 2 ? extra : 0) })),
  };
}

export type StarterProgress = {
  done: number; // biten başlangıç günü sayısı (en fazla 12)
  week: number; // 1-4
  next: StarterKey | null; // null: program bitti
  finished: boolean;
  status: Record<StarterKey, 'done' | 'next' | 'later'>;
};

export function starterProgress(sessions: { starter?: string; endedAt?: string }[]): StarterProgress {
  const total = STARTER_WEEKS * STARTER_KEYS.length;
  const done = Math.min(
    total,
    sessions.filter((s) => s.endedAt && STARTER_KEYS.includes(s.starter as StarterKey)).length,
  );
  const finished = done >= total;
  const inWeek = finished ? STARTER_KEYS.length : done % STARTER_KEYS.length;
  const week = finished ? STARTER_WEEKS : Math.floor(done / STARTER_KEYS.length) + 1;
  const status = Object.fromEntries(
    STARTER_KEYS.map((k, i) => [k, i < inWeek ? 'done' : i === inWeek ? 'next' : 'later']),
  ) as StarterProgress['status'];
  return { done, week, next: finished ? null : STARTER_KEYS[inWeek], finished, status };
}

// "Gün A'ya", "Gün B'ye": Türkçe yönelme eki harfin okunuşuna göre.
export function dayDative(key: StarterKey) {
  return key === 'A' ? `Gün ${key}'ya` : `Gün ${key}'ye`;
}
