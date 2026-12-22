import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleMacros, scaleText } from './portion';

test('gramlı kayıt ölçeklenir', () => {
  assert.equal(scaleText('150 g Tavuk göğsü', 1.5), '225 g Tavuk göğsü');
  assert.equal(scaleText('200 g Pilav', 0.5), '100 g Pilav');
});

test('adetli kayıtta adet ve gram birlikte', () => {
  assert.equal(scaleText('2 adet (100 g) Yumurta', 1.5), '3 adet (150 g) Yumurta');
  assert.equal(scaleText('1 ölçek Whey', 2), '2 ölçek Whey');
});

test('miktarı olmayan metne çarpan eklenir', () => {
  assert.equal(scaleText('Menemen', 1.5), 'Menemen ×1,5');
});

test('makrolar ölçeklenir', () => {
  assert.deepEqual(scaleMacros({ kcal: 410, protein: 26, carb: 30, fat: 21 }, 0.5), { kcal: 205, protein: 13, carb: 15, fat: 10.5 });
});
