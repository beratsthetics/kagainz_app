import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activityGrid, goalProgress, recentRecords, weekStart, weekSummary } from './progressSummary.ts';

test('goalProgress: verilen yol, kalan kg ve tahmini hafta', () => {
  const g = goalProgress(85, 80, 75, -0.5);
  assert.equal(g.pct, 0.5);
  assert.equal(g.leftKg, 5);
  assert.equal(g.weeks, 10);
  assert.equal(g.done, false);
  // ters yönde gidiyorsa tahmin yok
  assert.equal(goalProgress(85, 80, 75, 0.3).weeks, null);
  // hedefi geçtiyse tamam
  assert.deepEqual(goalProgress(85, 74.5, 75, -0.5), { pct: 1, leftKg: 0, weeks: null, done: true });
  // kilo almak isteyen
  assert.equal(goalProgress(60, 63, 66, 0.5).pct, 0.5);
});

test('weekStart: Pazartesi', () => {
  assert.equal(weekStart(new Date(2026, 11, 13, 15)).getDate(), 7); // Pazar 13 Ara -> Pzt 7 Ara
  assert.equal(weekStart(new Date(2026, 11, 7, 1)).getDate(), 7);
});

test('weekSummary: bu hafta ve geçen hafta', () => {
  const now = new Date(2026, 11, 10, 20);
  const s = weekSummary(
    [
      { startedAt: new Date(2026, 11, 8, 18).toISOString(), volume: 5000 },
      { startedAt: new Date(2026, 11, 10, 9).toISOString(), volume: 4000 },
      { startedAt: new Date(2026, 11, 3, 9).toISOString(), volume: 6000 },
      { startedAt: new Date(2026, 10, 20, 9).toISOString(), volume: 9999 },
    ],
    now,
  );
  assert.deepEqual(s, { workouts: 2, volume: 9000, lastWorkouts: 1, lastVolume: 6000 });
});

test('activityGrid: satırlar hafta, seviye antrenman > öğün', () => {
  const g = activityGrid({ '2026-12-08': { w: 1 }, '2026-12-09': { m: 2 }, '2026-12-01': { f: true } }, 2, new Date(2026, 11, 10, 12));
  assert.equal(g.length, 2);
  assert.equal(g[0][0].day, '2026-11-30');
  assert.equal(g[0][1].level, 1);
  assert.equal(g[1][1].level, 2);
  assert.equal(g[1][2].level, 1);
  assert.equal(g[1][3].future, false);
  assert.equal(g[1][4].future, true);
});

test('recentRecords: en yeni önce, boşlar atlanır', () => {
  const r = recentRecords({
    a: { kg: 100, reps: 5, e1rm: 116.7, at: '2026-12-01' },
    b: { kg: 60, reps: 8, e1rm: 76, at: '2026-12-09' },
    c: { kg: 0, reps: 0, e1rm: 0, at: '2026-12-10' },
  });
  assert.deepEqual(r.map((x) => x.exerciseId), ['b', 'a']);
});
