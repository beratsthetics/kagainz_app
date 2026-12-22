import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remainingOf, suggestFoods } from './suggest';

test('kalan kalori azsa öneri yok', () => {
  assert.deepEqual(suggestFoods({ kcal: 60, protein: 20, carb: 5, fat: 2 }), []);
});

test('protein açığı varsa protein ağırlıklı, kaloriyi aşmayan öneriler', () => {
  const r = { kcal: 600, protein: 60, carb: 50, fat: 20 };
  const ideas = suggestFoods(r);
  assert.equal(ideas.length, 3);
  for (const i of ideas) {
    assert.ok(i.macros.kcal <= r.kcal + 40);
    assert.ok(i.macros.protein >= 8, `${i.food.name} ${i.macros.protein}`);
  }
});

test('protein tamamsa kaloriye göre öneri gelir', () => {
  const ideas = suggestFoods({ kcal: 250, protein: 0, carb: 40, fat: 10 });
  assert.ok(ideas.length > 0);
});

test('remainingOf negatife düşmez', () => {
  const r = remainingOf({ kcal: 2000, protein: 150, carb: 200, fat: 60 }, { kcal: 2500, protein: 100, carb: 300, fat: 60 });
  assert.equal(r.kcal, 0);
  assert.equal(r.protein, 50);
});
