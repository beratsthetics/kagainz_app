import { FOODS, type Food } from './foods';

// Yazılan öğünü ("1 tabak pilav, 2 dilim peynir, bir avuç badem") yiyecek ve grama çevirir.
// Saf fonksiyonlar: dil sözlüğüne bağlı değil, çevrilmiş ad dışarıdan verilir (lib/macros.ts).

const lower = (s: string) => s.toLocaleLowerCase('tr-TR').trim();
const isLetter = (c: string | undefined) => !!c && /[\p{L}]/u.test(c);

// Kısa takma adlar (bal, ton, lor, süt) başka kelimelerin başında da geçer: "balık" bal değildir.
// Bu yüzden üç harfe kadar olanlarda kelimenin kalanı yalnız bir Türkçe ek olabilir.
const SHORT_SUFFIX = /^(?:[ıiuü]|y[ıiuü]|n[ıiuü]n|l[ıiuü]|s[ıiuü]|l[ae]r|s)?$/;

function matches(text: string, alias: string): boolean {
  for (let i = text.indexOf(alias); i >= 0; i = text.indexOf(alias, i + 1)) {
    if (isLetter(text[i - 1])) continue;
    if (alias.length > 3) return true;
    const rest = text.slice(i + alias.length).match(/^\p{L}*/u)![0];
    if (SHORT_SUFFIX.test(rest)) return true;
  }
  return false;
}

// En uzun eşleşen takma ad kazanır ("yumurta akı" > "yumurta").
export function matchFood(text: string, translate: (name: string) => string = (n) => n): Food | null {
  const t = lower(text);
  let best: { food: Food; len: number } | null = null;
  for (const food of FOODS) {
    // İngilizcede yemeğin çevrilmiş adı da takma ad sayılır ("Rice (cooked)" -> "rice").
    const en = translate(food.name);
    const aliases = en === food.name ? food.aliases : [...food.aliases, en.replace(/\s*\(.*\)/, '').toLowerCase()];
    for (const alias of aliases) if ((!best || alias.length > best.len) && matches(t, alias)) best = { food, len: alias.length };
  }
  return best?.food ?? null;
}

// Ev ölçüleri: yiyeceğin kendi ölçüsü yoksa kullanılan ortalama gramlar.
const MEASURES: Record<string, { grams: number; words: string[] }> = {
  'yemek kaşığı': { grams: 15, words: ['yemek kaşığı', 'yemek kasigi', 'çorba kaşığı', 'kaşık', 'kasik', 'tbsp', 'tablespoons', 'tablespoon'] },
  'tatlı kaşığı': { grams: 8, words: ['tatlı kaşığı', 'tatli kasigi'] },
  'çay kaşığı': { grams: 5, words: ['çay kaşığı', 'cay kasigi', 'tsp', 'teaspoons', 'teaspoon'] },
  'çay bardağı': { grams: 100, words: ['çay bardağı', 'cay bardagi'] },
  bardak: { grams: 200, words: ['su bardağı', 'su bardagi', 'bardak', 'glasses', 'glass', 'cups', 'cup'] },
  fincan: { grams: 100, words: ['fincan'] },
  kase: { grams: 200, words: ['kase', 'kâse', 'bowls', 'bowl'] },
  tabak: { grams: 200, words: ['tabak', 'plates', 'plate'] },
  kepçe: { grams: 100, words: ['kepçe', 'kepce'] },
  avuç: { grams: 30, words: ['avuç', 'avuc', 'handfuls', 'handful'] },
  dilim: { grams: 30, words: ['dilim', 'slices', 'slice'] },
  porsiyon: { grams: 150, words: ['porsiyon', 'servings', 'serving'] },
  ölçek: { grams: 30, words: ['ölçek', 'olcek', 'scoops', 'scoop'] },
  kutu: { grams: 330, words: ['kutu', 'cans', 'can'] },
  şişe: { grams: 500, words: ['şişe', 'sise', 'bottles', 'bottle'] },
  adet: { grams: 100, words: ['adet', 'tane', 'parça', 'pieces', 'piece'] },
};
const WORDS = Object.entries(MEASURES)
  .flatMap(([unit, m]) => m.words.map((word) => ({ unit, word })))
  .sort((a, b) => b.word.length - a.word.length);

