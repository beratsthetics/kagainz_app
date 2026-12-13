import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildSnapshots, daysBetween, diffs, nearestWeight, sharedPoses } from './beforeAfter.ts';

const ci = (id: string, at: string, extra: Record<string, unknown> = {}) => ({ id, week_start: at, created_at: `${at}T10:00:00Z`, weight: null, photos: [] as string[], ...extra });

test('nearestWeight picks the closest weigh-in within the window', () => {
  const w = [{ day: '2026-11-01', kg: 82 }, { day: '2026-11-09', kg: 81 }];
  assert.equal(nearestWeight(w, '2026-11-08'), 81);
  assert.equal(nearestWeight(w, '2026-12-01'), null);
});

test('buildSnapshots merges check-ins and physique form checks in date order', () => {
  const s = buildSnapshots(
    [ci('a', '2026-11-10', { weight: 80, waist: 84, photos: ['p1'] }), ci('b', '2026-11-03')],
    [{ id: 'f', created_at: '2026-11-01T09:00:00Z', photos: ['x', 'y', 'z'], exercise_id: 'physique' }, { id: 'g', created_at: '2026-11-02T09:00:00Z', photos: ['v'], exercise_id: 'squat' }],
    [{ day: '2026-11-01', kg: 82 }],
  );
  assert.deepEqual(s.map((x) => x.id), ['f:f', 'c:a']);
  assert.equal(s[0].weight, 82);
  assert.equal(s[0].weightFromLog, true);
  assert.equal(s[1].weight, 80);
});

test('sharedPoses and diffs only use what both dates have', () => {
  const [a, b] = buildSnapshots([ci('a', '2026-10-01', { weight: 85, waist: 90, photos: ['1', '2'] }), ci('b', '2026-11-01', { weight: 82.4, waist: 86.5, chest: 100, photos: ['3'] })], []);
  assert.deepEqual(sharedPoses(a, b), [0]);
  const d = diffs(a, b);
  assert.deepEqual(d.map((r) => [r.key, r.delta]), [['weight', -2.6], ['waist', -3.5], ['chest', null]]);
  assert.equal(daysBetween(a.date, b.date), 31);
});
