import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextMilestone, recentDays } from './shareStreak.ts';

test('recentDays: eskiden bugüne, öğün/antrenman/dondurma aktif sayılır', () => {
  const now = new Date(2026, 11, 13, 10);
  const days = recentDays({ '2026-12-13': { m: 1 }, '2026-12-12': { w: 1 }, '2026-12-11': { f: true }, '2026-12-10': { m: 0 } }, 5, now);
  assert.deepEqual(days, [false, false, true, true, true]);
});

test('recentDays: ay geçişinde doğru gün anahtarı', () => {
  const days = recentDays({ '2026-11-30': { m: 2 } }, 2, new Date(2026, 11, 1, 9));
  assert.deepEqual(days, [true, false]);
});

test('nextMilestone: sıradaki hedef ve kalan gün', () => {
  assert.deepEqual(nextMilestone(0), { target: 3, left: 3 });
  assert.deepEqual(nextMilestone(3), { target: 7, left: 4 });
  assert.deepEqual(nextMilestone(29), { target: 30, left: 1 });
  assert.equal(nextMilestone(400), null);
});
