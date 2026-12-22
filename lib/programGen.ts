// Kişiye özel program: üyenin girdiği bilgilerden (gün sayısı, seviye, yağ oranı, eksik bölgeler)
// program üretir. Koçun o gün sayısı için şablonu varsa onu temel alır, yoksa sıfırdan kurar.
import { exerciseById, isHidden, MUSCLES, type Equipment, type MuscleGroup } from './exercises';
import { WEEKDAYS, type Program, type ProgramDay, type ProgramExercise } from './program';
import { setKind, targetReps } from './workoutMath';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Place = 'gym' | 'home';

export type Intake = {
  sex: 'male' | 'female';
  heightCm: number;
  weightKg: number;
  fatPct?: number;
  measurements: { waist?: number; chest?: number; arm?: number; hip?: number };
  level: Level;
  days: number;
  place: Place;
  weak: MuscleGroup[];
  updatedAt: string;
};

export const MAX_WEAK = 3;
export const REFRESH_DAYS = 28;

const HOME_EQUIPMENT: Equipment[] = ['Dumbbell', 'Vücut ağırlığı'];

// Her slot: tercih sırasına göre hareketler. Evde olmayan ekipman atlanır.
const SLOTS = {
  chestPress: ['incline_smith_press', 'chest_press', 'bench_press', 'incline_db_press', 'pushup'],
  chestPress2: ['bench_press', 'chest_press', 'incline_db_press', 'pushup'],
  fly: ['machine_fly', 'cable_crossover', 'dip'],
  shoulderPress: ['machine_shoulder_press', 'db_shoulder_press', 'overhead_press'],
  lateral: ['lateral_raise', 'cable_lateral', 'machine_lateral_raise'],
  triceps: ['triceps_pushdown', 'overhead_extension', 'dip'],
  vertPull: ['lat_pulldown', 'pullup', 'high_row'],
  row: ['seated_row', 'chest_supported_tbar_row', 'machine_row', 'db_row', 'barbell_row'],
  rear: ['rear_delt_fly', 'face_pull'],
  biceps: ['db_curl', 'hammer_curl', 'incline_curl', 'barbell_curl', 'machine_preacher_curl'],
  squat: ['hack_squat', 'squat', 'leg_press', 'bulgarian_split_squat'],
  hinge: ['rdl', 'deadlift', 'back_extension'],
  quadIso: ['leg_extension', 'leg_press', 'bulgarian_split_squat'],
  hamIso: ['lying_leg_curl', 'back_extension'],
  glute: ['hip_thrust', 'bulgarian_split_squat'],
  calves: ['standing_calf_raise', 'seated_calf_raise'],
  abs: ['cable_crunch', 'machine_crunch', 'plank'],
} satisfies Record<string, string[]>;
type Slot = keyof typeof SLOTS;

const COMPOUND = new Set<Slot>(['chestPress', 'chestPress2', 'shoulderPress', 'vertPull', 'row', 'squat', 'hinge']);

type DayKind = 'push' | 'pull' | 'legs' | 'upper' | 'lower';
const DAY_SLOTS: Record<DayKind, { focus: string; slots: Slot[] }> = {
  push: { focus: 'İtiş', slots: ['chestPress', 'shoulderPress', 'fly', 'lateral', 'triceps'] },
  pull: { focus: 'Çekiş', slots: ['vertPull', 'row', 'rear', 'biceps'] },
  legs: { focus: 'Bacak', slots: ['squat', 'hinge', 'quadIso', 'hamIso', 'calves'] },
  upper: { focus: 'Üst vücut', slots: ['chestPress', 'row', 'shoulderPress', 'vertPull', 'biceps', 'triceps'] },
  lower: { focus: 'Alt vücut', slots: ['squat', 'hinge', 'quadIso', 'hamIso', 'calves', 'abs'] },
};

// Gün sayısına göre bölünme ve haftanın günleri (1 = Pazartesi).
const SPLITS: Record<number, [number, DayKind][]> = {
  3: [[1, 'push'], [3, 'pull'], [5, 'legs']],
  4: [[1, 'upper'], [2, 'lower'], [4, 'upper'], [5, 'lower']],
  5: [[1, 'push'], [2, 'pull'], [3, 'legs'], [4, 'upper'], [5, 'lower']],
  6: [[1, 'push'], [2, 'pull'], [3, 'legs'], [4, 'push'], [5, 'pull'], [6, 'legs']],
};
export const PROGRAM_DAYS = [3, 4, 5, 6];

// Eksik bölge için eklenecek ek hareket.
const WEAK_EXTRA: Record<MuscleGroup, Slot[]> = {
  Göğüs: ['chestPress2', 'fly'],
  Sırt: ['row', 'vertPull'],
  Omuz: ['lateral', 'rear'],
  Kol: ['biceps', 'triceps'],
  Bacak: ['glute', 'quadIso'],
  Karın: ['abs'],
};

type FatBand = 'low' | 'mid' | 'high';
export function fatBand(sex: Intake['sex'], fatPct?: number): FatBand {
  if (fatPct == null) return 'mid';
  const [low, high] = sex === 'male' ? [12, 22] : [20, 30];
  return fatPct <= low ? 'low' : fatPct >= high ? 'high' : 'mid';
}

