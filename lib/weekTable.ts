import type { MealSlot, SavedMeal } from './daily';
import { parseMeal, type Macros } from './macros';
import { macrosOf, PLAN_SLOTS, type PlanDay } from './mealplan';

// Üyenin kendi yazdığı haftalık öğün tablosu. Anahtar gün ve öğündür ("0-breakfast", 0 = Pazartesi);
// tarih taşımaz, her hafta aynı tablo geçerlidir.
export type WeekTable = Record<string, SavedMeal>;
type Meal = Omit<SavedMeal, 'id'>;

export const cellKey = (day: number, slot: MealSlot) => `${day}-${slot}`;
export const todayIndex = (date = new Date()) => (date.getDay() + 6) % 7;

// Aynı öğünü bir ya da birkaç güne yazar; meal null ise o hücreleri boşaltır.
export function writeCells(table: WeekTable, days: number[], slot: MealSlot, meal: Meal | null): WeekTable {
  const next = { ...table };
  for (const d of days) {
    const key = cellKey(d, slot);
    if (meal) next[key] = { id: key, text: meal.text, macros: meal.macros };
    else delete next[key];
  }
  return next;
}

// Yalnız boş hücrelere hazır menüyü yazar; üyenin yazdığına dokunmaz.
export function fillEmpty(table: WeekTable, plan: PlanDay[]): WeekTable {
  const next = { ...table };
  plan.forEach((day, d) =>
    day.meals.forEach((m) => {
      const key = cellKey(d, m.slot);
      if (!next[key]) next[key] = { id: key, text: m.items.map((i) => i.label).join(', '), macros: m.macros };
    }),
  );
  return next;
}

// Bir günün bütün öğünlerini başka günlere yazar; o günlerin eski öğünleri bununla değişir.
export function copyDay(table: WeekTable, from: number, to: number[]): WeekTable {
  return PLAN_SLOTS.reduce((t, slot) => writeCells(t, to.filter((d) => d !== from), slot, table[cellKey(from, slot)] ?? null), table);
}

export function dayTotal(table: WeekTable, day: number): Macros {
  return PLAN_SLOTS.reduce<Macros>(
    (sum, slot) => {
      const m = table[cellKey(day, slot)]?.macros;
      return m ? { kcal: sum.kcal + m.kcal, protein: sum.protein + m.protein, carb: sum.carb + m.carb, fat: sum.fat + m.fat } : sum;
    },
    { kcal: 0, protein: 0, carb: 0, fat: 0 },
  );
}

// Günün hedefe farkı: hedefin %7'si içindeki gün uygundur (0), dışında eksik (-) ya da fazla (+) kalori döner.
export function goalGap(kcal: number, goal: number): number {
  return Math.abs(kcal - goal) <= goal * 0.07 ? 0 : Math.round(kcal - goal);
}

// Alışveriş listesi için: tablodaki yazıları yiyecek ve grama çevirir. Listede olmayan yiyecekler ayrıca döner.
export function tablePlan(table: WeekTable): { days: PlanDay[]; unknown: string[][] } {
  const unknown: string[][] = [];
  const days = Array.from({ length: 7 }, (_, d) => {
    unknown[d] = [];
    const meals = PLAN_SLOTS.map((slot) => {
      const lines = parseMeal(table[cellKey(d, slot)]?.text ?? '');
      unknown[d].push(...lines.filter((l) => !l.food).map((l) => l.input));
      const items = lines.flatMap((l) => (l.food ? [{ key: l.food.key, name: l.food.name, grams: l.grams, label: l.input }] : []));
      return { slot, items, macros: macrosOf(items) };
    });
    return { meals, totals: macrosOf(meals.flatMap((m) => m.items)) };
  });
  return { days, unknown };
}
