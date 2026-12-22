import { FOODS } from './foods';
import type { Macros } from './macros';
import type { Amount } from './portion';

// "Kalanına ne uyar": önce üyenin zaten yediği şeyler, yetmezse öğüne göre seçilmiş sofralık porsiyonlar.
// Veritabanının tamamı taranmaz; yoksa öğle yemeğine kazein tozu gibi öneriler çıkıyor.
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Idea = Amount & { own: boolean };

// [yiyecek, gram, öğünler]
const PICKS: [string, number, Meal[]][] = [
  ['menemen', 250, ['breakfast']],
  ['egg', 150, ['breakfast', 'snack']],
  ['cottage', 150, ['breakfast', 'snack']],
  ['protein_yogurt', 150, ['breakfast', 'snack']],
  ['greek_yogurt', 200, ['breakfast', 'snack']],
  ['kefir', 200, ['breakfast', 'snack']],
  ['banana', 120, ['breakfast', 'snack']],
  ['whey', 30, ['snack', 'breakfast']],
  ['tuna', 120, ['lunch', 'snack']],
  ['chicken_breast', 150, ['lunch', 'dinner']],
  ['izgara_tavuk', 150, ['lunch', 'dinner']],
  ['tavuk_sote', 250, ['lunch', 'dinner']],
  ['tavuk_sis', 200, ['lunch', 'dinner']],
  ['kofte', 150, ['lunch', 'dinner']],
  ['salmon', 150, ['dinner', 'lunch']],
  ['levrek', 200, ['dinner']],
  ['kuru_fasulye', 250, ['lunch', 'dinner']],
  ['mercimek_soup', 250, ['lunch', 'dinner']],
  ['cacik', 200, ['lunch', 'dinner', 'snack']],
  ['ayran', 200, ['lunch', 'snack']],
  ['almond', 30, ['snack']],
];

// Porsiyonun kalana ne kadar uyduğu: protein açığını az kaloriyle kapatan öne geçer, taşan elenir.
function fit(m: Macros, left: Macros): number | null {
  if (m.kcal <= 0 || m.kcal > left.kcal + 40 || m.fat > left.fat + 10) return null;
  const want = Math.min(left.protein, 40);
  if (want < 15) return 1 - Math.abs(m.kcal - Math.min(left.kcal, 300)) / 300;
  const covered = Math.min(m.protein, want) / want;
  return covered < 0.25 ? null : covered + (m.protein * 4) / m.kcal;
}

export function suggest(left: Macros, meal: Meal, mine: Amount[], name: (s: string) => string = (s) => s, limit = 3): Idea[] {
  if (left.kcal < 80) return [];
  const rank = (list: Idea[]) =>
    list
      .map((idea) => ({ idea, score: fit(idea.macros, left) }))
      .filter((x): x is { idea: Idea; score: number } => x.score != null)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.idea);
  const own = rank(mine.map((a) => ({ text: a.text, macros: a.macros, own: true }))).slice(0, 2);
  const picks = rank(
    PICKS.filter(([, , meals]) => meals.includes(meal)).flatMap(([key, grams]) => {
      const f = FOODS.find((x) => x.key === key);
      if (!f) return [];
      const r = (n: number) => Math.round((n * grams) / 10) / 10;
      const p = f.per100g;
      const macros = { kcal: Math.round((p.kcal * grams) / 100), protein: r(p.protein), carb: r(p.carb), fat: r(p.fat) };
      return [{ text: `${grams} g ${name(f.name)}`, macros, own: false }];
    }),
  );
  return [...own, ...picks].slice(0, limit);
}
