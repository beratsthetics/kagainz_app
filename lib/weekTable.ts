import type { MealSlot, SavedMeal } from './daily';
import { parseMeal } from './macros';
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

export function dayKcal(table: WeekTable, day: number): number {
  return PLAN_SLOTS.reduce((sum, slot) => sum + (table[cellKey(day, slot)]?.macros.kcal ?? 0), 0);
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
