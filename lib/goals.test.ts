// Çalıştır: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bmr, calculateGoals, tdee, weeksToTarget, type BodyProfile } from './goals';

const man: BodyProfile = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'maintain' };

test('Mifflin-St Jeor bazal metabolizma', () => {
  // 10*80 + 6.25*180 - 5*30 + 5 = 1780
  assert.equal(bmr(man), 1780);
  // Kadında -161: 1780 - 166 = 1614
  assert.equal(bmr({ ...man, sex: 'female' }), 1614);
});

test('TDEE hareket katsayısıyla çarpılır', () => {
  assert.equal(Math.round(tdee(man)), Math.round(1780 * 1.55));
});

test('koru hedefinde kalori TDEE, 10 kcal yuvarlanır', () => {
  const g = calculateGoals(man);
  assert.equal(g.kcal, Math.round((1780 * 1.55) / 10) * 10);
  assert.equal(g.protein, Math.round(80 * 1.8));
});

test('yağ yakmada kalori %20 düşer, protein kg başına 2,2 g', () => {
  const g = calculateGoals({ ...man, goal: 'cut' });
  assert.equal(g.kcal, Math.round((1780 * 1.55 * 0.8) / 10) * 10);
  assert.equal(g.protein, 176);
});

test('makrolar kaloriyi aşmaz, karbonhidrat negatif olmaz', () => {
  for (const goal of ['cut', 'maintain', 'recomp', 'bulk'] as const) {
    const g = calculateGoals({ ...man, goal });
    assert.ok(g.carb >= 0);
    assert.ok(g.protein * 4 + g.carb * 4 + g.fat * 9 <= g.kcal + 4);
    assert.ok(g.fat >= 80 * 0.6 - 0.5);
  }
});

test('hedef kiloya tahmini süre', () => {
  assert.equal(weeksToTarget('cut', 80, 75), 10);
  assert.equal(weeksToTarget('bulk', 70, 73), 12);
  assert.equal(weeksToTarget('cut', 80, 85), null);
  assert.equal(weeksToTarget('maintain', 80, 75), null);
  assert.equal(weeksToTarget('cut', 80, 79.8), null);
});
