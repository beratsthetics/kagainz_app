import { foodByKey, FOODS, type Food } from './foods';
import { parseMeal } from './macros';

// Yiyeceğin resmi (components/Emoji.tsx'teki 3D set). Önce anahtar, sonra addaki kelimeye bakılır.
const PLATE = '🍽';

const RULES: [RegExp, string][] = [
  [/çorba/, '🍲'],
  [/menemen|omlet|çılbır|sucuklu yumurta/, '🍳'],
  [/yumurta/, '🥚'],
  [/hamburger/, '🍔'],
  [/pizza|lahmacun|pide/, '🍕'],
  [/dürüm|tantuni|çiğ köfte/, '🌯'],
  [/döner|iskender|kokoreç|lavaş|bazlama|gözleme/, '🥙'],
  [/tost|balık ekmek/, '🥪'],
  [/simit|açma/, '🥯'],
  [/poğaça|börek|böreği|pişi/, '🥐'],
  [/mantı|sarma|dolma/, '🥟'],
  [/pilavlı|tavuklu pilav/, '🍚'],
  [/köfte|mücver/, '🧆'],
  [/patates kızartması|cips/, '🍟'],
  [/tatlı patates/, '🍠'],
  [/kumpir|patates/, '🥔'],
  [/kızartma|hünkar|imam|karnıyarık|patlıcan/, '🍆'],
  [/güveç|sote|kebabı|türlü|kapuska|ıspanak yemeği|pırasa/, '🥘'],
  [/tavuk|hindi/, '🍗'],
  [/kebap|biftek|kuzu|kıyma|sucuk/, '🥩'],
  [/karides|midye/, '🦐'],
  [/somon|balığı|levrek|hamsi|sardalya|uskumru/, '🐟'],
  [/çoban|kısır|marul|roka|salata\b/, '🥗'],
  [/ezme(?!si)|domates/, '🍅'],
  [/salatalık/, '🥒'],
  [/ıspanak|lahana/, '🥬'],
  [/brokoli|karnabahar/, '🥦'],
  [/havuç/, '🥕'],
  [/biber/, '🫑'],
  [/kabak(?! çek)/, '🥒'],
  [/soğan/, '🧅'],
  [/mantar/, '🍄'],
  [/mısır \(/, '🌽'],
  [/makarna|erişte/, '🍝'],
  [/pirinç patlağı/, '🍪'],
  [/pirinç|bulgur|kinoa|kuskus/, '🍚'],
  [/fasulye|nohut|mercimek|barbunya|bezelye|humus|leblebi/, '🫘'],
  [/yulaf|granola|gevreği|chia|keten|puding/, '🥣'],
  [/yoğurt|cacık|haydari/, '🥣'],
  [/pankek/, '🥞'],
  [/ekme[kğ]|\bun\b|unu/, '🍞'],
  [/dondurma/, '🍨'],
  [/sütlaç|muhallebi/, '🍮'],
  [/çikolata|protein bar/, '🍫'],
  [/baklava|künefe|revani|lokma|tulumba|helva/, '🍰'],
  [/tereyağı/, '🧈'],
  [/peynir|labne/, '🧀'],
  [/zeytin/, '🫒'],
  [/avokado/, '🥑'],
  [/fıstı|kaju/, '🥜'],
  [/badem|ceviz|fındık|çekirdeği|hurma|incir/, '🌰'],
  [/bal\b|pekmez|reçel|tahin/, '🍯'],
  [/muz/, '🍌'],
  [/elma/, '🍎'],
  [/armut/, '🍐'],
  [/portakal suyu|meyve suyu|limonata|şalgam/, '🧃'],
  [/portakal|mandalina/, '🍊'],
  [/çilek/, '🍓'],
  [/üzüm/, '🍇'],
  [/karpuz/, '🍉'],
  [/kavun/, '🍈'],
  [/kivi/, '🥝'],
  [/şeftali|kayısı/, '🍑'],
  [/ananas/, '🍍'],
  [/yaban mersini/, '🫐'],
  [/kiraz|\bnar\b/, '🍒'],
  [/çay/, '🍵'],
  [/kahve|latte|salep|boza/, '☕'],
  [/kefir|ayran|süt/, '🥛'],
  [/protein|kazein|gainer|kreatin|whey|kola|içece|jeli|maden/, '🥤'],
];

const artOf = (f: Food) => RULES.find(([re]) => re.test(f.name.toLocaleLowerCase('tr-TR')))?.[1] ?? PLATE;
const ART = new Map(FOODS.map((f) => [f.key, artOf(f)]));

export const foodArt = (key: string) => ART.get(key) ?? PLATE;

// Öğünün resimleri: kalorisi en çok yiyecek başta, aynı resim bir kez. Yağ yemeğin yüzü olmaz, sona kalır.
export function mealArt(text: string): string[] {
  const lines = parseMeal(text)
    .filter((l) => l.food)
    .sort((a, b) => Number(isOil(a.food!)) - Number(isOil(b.food!)) || b.macros.kcal - a.macros.kcal);
  const art = [...new Set(lines.map((l) => foodArt(l.food!.key)))];
  return art.length ? art : [PLATE];
}
const isOil = (f: Food) => f.per100g.fat > 75;

// Tablo penceresinde dokunarak eklenen yiyecekler: öğüne göre, bir porsiyonun gramıyla.
const PALETTE = {
  breakfast: [['egg', 150], ['menemen', 250], ['oats', 60], ['wholewheat_bread', 60], ['white_cheese', 40], ['zeytin', 30], ['greek_yogurt', 200], ['tomato', 120], ['cucumber', 100], ['banana', 120], ['honey', 20], ['milk', 200]],
  lunch: [['chicken_breast', 150], ['kofte', 150], ['tuna', 120], ['rice', 150], ['bulgur', 150], ['pasta', 200], ['kuru_fasulye', 250], ['mercimek_soup', 250], ['coban_salata', 150], ['yogurt', 150], ['ayran', 200], ['bread', 60]],
  dinner: [['salmon', 150], ['biftek', 150], ['chicken_breast', 150], ['levrek', 200], ['kofte', 150], ['potato', 200], ['rice', 150], ['bulgur', 150], ['brokoli', 150], ['coban_salata', 150], ['mercimek_soup', 250], ['cacik', 200]],
  snack: [['whey', 30], ['banana', 120], ['apple', 180], ['almond', 30], ['walnut', 30], ['greek_yogurt', 200], ['peanut_butter', 20], ['protein_bar', 60], ['kefir', 200], ['cottage', 150], ['cilek', 150], ['bitter', 20]],
} satisfies Record<string, [string, number][]>;

export const palette = (slot: keyof typeof PALETTE) => PALETTE[slot].map(([key, grams]) => ({ food: foodByKey(key as string)!, grams: grams as number }));
