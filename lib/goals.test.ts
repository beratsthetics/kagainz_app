// Çalıştır: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bmr, calculateGoals, targetRange, tdee, weeklyPace, weeksToTarget, type BodyProfile } from './goals';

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

test('kalori açığı günlük alt sınırın altına inmez, harcamayı da aşmaz', () => {
  const small: BodyProfile = { sex: 'female', age: 45, heightCm: 158, weightKg: 52, activity: 'sedentary', goal: 'cut' };
  assert.equal(calculateGoals(small).kcal, 1200);
  const tiny = { ...small, age: 80, weightKg: 42, heightCm: 148 };
  assert.ok(calculateGoals(tiny).kcal <= Math.round(tdee(tiny) / 10) * 10);
});

test('hedef kiloya süre gerçek kalori açığından hesaplanır', () => {
  const cut = { ...man, goal: 'cut' as const };
  // 2759 kcal harcama, 2210 hedef: günde 549 açık, haftada yaklaşık 0,5 kg.
  assert.ok(Math.abs(weeklyPace(cut) + 0.5) < 0.01);
  assert.equal(weeksToTarget(cut, 75), 10);
  assert.equal(weeksToTarget(cut, 85), null);
  assert.equal(weeksToTarget(man, 75), null);
});

test('hedef kilo sağlıklı alt sınırın altına seçilemez', () => {
  assert.deepEqual(targetRange({ ...man, goal: 'cut' }), { min: 60, max: 79, start: 74.5 });
  assert.equal(targetRange({ ...man, goal: 'cut', weightKg: 60 }), null);
  assert.equal(targetRange(man), null);
  const bulk = targetRange({ ...man, goal: 'bulk' })!;
  assert.ok(bulk.min > 80 && bulk.start >= bulk.min && bulk.start <= bulk.max);
});
