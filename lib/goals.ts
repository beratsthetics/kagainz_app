import type { Macros } from './macros';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';
export type GoalType = 'cut' | 'maintain' | 'recomp' | 'bulk';

export type BodyProfile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: GoalType;
  // İsteğe bağlı hedef kilo; ilerleme ekranında kalan kilo gösterilir.
  targetKg?: number;
};

export const ACTIVITY: Record<Activity, { label: string; hint: string; factor: number }> = {
  sedentary: { label: 'Hareketsiz', hint: 'Masa başı, spor yok', factor: 1.2 },
  light: { label: 'Az hareketli', hint: 'Haftada 1-2 antrenman', factor: 1.375 },
  moderate: { label: 'Orta', hint: 'Haftada 3-4 antrenman', factor: 1.55 },
  active: { label: 'Aktif', hint: 'Haftada 5-6 antrenman', factor: 1.725 },
  athlete: { label: 'Çok aktif', hint: 'Günde 2 antrenman / ağır iş', factor: 1.9 },
};

export const GOALS: Record<GoalType, { label: string; hint: string; kcalDelta: number; proteinPerKg: number }> = {
  cut: { label: 'Yağ yak', hint: 'Haftada ~0,5 kg kayıp', kcalDelta: -0.2, proteinPerKg: 2.2 },
  maintain: { label: 'Koru', hint: 'Kilonu sabit tut', kcalDelta: 0, proteinPerKg: 1.8 },
  recomp: { label: 'Sıkılaş', hint: 'Yağ yak, kas koru', kcalDelta: -0.1, proteinPerKg: 2.2 },
  bulk: { label: 'Kas kazan', hint: 'Kontrollü fazla', kcalDelta: 0.1, proteinPerKg: 2 },
};

// Mifflin-St Jeor bazal metabolizma.
export function bmr({ sex, age, heightCm, weightKg }: BodyProfile) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

export function tdee(p: BodyProfile) {
  return bmr(p) * ACTIVITY[p.activity].factor;
}

// Hedef: kalori TDEE ± hedef farkı; protein kg başına; yağ kalorinin %25'i (en az 0,6 g/kg);
// kalan kalori karbonhidrat. Kalori açığı günlük alt sınırın (erkek 1500, kadın 1200) altına inmez.
export const MIN_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
export function calculateGoals(p: BodyProfile): Macros {
  const spend = tdee(p);
  const kcal = Math.round(Math.max(spend * (1 + GOALS[p.goal].kcalDelta), Math.min(MIN_KCAL[p.sex], spend)) / 10) * 10;
  const protein = Math.round(p.weightKg * GOALS[p.goal].proteinPerKg);
  const fat = Math.round(Math.max((kcal * 0.25) / 9, p.weightKg * 0.6));
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, fat, carb };
}

// 1 kg vücut ağırlığı yaklaşık 7700 kcal.
const KCAL_PER_KG = 7700;

// Verilen kalori hedefinin haftalık kilo karşılığı (kg; eksi: kilo verme).
export function weeklyPace(p: BodyProfile, kcal = calculateGoals(p).kcal): number {
  return ((kcal - tdee(p)) * 7) / KCAL_PER_KG;
}

// Hedef kiloya bu tempoyla kaç hafta: hedefin yönü temponun yönüyle uyuşmuyorsa ya da fark yoksa null.
export function weeksToTarget(p: BodyProfile, targetKg: number, kcal?: number): number | null {
  const pace = weeklyPace(p, kcal);
  const diff = targetKg - p.weightKg;
  if (Math.abs(diff) < 0.5 || Math.abs(pace) < 0.05 || Math.sign(diff) !== Math.sign(pace)) return null;
  return Math.max(1, Math.round(diff / pace));
}

// Hedef kilonun seçilebileceği aralık. Kilo verirken sağlıklı alt sınırın (boya göre BKİ 18,5) altı seçilemez;
// aralık kalmıyorsa null döner ve hedef kilo sorulmaz.
export function targetRange(p: BodyProfile): { min: number; max: number; start: number } | null {
  const half = (n: number) => Math.round(n * 2) / 2;
  if (p.goal === 'cut') {
    const min = Math.max(35, Math.ceil(18.5 * (p.heightCm / 100) ** 2 * 2) / 2);
    const max = p.weightKg - 1;
    return max < min ? null : { min, max, start: Math.min(max, Math.max(min, half(p.weightKg * 0.93))) };
  }
  if (p.goal === 'bulk') return { min: p.weightKg + 1, max: Math.min(250, p.weightKg + 30), start: half(p.weightKg * 1.04 + 0.5) };
  return null;
}

// Günlük su hedefi: kg başına 35 ml, 250 ml'lik bardak sayısı olarak.
export function waterGoalGlasses(weightKg?: number) {
  if (!weightKg) return 10;
  return Math.max(6, Math.round((weightKg * 35) / 250));
}

export const GLASS_ML = 250;

export type WeightLog = { day: string; kg: number };

// Hedefe kalan miktar. Hedef aşıldıysa kalan 0, aşım ayrı döner (suçlayıcı olmayan dil için).
export function remaining(eaten: number, goal: number): { left: number; over: number } {
  const d = Math.round(goal - eaten);
  return d >= 0 ? { left: d, over: 0 } : { left: 0, over: -d };
}
