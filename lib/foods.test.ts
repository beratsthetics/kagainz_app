import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOODS } from './foods';
import { matchFood, portionOf } from './foodParse';

const findFood = (t: string) => matchFood(t);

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

test('kısa ad başka kelimenin içinde eşleşmez', () => {
  for (const text of ['balık', 'balkabağı', 'tonik', 'lorem']) assert.equal(findFood(text), null, text);
  for (const [text, key] of [['1 kaşık balı', 'honey'], ['ton', 'tuna'], ['sütlü', 'milk'], ['balık ekmek', 'balik_ekmek']]) assert.equal(findFood(text)?.key, key, text);
});

test('ev ölçüleri grama çevrilir', () => {
  const cases: [string, number][] = [
    ['1 tabak pilav', 200],
    ['bir kase yoğurt', 200],
    ['1 avuç badem', 30],
    ['2 dilim beyaz peynir', 60],
    ['yarım tabak makarna', 100],
    ['bir buçuk lahmacun', 180],
    ['1 buçuk porsiyon iskender', 600],
    ['1 tabak kuru fasulye', 250],
    ['1 kase yulaf', 50],
    ['1 tavuk göğsü', 150],
    ['2 yemek kaşığı zeytinyağı', 20],
    ['1 su bardağı süt', 200],
    ['10 badem', 12],
    ['20 zeytin', 80],
    ['3 yumurta', 150],
    ['150g tavuk göğsü', 150],
    ['tavuk göğsü 200 g', 200],
    ['0,5 kg çilek', 500],
    ['150 patates', 150],
    ['pilav', 100],
    ['2 pilav', 200],
    ['yarım yağlı süt', 200],
  ];
  for (const [text, grams] of cases) assert.equal(Math.round(portionOf(text, findFood(text)!).grams), grams, text);
});
