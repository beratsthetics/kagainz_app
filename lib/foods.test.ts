import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS } from './foods';

// macros.ts'deki findFood ile aynı kural (en uzun eşleşen takma ad kazanır); i18n'e bağlı olmadan.
const lower = (s: string) => s.toLocaleLowerCase('tr-TR');
function findFood(text: string) {
  const t = lower(text);
  let best: { key: string; len: number } | null = null;
  for (const f of FOODS) for (const a of f.aliases) if (t.includes(a) && (!best || a.length > best.len)) best = { key: f.key, len: a.length };
  return best;
}

test('her yemeğin anahtarı tek', () => {
  const keys = FOODS.map((f) => f.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('her takma ad kendi yemeğini bulur', () => {
  for (const f of FOODS) {
    for (const a of f.aliases) assert.equal(findFood(a)?.key, f.key, `"${a}" -> ${findFood(a)?.key}`);
  }
});

// 4 kcal protein/karbonhidrat, 9 kcal yağ. Lifli gıdalarda etiket kalorisi biraz düşük çıkar, o yüzden pay var.
test('kalori makrolarla tutarlı', () => {
  for (const f of FOODS) {
    const m = f.per100g;
    const est = 4 * m.protein + 4 * m.carb + 9 * m.fat;
    assert.ok(Math.abs(m.kcal - est) <= Math.max(16, m.kcal * 0.15), `${f.key}: ${m.kcal} kcal, makrolardan ${est.toFixed(0)}`);
    assert.ok(m.protein + m.fat + m.carb <= 100, `${f.key}: 100 g'dan fazla makro`);
  }
});

test('sporcu ürünleri ve yeni yemekler doğru eşleşir', () => {
  for (const [text, key] of [
    ['1 ölçek kreatin', 'kreatin'],
    ['1 ölçek whey izolat', 'whey_isolate'],
    ['2 kuru kayısı', 'kuru_kayisi'],
    ['patates kızartması', 'patates_kizartmasi'],
    ['1 bardak yarım yağlı süt', 'sut_az_yagli'],
    ['sütlü kahve', 'latte'],
    ['kabak çekirdeği', 'kabak_cekirdegi'],
  ]) assert.equal(findFood(text)?.key, key, text);
});
