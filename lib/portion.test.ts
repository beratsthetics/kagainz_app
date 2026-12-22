import assert from 'node:assert/strict';
import { test } from 'node:test';

import { gramsIn, scaleAmount } from './portion';

const base = (text: string) => ({ text, macros: { kcal: 410, protein: 26, carb: 30, fat: 21 } });

test('gramlı ve ölçülü kayıtta miktar metinde de değişir', () => {
  assert.equal(scaleAmount(base('200 g Pilav'), 0.75).text, '150 g Pilav');
  assert.equal(scaleAmount(base('2 dilim (60 g) Ekmek'), 1.5).text, '3 dilim (90 g) Ekmek');
  assert.equal(gramsIn('2 dilim (60 g) Ekmek'), 60);
});

test('serbest metne çarpan eklenir, ilk miktara dönünce aynen geri gelir', () => {
  const b = base('3 yumurta, 1 dilim ekmek');
  assert.equal(gramsIn(b.text), null);
  assert.equal(scaleAmount(b, 1.5).text, '3 yumurta, 1 dilim ekmek ×1,5');
  assert.deepEqual(scaleAmount(b, 1), b);
});

test('çok yiyecekli kayıtta yalnız ilk miktar değiştirilmez', () => {
  assert.equal(scaleAmount(base('200 g tavuk, 150 g pilav'), 1.5).text, '200 g tavuk, 150 g pilav ×1,5');
  assert.equal(gramsIn('100 g Ton balığı (konserve, suda)'), 100);
});

test('makrolar ölçeklenir', () => {
  assert.deepEqual(scaleAmount(base('x'), 0.5).macros, { kcal: 205, protein: 13, carb: 15, fat: 10.5 });
});
