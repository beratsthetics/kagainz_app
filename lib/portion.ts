import type { Macros } from './macros';

// Günlükteki bir kaydın porsiyonunu çarpanla değiştirir: makrolar ve metindeki miktar birlikte ölçeklenir.
// Metin "150 g Tavuk" ya da "2 adet (100 g) Yumurta" biçimindeyse sayılar güncellenir; değilse sona "×1,5" eklenir.

export const PORTION_FACTORS = [0.5, 0.75, 1.5, 2] as const;

const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
const parse = (s: string) => parseFloat(s.replace(',', '.'));

export function scaleMacros(m: Macros, factor: number): Macros {
  const r = (n: number) => Math.round(n * factor * 10) / 10;
  return { kcal: Math.round(m.kcal * factor), protein: r(m.protein), carb: r(m.carb), fat: r(m.fat) };
}

export function scaleText(text: string, factor: number): string {
  const lead = text.match(/^(\d+(?:[.,]\d+)?)(\s*(?:g|gr|gram|ml|adet|ölçek|kase|dilim|bardak|yemek kaşığı|tatlı kaşığı|porsiyon)\b)/i);
  if (!lead) return `${text.replace(/\s*×[\d,]+$/, '')} ×${fmt(factor)}`;
  let out = `${fmt(parse(lead[1]) * factor)}${lead[2]}${text.slice(lead[0].length)}`;
  out = out.replace(/\((\d+(?:[.,]\d+)?) g\)/, (_, g) => `(${Math.round(parse(g) * factor)} g)`);
  return out;
}
