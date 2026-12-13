import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXERCISES } from './exercises.ts';
import { STARTER_EXERCISE_IDS, starterDay, starterProgress } from './starter.ts';

const s = (starter: string, ended = true) => ({ starter, endedAt: ended ? '2026-12-01T10:00:00Z' : undefined });

test('başlangıç programındaki her hareket var ve ücretsiz', () => {
  for (const id of STARTER_EXERCISE_IDS) {
    const ex = EXERCISES.find((e) => e.id === id);
    assert.ok(ex, `${id} kütüphanede yok`);
    assert.equal(ex.free, true, `${id} free: true değil`);
  }
});

test('ilerleme: sıradaki gün ve hafta', () => {
  assert.deepEqual(starterProgress([]).status, { A: 'next', B: 'later', C: 'later' });
  const p = starterProgress([s('A'), s('B'), s('C'), s('A')]);
  assert.equal(p.week, 2);
  assert.equal(p.next, 'B');
  assert.deepEqual(p.status, { A: 'done', B: 'next', C: 'later' });
});

test('ilerleme: serbest ve bitmemiş antrenman sayılmaz, 12 günde biter', () => {
  assert.equal(starterProgress([{ endedAt: 'x' }, s('A', false)]).done, 0);
  const all = Array.from({ length: 13 }, (_, i) => s('ABC'[i % 3]));
  const p = starterProgress(all);
  assert.equal(p.finished, true);
  assert.equal(p.done, 12);
  assert.equal(p.next, null);
  assert.equal(p.week, 4);
});

test('3. haftadan sonra ilk iki harekete bir set eklenir', () => {
  assert.equal(starterDay('A', 1).exercises[0].sets, 3);
  assert.equal(starterDay('A', 3).exercises[0].sets, 4);
  assert.equal(starterDay('A', 3).exercises[2].sets, 3);
  assert.equal(starterDay('B', 2).starter, 'B');
});
