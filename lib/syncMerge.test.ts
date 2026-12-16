import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeValues } from './syncMerge.ts';

const w = (id: string, endedAt: string, title = id) => ({ id, endedAt, title });

test('internetsiz biten antrenman buluttaki eski kopyayla kaybolmaz', () => {
  const remote = [w('a', '2026-12-10T10:00:00Z')];
  const local = [w('a', '2026-12-10T10:00:00Z'), w('b', '2026-12-12T10:00:00Z')];
  assert.deepEqual(
    (mergeValues('workouts', local, remote) as { id: string }[]).map((x) => x.id),
    ['a', 'b'],
  );
});

test('iki telefonun antrenmanları birleşir ve tarihe göre sıralanır', () => {
  const remote = [w('a', '2026-12-10T10:00:00Z'), w('c', '2026-12-13T10:00:00Z')];
  const local = [w('a', '2026-12-10T10:00:00Z', 'yerel'), w('b', '2026-12-12T10:00:00Z')];
  const merged = mergeValues('workouts', local, remote) as { id: string; title: string }[];
  assert.deepEqual(merged.map((x) => x.id), ['a', 'b', 'c']);
  assert.equal(merged[0].title, 'yerel');
});

test('antrenman listesi 500 ile sınırlı kalır', () => {
  const remote = Array.from({ length: 400 }, (_, i) => w(`r${i}`, new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString()));
  const local = Array.from({ length: 200 }, (_, i) => w(`l${i}`, new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()));
  const merged = mergeValues('workouts', local, remote) as { id: string }[];
  assert.equal(merged.length, 500);
  assert.equal(merged.at(-1)!.id, 'l199');
});

test('liste olmayan değerde telefondaki kalır', () => {
  assert.deepEqual(mergeValues('goals', { kcal: 2000 }, { kcal: 1800 }), { kcal: 2000 });
  assert.deepEqual(mergeValues('tags', ['x'], ['y']), ['x']);
});
