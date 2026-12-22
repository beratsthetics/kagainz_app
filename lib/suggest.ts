import { FOODS, type Food } from './foods';
import type { Macros } from './macros';

// Günün kalan makrolarına uyan yiyecek önerileri. Önce protein açığını kapatmaya bakar,
// protein tamamsa kalan kaloriye uyan hafif bir atıştırmalık önerir.

export type Idea = { food: Food; grams: number; label: string; macros: Macros };

const round1 = (n: number) => Math.round(n * 10) / 10;

export function portionMacros(food: Food, grams: number): Macros {
  const f = grams / 100;
  const m = food.per100g;
  return { kcal: Math.round(m.kcal * f), protein: round1(m.protein * f), carb: round1(m.carb * f), fat: round1(m.fat * f) };
}

function portion(food: Food, grams: number): { grams: number; label: string } {
  if (food.unitGrams && food.unitName) {
    const n = Math.max(1, Math.min(4, Math.round(grams / food.unitGrams)));
    return { grams: n * food.unitGrams, label: `${n} ${food.unitName}` };
  }
  const g = Math.max(25, Math.min(400, Math.round(grams / 25) * 25));
  return { grams: g, label: `${g} g` };
}

export function remainingOf(goals: Macros, eaten: Macros): Macros {
  return {
    kcal: Math.max(0, goals.kcal - eaten.kcal),
    protein: Math.max(0, goals.protein - eaten.protein),
    carb: Math.max(0, goals.carb - eaten.carb),
    fat: Math.max(0, goals.fat - eaten.fat),
  };
}

// Öğüne uygun yiyecekler öne çıkar: kahvaltıda yumurta/yoğurt, akşamda tavuk/pilav gibi.
const MEAL_HINT: Record<string, RegExp> = {
  breakfast: /yumurta|yoğurt|peynir|lor|süt|yulaf|ekmek|zeytin|whey|protein/i,
  lunch: /tavuk|köfte|pilav|mercimek|nohut|bulgur|kıyma|makarna|dana/i,
  dinner: /tavuk|somon|köfte|kıyma|mercimek|nohut|dana|hindi/i,
  snack: /yoğurt|badem|fıstık|ceviz|muz|whey|protein|lor|süt|kefir|yulaf|elma/i,
};

export function suggestFoods(remaining: Macros, limit = 3, meal?: string): Idea[] {
  if (remaining.kcal < 100) return [];
  const proteinLed = remaining.protein >= 15;
  // Tek seferde en fazla ~35 g protein ya da ~300 kcal önerilir.
  const wantProtein = Math.min(remaining.protein, 35);
  const wantKcal = Math.min(remaining.kcal, 300);
  const pool = FOODS.filter((f) => f.category !== 'içecek' && f.per100g.fat < 60 && f.per100g.kcal >= 30);
  const scored: { idea: Idea; score: number }[] = [];
  for (const food of pool) {
    const m = food.per100g;
    if (proteinLed && m.protein < 8) continue;
    const grams = proteinLed ? (wantProtein / m.protein) * 100 : (wantKcal / m.kcal) * 100;
    const p = portion(food, grams);
    const macros = portionMacros(food, p.grams);
    if (macros.kcal > remaining.kcal + 40 || macros.fat > remaining.fat + 8) continue;
    let score: number;
    if (proteinLed) {
      // Protein yoğunluğu (kcal başına) yüksek olan öne çıksın; hedeften sapma cezalı.
      score = (macros.protein / Math.max(macros.kcal, 1)) * 3 - Math.abs(macros.protein - wantProtein) / wantProtein;
    } else {
      // Kalan makroların oranına en çok benzeyen porsiyon kazanır.
      const k = wantKcal / Math.max(remaining.kcal, 1);
      const diff = Math.abs(macros.carb - remaining.carb * k) + Math.abs(macros.fat - remaining.fat * k) + Math.abs(macros.protein - remaining.protein * k);
      score = -diff / Math.max(wantKcal / 4, 1) - Math.abs(macros.kcal - wantKcal) / wantKcal;
    }
    if (meal && MEAL_HINT[meal]?.test(food.name)) score += 1.2;
    scored.push({ idea: { food, grams: p.grams, label: p.label, macros }, score });
  }
  scored.sort((a, b) => b.score - a.score);
  // Aynı yemeğin varyantları listeyi doldurmasın: ilk sözcüğe göre tekilleştir.
  const seen = new Set<string>();
  const out: Idea[] = [];
  for (const s of scored) {
    const head = s.idea.food.name.split(/[\s(]/)[0].toLocaleLowerCase('tr-TR');
    if (seen.has(head)) continue;
    seen.add(head);
    out.push(s.idea);
    if (out.length >= limit) break;
  }
  return out;
}
