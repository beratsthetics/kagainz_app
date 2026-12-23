// Çalıştır: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { needsRecalc, toGoal, weeklyRate, weightTrend, sparkline } from './weight';

const day = (n: number) => new Date(Date.UTC(2026, 10, 1 + n)).toISOString().slice(0, 10);

test('trend: son 7 günün ortalaması', () => {
  const logs = [80, 81, 79, 80, 82, 78, 80, 90].map((kg, i) => ({ day: day(i), kg }));
  const t = weightTrend(logs);
  assert.equal(t[0], 80);
  assert.equal(t[6], 80);
  // 8. gün ilk günü pencereden çıkarır: (81+79+80+82+78+80+90)/7 = 81.43
  assert.equal(t[7], 81.4);
});

test('haftalık hız: günde 0,1 kg kayıp haftada -0,7 kg', () => {
  const now = new Date(`${day(20)}T12:00:00`).getTime();
  const logs = Array.from({ length: 15 }, (_, i) => ({ day: day(6 + i), kg: 90 - i * 0.1 }));
  const r = weeklyRate(logs, now);
  assert.ok(r != null && Math.abs(r + 0.7) < 0.01);
});

test('haftalık hız: az kayıt ya da kısa aralıkta null', () => {
  const now = new Date(`${day(20)}T12:00:00`).getTime();
  assert.equal(weeklyRate([{ day: day(19), kg: 80 }, { day: day(20), kg: 79 }], now), null);
  assert.equal(weeklyRate([18, 19, 20].map((d) => ({ day: day(d), kg: 80 })), now), null);
});

test('yeniden hesap önerisi 1 kg üstü farkta', () => {
  assert.equal(needsRecalc(80, 81), false);
  assert.equal(needsRecalc(80, 81.2), true);
  assert.equal(needsRecalc(undefined, 70), false);
});

test('hedefe kalan kilo ve yön', () => {
  assert.deepEqual(toGoal(82.4, 78), { kg: 4.4, direction: 'lose' });
  assert.deepEqual(toGoal(60, 65), { kg: 5, direction: 'gain' });
  assert.deepEqual(toGoal(75.04, 75), { kg: 0, direction: 'done' });
});

test('tartı çizgisi kutuya sığar, tek tartıda çizilmez', () => {
  assert.equal(sparkline([80], 100, 40, 5), null);
  const line = sparkline([80, 78], 100, 40, 5)!;
  assert.equal(line.path, 'M 0 5 L 90 35');
  // 200 g'lık oynama kutuyu baştan sona kaplamaz.
  assert.deepEqual(sparkline([80, 80.2], 100, 40, 5)!.end, { x: 90, y: 29 });
});