// Hacmi hafif ya da tanesi bilinen yiyecekler: ortalama ölçü yanıltıcı olurdu (1 kase yulaf 200 g değil).
const OWN: Record<string, Record<string, number>> = {
  oats: { kase: 50, bardak: 90, 'yemek kaşığı': 10 },
  granola: { kase: 50, bardak: 100, 'yemek kaşığı': 10 },
  misir_gevregi: { kase: 30, bardak: 30 },
  marul: { kase: 50, tabak: 60 },
  roka: { kase: 40, tabak: 40 },
  ispanak: { kase: 40 },
  almond: { adet: 1.2, 'yemek kaşığı': 10 },
  findik: { adet: 1.2, 'yemek kaşığı': 10 },
  walnut: { adet: 5 },
  chicken_breast: { adet: 150 },
  tavuk_gogsu_cig: { adet: 180 },
  salmon: { adet: 150 },
  biftek: { adet: 180 },
  hindi_gogsu: { adet: 150 },
  levrek: { adet: 200 },
  cilek: { adet: 12 },
  kiraz: { adet: 8 },
  karides: { adet: 10 },
  karpuz: { dilim: 250 },
  kavun: { dilim: 200 },
  ananas: { dilim: 80 },
};

export type Portion = { grams: number; qty: number; unitName?: string; unitGrams?: number };

const GRAMS = /^(?:gram|gr|g|ml)(?!\p{L})/u;
const KILO = /^(?:kg|kilo)(?!\p{L})/u;
const NUMBERS: [string, number][] = [['bir buçuk', 1.5], ['yarım', 0.5], ['çeyrek', 0.25], ['bir', 1], ['iki', 2], ['üç', 3], ['dört', 4], ['beş', 5], ['altı', 6]];

function measureGrams(food: Food, unit: string): number {
  const own = OWN[food.key]?.[unit];
  if (own) return own;
  if (food.unitGrams) {
    if (food.unitName === unit) return food.unitGrams;
    // Porsiyonu belli yemekte (çorba, kuru fasulye, lahmacun) tabak, kase ve porsiyon o porsiyondur.
    if (food.unitGrams >= 100 && ['porsiyon', 'tabak', 'kase'].includes(unit) && food.category === 'yemek') return food.unitGrams;
    if (unit === 'adet') return food.unitGrams;
  }
  return MEASURES[unit].grams;
}

export function portionOf(input: string, food: Food): Portion {
  let text = lower(input).replace(/%\s*\d+/g, '').replace(/(\d),(\d)/g, '$1.$2');
  if (!/\d/.test(text)) {
    for (const [word, n] of NUMBERS) {
      const i = text.search(new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'u'));
      // "yarım yağlı süt" miktar değil, ürün adı.
      if (i < 0 || (word === 'yarım' && /^\s+yağlı/.test(text.slice(i + word.length)))) continue;
      text = `${text.slice(0, i)}${n}${text.slice(i + word.length)}`;
      break;
    }
  }
  const num = text.match(/(\d+(?:\.\d+)?)\s*(buçuk)?\s*/);
  const qty = num ? parseFloat(num[1]) + (num[2] ? 0.5 : 0) : 1;
  const after = num ? text.slice(num.index! + num[0].length) : text;
  if (num && GRAMS.test(after)) return { grams: qty, qty };
  if (num && KILO.test(after)) return { grams: qty * 1000, qty };

  const unit = WORDS.find((w) => after.startsWith(w.word) && !isLetter(after[w.word.length]))?.unit;
  if (unit) {
    const unitGrams = measureGrams(food, unit);
    return { grams: qty * unitGrams, qty, unitName: unit, unitGrams };
  }
  const piece = OWN[food.key]?.adet;
  const unitGrams = piece ?? food.unitGrams;
  // Birimsiz büyük sayı gramdır ("150 patates"); tanesi hafif olanlarda adet kalır ("20 zeytin").
  if (num && qty >= 20 && !(unitGrams && unitGrams < 15)) return { grams: qty, qty };
  // Birim yazılmadıysa yiyeceğin kendi ölçüsü; yoksa bir porsiyon (yemek 150 g, diğerleri 100 g).
  const name = piece ? 'adet' : food.unitName;
  // Yalnız adı yazılan hafif şey (badem) tek tane değil, küçük bir porsiyon sayılır.
  if (!num && piece && piece < 15) return { grams: 30, qty: 1 };
  if (unitGrams) return { grams: qty * unitGrams, qty, unitName: name, unitGrams };
  return num ? { grams: qty * 100, qty, unitName: 'porsiyon', unitGrams: 100 } : { grams: 100, qty };
}
