import { matchFood, portionOf } from './foodParse';
import type { Food } from './foods';
import { tx } from './i18n';

export type Macros = { kcal: number; protein: number; fat: number; carb: number };

export type MacroLine = {
  input: string;
  food: Food | null;
  grams: number;
  // Yazılan ölçü (dilim, kase, adet): günlükte miktar aynı ölçüyle değiştirilir.
  unitName?: string;
  unitGrams?: number;
  macros: Macros;
};

export function findFood(text: string): Food | null {
  return matchFood(text, tx);
}

function scale(food: Food, grams: number): Macros {
  const f = grams / 100;
  const p = food.per100g;
  return {
    kcal: Math.round(p.kcal * f),
    protein: round1(p.protein * f),
    fat: round1(p.fat * f),
    carb: round1(p.carb * f),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const ZERO: Macros = { kcal: 0, protein: 0, fat: 0, carb: 0 };

// "150g tavuk göğsü", "2 yumurta", "1 tabak pilav", "yarım muz"
export function parseLine(raw: string): MacroLine {
  const input = raw.trim();
  const food = findFood(input);
  if (!food) return { input, food: null, grams: 0, macros: ZERO };
  const { grams, unitName, unitGrams } = portionOf(input, food);
  return { input, food, grams, unitName, unitGrams, macros: scale(food, grams) };
}

// Virgül, yeni satır, "ve"/"and" ve "+" ile ayrılmış öğün metnini satırlara böler. Parantez içindeki virgül
// adın parçasıdır ("ton balığı (konserve, suda)").
export function parseMeal(text: string): MacroLine[] {
  return text
    .split(/\n|,(?!\d)(?![^()]*\))|\+|\bve\b|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(parseLine);
}

export function sumMacros(lines: MacroLine[]): Macros {
  return lines.reduce(
    (acc, l) => ({
      kcal: acc.kcal + l.macros.kcal,
      protein: round1(acc.protein + l.macros.protein),
      fat: round1(acc.fat + l.macros.fat),
      carb: round1(acc.carb + l.macros.carb),
    }),
    ZERO,
  );
}