const REPS: Record<FatBand, { compound: string; iso: string }> = {
  low: { compound: '5-8', iso: '8-12' },
  mid: { compound: '6-10', iso: '10-12' },
  high: { compound: '8-12', iso: '12-15' },
};

const NOTES: Record<FatBand, string> = {
  low: 'Yağ oranın düşük: ağır ve düşük tekrarla güç ve kas kazanmaya odaklan. Hafif kalori fazlası iyi gider.',
  mid: 'Dengeli program: her sette 1-2 tekrar yedekte kalsın, ağırlığı her hafta biraz artır.',
  high: 'Yağ yakımı odaklı: tekrarlar biraz yüksek, setler arası dinlenme kısa. Günde 8-10 bin adım ve haftada 2-3 kez 20 dakika kardiyo ekle.',
};

function groupsOf(exerciseId: string): MuscleGroup[] {
  return (exerciseById(exerciseId)?.primary ?? []).map((m) => MUSCLES[m].group);
}

function pick(slot: Slot, place: Place, used: Set<string>, alt: number): string | null {
  const ok = SLOTS[slot].filter((id) => {
    const e = exerciseById(id);
    return e && !isHidden(id) && !used.has(id) && (place === 'gym' || HOME_EQUIPMENT.includes(e.equipment));
  });
  return ok.length ? ok[alt % ok.length] : null;
}

function addSlot(exercises: ProgramExercise[], slot: Slot, intake: Intake, alt: number): boolean {
  const id = pick(slot, intake.place, new Set(exercises.map((e) => e.exerciseId)), alt);
  if (!id) return false;
  const band = fatBand(intake.sex, intake.fatPct);
  const compound = COMPOUND.has(slot);
  const base = intake.level === 'beginner' ? 2 : 3;
  const sets = intake.level === 'advanced' && compound ? base + 1 : base;
  const reps = compound ? REPS[band].compound : REPS[band].iso;
  exercises.push({ exerciseId: id, sets, reps: targetReps(setKind(exerciseById(id)), reps) });
  return true;
}

const COMPOUND_PATTERNS = new Set(['bench_press', 'incline_press', 'overhead_press', 'pulldown', 'pullup', 'row', 'squat', 'leg_press', 'hinge', 'lunge', 'dip', 'pushup']);
const isCompound = (id: string) => COMPOUND_PATTERNS.has(exerciseById(id)?.pattern ?? '');

// Eksik bölgeler: o bölgeyi çalıştıran günlerde 1 set ekle, güne en fazla 1 ek hareket koy.
// Hiçbir gün çalıştırmıyorsa (ör. karın) son iki güne ekle. Sıra: eksik bölgenin ağır hareketleri,
// diğer ağır hareketler, eksik bölgenin izole hareketleri, kalanlar.
function applyWeak(days: ProgramDay[], intake: Intake) {
  const weakHit = (e: ProgramExercise) => groupsOf(e.exerciseId).some((g) => intake.weak.includes(g));
  const extraAdded = new Set<ProgramDay>();
  for (const group of intake.weak) {
    const trains = days.filter((d) => d.exercises.some((e) => groupsOf(e.exerciseId).includes(group)));
    const targets = trains.length ? trains : days.slice(-2);
    for (const day of targets) {
      for (const e of day.exercises) if (groupsOf(e.exerciseId).includes(group)) e.sets = Math.min(e.sets + 1, 5);
      if (!extraAdded.has(day) && WEAK_EXTRA[group].some((slot) => addSlot(day.exercises, slot, intake, 0))) extraAdded.add(day);
    }
  }
  const rank = (e: ProgramExercise) => (isCompound(e.exerciseId) ? 0 : 2) - (weakHit(e) ? 1 : 0) + 1;
  for (const day of days) day.exercises = day.exercises.map((e, i) => [e, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([e]) => e);
}

export function buildPersonalProgram(intake: Intake, template?: Program): Program {
  const band = fatBand(intake.sex, intake.fatPct);
  let days: ProgramDay[];
  let name: string;
  // Koçun şablonu henüz boş günlerden oluşuyorsa (4-6 günlük taslaklar) sıfırdan kurulur; yoksa program günsüz kalır.
  if (template && template.days.some((d) => d.exercises.length > 0)) {
    days = structuredClone(template.days);
    name = `${template.name} (sana özel)`;
  } else {
    const split = SPLITS[intake.days] ?? SPLITS[3];
    const seen: Partial<Record<DayKind, number>> = {};
    days = split.map(([weekday, kind]) => {
      const alt = (seen[kind] = (seen[kind] ?? -1) + 1);
      const exercises: ProgramExercise[] = [];
      for (const slot of DAY_SLOTS[kind].slots) addSlot(exercises, slot, intake, alt);
      return { ...WEEKDAYS[weekday], weekday, focus: DAY_SLOTS[kind].focus, exercises };
    });
    name = 'Sana özel program';
  }
  applyWeak(days, intake);
  const weakNote = intake.weak.length ? ` Öncelikli bölgeler: ${intake.weak.join(', ')}. Bu bölgelere fazladan set eklendi ve hareketleri günün başına alındı.` : '';
  return { name, days: days.filter((d) => d.exercises.length), note: NOTES[band] + weakNote };
}

export function needsRefresh(intake: Intake | null, now = Date.now()) {
  return intake != null && now - new Date(intake.updatedAt).getTime() > REFRESH_DAYS * 864e5;
}
