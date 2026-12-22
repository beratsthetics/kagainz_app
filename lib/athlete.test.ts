import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compact, pickBests, versusRows, volumeTrend } from './athlete.ts';

const b = (exercise_id: string, e1rm: number) => ({ exercise_id, e1rm, updated_at: '2026-12-01' });

test('pickBests: önce büyük üçlü, sonra en yüksekler', () => {
  assert.deepEqual(
    pickBests([b('lat_pulldown', 90), b('deadlift', 160), b('squat', 120)]).map((x) => x.exercise_id),
    ['squat', 'deadlift', 'lat_pulldown'],
  );
  assert.equal(pickBests([]).length, 0);
});

test('volumeTrend: son 4 hafta ve önceki 4 haftaya göre değişim', () => {
  const w = (v: number) => ({ week: '', volume: v, workouts: 1 });
  assert.deepEqual(
    volumeTrend([w(0), w(0), w(0), w(0), w(100), w(100), w(100), w(100), w(150), w(150), w(150), w(150)]),
    { last: 600, change: 50 },
  );
  assert.equal(volumeTrend([w(0), w(10)]).change, null);
});

test('compact: bin ve milyon kısaltması', () => {
  assert.equal(compact(312), '312');
  assert.equal(compact(1200), '1,2B');
  assert.equal(compact(1200, 'en'), '1.2K');
  assert.equal(compact(25000), '25B');
  assert.equal(compact(2_100_000), '2,1Mn');
});

test('versusRows: yalnızca ortak rekorlar; gizli profilde boş', () => {
  const st = (week_points: number, bests: ReturnType<typeof b>[]) => ({ visible: true as const, workouts: 10, division: 1, week_points, bests, volume: [] });
  const rows = versusRows(st(40, [b('squat', 100), b('lat_pulldown', 70)]), st(55, [b('squat', 120), b('deadlift', 150)]));
  assert.deepEqual(rows.map((r) => [r.key, r.mine, r.theirs]), [['week', 40, 55], ['workouts', 10, 10], ['squat', 100, 120]]);
  assert.deepEqual(versusRows(st(40, []), { visible: false }), []);
  assert.deepEqual(versusRows(undefined, st(1, [])), []);
});
