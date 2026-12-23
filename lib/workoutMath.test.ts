import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyRecords, exerciseDelta, matchPrevious, moveBy, previousSession, removeAt, repairRecords, sessionVolume, setKind, suggestNext, targetReps,
  type ExerciseLog, type SetLog,
} from './workoutMath.ts';

const set = (kg: number, reps: number, type?: SetLog['type']): SetLog => ({ kg, reps, done: true, ...(type ? { type } : {}) });
const ex = (exerciseId: string, ...sets: SetLog[]): ExerciseLog => ({ exerciseId, sets });
const day = (id: string, d: string, ...exercises: ExerciseLog[]) => ({ id, title: 'Push', startedAt: `2026-12-${d}T18:00:00.000Z`, endedAt: `2026-12-${d}T19:00:00.000Z`, exercises });

test('ilk kayıt rekor sayılmaz, sonraki daha ağır set sayılır ve önceki değeri taşır', () => {
  const first = applyRecords([ex('bench', set(80, 8))], {}, 'a');
  assert.equal(first.prs.length, 0);
  const next = applyRecords([ex('bench', set(82.5, 6))], first.records, 'b');
  assert.deepEqual(next.prs[0], { exerciseId: 'bench', kg: 82.5, reps: 6, e1rm: 99, kind: 'weight', prev: { kg: 80, reps: 8 } });
  assert.equal(next.records.bench.at, 'b');
});

test('vücut ağırlığında daha çok tekrar rekordur, aynı tekrar değildir', () => {
  const r = applyRecords([ex('pushup', set(0, 12))], {}, 'a').records;
  assert.equal(applyRecords([ex('pushup', set(0, 12))], r, 'b').prs.length, 0);
  const more = applyRecords([ex('pushup', set(0, 10), set(0, 15))], r, 'b');
  assert.equal(more.prs[0].kind, 'reps');
  assert.equal(more.records.pushup.reps, 15);
});

test('ısınma seti rekor ve hacim sayılmaz', () => {
  const e = [ex('squat', set(200, 1, 'warmup'), set(100, 5))];
  assert.equal(applyRecords(e, { squat: { kg: 110, reps: 5, e1rm: 128, at: 'a' } }, 'b').prs.length, 0);
  assert.equal(sessionVolume({ exercises: e }), 500);
});

test('yanlış yazılan kilo silinince rekor geçmişten yeniden kurulur', () => {
  const good = day('1', '01', ex('bench', set(80, 8)), ex('row', set(60, 10)));
  const typo = day('2', '03', ex('bench', set(800, 8)));
  let r = applyRecords(good.exercises, {}, good.endedAt).records;
  r = applyRecords(typo.exercises, r, typo.endedAt).records;
  assert.equal(r.bench.kg, 800);
  const fixed = repairRecords(r, typo, [good]);
  assert.equal(fixed.bench.kg, 80);
  assert.deepEqual(fixed.row, r.row);
});

test('rekoru belirlemeyen antrenman silinince eski rekor korunur', () => {
  const r = { bench: { kg: 120, reps: 3, e1rm: 132, at: '2025' } };
  const s = day('1', '01', ex('bench', set(80, 8)));
  assert.deepEqual(repairRecords(r, s, []), r);
  // Tek kaydı silinen hareketin rekoru da kalkar.
  const only = applyRecords(s.exercises, {}, s.endedAt).records;
  assert.deepEqual(repairRecords(only, s, []), {});
});

test('düzeltme rekoru yükselttiyse tabloya yansır', () => {
  const before = day('1', '01', ex('bench', set(8, 8)));
  const r = applyRecords(before.exercises, {}, before.endedAt).records;
  const after = { ...before, exercises: [ex('bench', set(80, 8))] };
  assert.equal(repairRecords(r, before, [after]).bench.kg, 80);
});

test('hareket kaldırılınca ya da taşınınca yanlış süperset oluşmaz', () => {
  const a = { ...ex('a'), superset: true };
  const [b, c] = [ex('b'), ex('c')];
  assert.equal(removeAt([a, b, c], 1)[0].superset, false);
  // Üçlü süpersette ortadaki kalkınca bağ sürer.
  assert.equal(removeAt([a, { ...b, superset: true }, c], 1)[0].superset, true);
  const moved = moveBy([a, b, c], 1, 1);
  assert.deepEqual(moved.map((e) => e.exerciseId), ['a', 'c', 'b']);
  assert.ok(moved.every((e) => !e.superset));
  assert.equal(moveBy([a, b], 0, -1)[0].superset, true);
});

test('önceki setler türüne göre eşleşir', () => {
  const prev = [set(40, 10, 'warmup'), set(80, 8), set(80, 7)];
  const now = [set(80, 8), set(80, 8)];
  assert.deepEqual(matchPrevious(now, prev), [prev[1], prev[2]]);
  assert.deepEqual(matchPrevious([set(20, 10, 'warmup'), ...now], prev), prev);
});

test('geçen seferle fark aynı hareketin son yapılışına göre', () => {
  const h = [day('1', '01', ex('bench', set(75, 8))), day('2', '03', ex('bench', set(80, 8))), day('3', '05', ex('row', set(60, 8)))];
  const s = day('4', '07', ex('bench', set(82.5, 6)), ex('row', set(60, 10)), ex('dip', set(0, 8)));
  assert.deepEqual(exerciseDelta([...h, s], s, 'bench'), { kg: 2.5, reps: -2 });
  assert.deepEqual(exerciseDelta(h, s, 'row'), { kg: 0, reps: 2 });
  assert.equal(exerciseDelta(h, s, 'dip'), null);
  assert.equal(previousSession([...h, s], s)?.id, '3');
});

test('set türü ve plank hedefi', () => {
  assert.equal(setKind({ equipment: 'Vücut ağırlığı', pattern: 'plank' }), 'time');
  assert.equal(setKind({ equipment: 'Vücut ağırlığı', pattern: 'pushup' }), 'body');
  assert.equal(setKind({ equipment: 'Makine', pattern: 'row' }), 'load');
  assert.equal(targetReps('time', '10-12'), '30-45');
  assert.equal(targetReps('time', '45-60'), '45-60');
  assert.equal(targetReps('load', '10-12'), '10-12');
  assert.deepEqual(suggestNext([set(0, 45)], '30-45', 'Vücut ağırlığı', 5), { kg: 0, reps: 50, reason: 'reps' });
});

test('dambılda adım kiloya göre: hafifte 1 kg, büyük sıçramadan önce tekrar', () => {
  const next = (kg: number, reps: number) => suggestNext([set(kg, reps), set(kg, reps)], '10-12', 'Dumbbell');
  assert.deepEqual(next(8, 12), { kg: 9, reps: 10, reason: 'up' });
  assert.deepEqual(next(10, 12), { kg: 10, reps: 13, reason: 'reps' });
  assert.deepEqual(next(10, 15), { kg: 12.5, reps: 10, reason: 'up' });
  assert.deepEqual(next(30, 12), { kg: 32.5, reps: 10, reason: 'up' });
  // Barda 2,5 kg küçük adımdır, kural değişmez.
  assert.deepEqual(suggestNext([set(80, 8)], '6-8', 'Barbell'), { kg: 82.5, reps: 6, reason: 'up' });
});
