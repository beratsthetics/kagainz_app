import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_PROGRAM, estimateMinutes, type ProgramDay } from './program.ts';

const day = (sets: number[]): ProgramDay => ({
  day: 'Pazartesi',
  short: 'Pzt',
  focus: 'Bacak',
  weekday: 1,
  exercises: sets.map((n, i) => ({ exerciseId: `x${i}`, sets: n, reps: '8-10' })),
});

test('estimateMinutes: set başına 2,5 dk, 5 dakikaya yuvarlanır', () => {
  assert.equal(estimateMinutes(day([4, 4, 3, 3, 3, 3])), 50);
  assert.equal(estimateMinutes(day([3, 3, 3])), 25);
});

test('estimateMinutes: çok kısa gün en az 10 dk', () => {
  assert.equal(estimateMinutes(day([1])), 10);
  assert.equal(estimateMinutes(day([])), 10);
});

test('estimateMinutes: varsayılan programın her günü makul aralıkta', () => {
  for (const d of DEFAULT_PROGRAM.days) {
    const m = estimateMinutes(d);
    assert.ok(m >= 10 && m <= 120, `${d.focus}: ${m}`);
  }
});
