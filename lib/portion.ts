import type { Macros } from './macros';

// Günlükteki bir kaydın miktarını sonradan değiştirme. Her değişiklik kaydın ilk hâlinden (base) hesaplanır:
// art arda oynamak yuvarlama hatası biriktirmez, ilk miktara dönünce ilk değerler aynen geri gelir.
export type Amount = { text: string; macros: Macros };

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const num = (s: string) => parseFloat(s.replace(',', '.'));

// "200 g Pilav" ya da "2 dilim (60 g) Ekmek": kaydın toplam gramı. Serbest yazılan metinde null.
export function gramsIn(text: string): number | null {
  // Birden çok yiyecekli kayıtta ilk gram bütün kaydın gramı değildir.
  if (/,\s|\+|\sve\s/.test(text.replace(/^[^()]*\([\d.,]+ g\)/, '').replace(/\([^)]*\)/g, ''))) return null;
  const m = text.match(/^(\d+(?:[.,]\d+)?) g /) ?? text.match(/^\d+(?:[.,]\d+)? [^\d()]+\((\d+(?:[.,]\d+)?) g\) /);
  return m ? num(m[1]) : null;
}

export function scaleAmount(base: Amount, factor: number): Amount {
  if (factor === 1) return base;
  const r = (n: number) => Math.round(n * factor * 10) / 10;
  const m = base.macros;
  const macros = { kcal: Math.round(m.kcal * factor), protein: r(m.protein), carb: r(m.carb), fat: r(m.fat) };
  let text: string;
  if (gramsIn(base.text) == null) text = `${base.text} ×${fmt(factor)}`;
  else if (/^\d+(?:[.,]\d+)? g /.test(base.text)) text = base.text.replace(/^[\d.,]+/, fmt(Math.round(num(base.text) * factor)));
  else
    text = base.text
      .replace(/^[\d.,]+/, (q) => fmt(num(q) * factor))
      .replace(/\(([\d.,]+) g\)/, (_, g) => `(${Math.round(num(g) * factor)} g)`);
  return { text, macros };
}
