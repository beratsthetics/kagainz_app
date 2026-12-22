import assert from 'node:assert/strict';
import test from 'node:test';

import { fold, searchExercises } from './exerciseSearch.ts';
import { EXERCISES } from './exercises.ts';

const ids = (f: Parameters<typeof searchExercises>[1]) => searchExercises(EXERCISES, f).map((e) => e.id);

test('Türkçe harfsiz ve büyük harfle arama', () => {
  assert.equal(fold('GÖĞÜS Şınav Işık'), 'gogus sinav isik');
  assert.ok(ids({ q: 'sinav' }).includes('pushup'));
  assert.ok(ids({ q: 'gogus' }).includes('bench_press'));
});
test('kelime sırası ve tire fark etmez', () => {
  assert.ok(ids({ q: 'press bench' }).includes('bench_press'));
  assert.equal(ids({ q: 'pushup' })[0], 'pushup');
});
test('ekipman takma adı ve filtreler birlikte', () => {
  assert.ok(ids({ q: 'dambıl omuz' }).includes('db_shoulder_press'));
  assert.ok(searchExercises(EXERCISES, { group: 'Sırt', equipment: 'Kablo' }).every((e) => e.equipment === 'Kablo'));
  assert.ok(ids({ group: 'Sırt', equipment: 'Kablo' }).includes('lat_pulldown'));
});
test('adı aramayla başlayan önce gelir', () => {
  assert.equal(ids({ q: 'squat' })[0], 'squat');
  assert.deepEqual(ids({ q: 'zzz' }), []);
});
