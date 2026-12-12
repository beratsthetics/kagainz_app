import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ghostRace, pickSelfGhost, toGhost } from './ghostRace.ts';
import { daysToFreeze, freezesUsed } from './streakFreeze.ts';

const today = new Date(2026, 11, 12, 12);

test('daysToFreeze: dün boşsa ve önceki gün kayıt varsa dünü dondurur', () => {
  assert.deepEqual(daysToFreeze({ '2026-12-10': { m: 2 } }, today), ['2026-12-11']);
});

test('daysToFreeze: 2 boş gün, 2 hak varsa ikisini de dondurur', () => {
  assert.deepEqual(daysToFreeze({ '2026-12-09': { w: 1 } }, today), ['2026-12-11', '2026-12-10']);
});

test('daysToFreeze: boşluk haktan büyükse ya da seri yoksa dokunmaz', () => {
  assert.deepEqual(daysToFreeze({ '2026-12-08': { w: 1 } }, today), []);
  assert.deepEqual(daysToFreeze({}, today), []);
  assert.deepEqual(daysToFreeze({ '2026-12-11': { m: 1 } }, today), []);
});

test('daysToFreeze: bu ay 2 hak kullanıldıysa dondurmaz', () => {
  const a = { '2026-12-03': { f: true }, '2026-12-05': { f: true }, '2026-12-10': { m: 1 } };
  assert.equal(freezesUsed(a, today), 2);
  assert.deepEqual(daysToFreeze(a, today), []);
});

const live = [
  { exerciseId: 'bench', sets: [{ kg: 80, reps: 8, done: true }, { kg: 80, reps: 8, done: false }] },
  { exerciseId: 'curl', sets: [{ kg: 10, reps: 10, done: true }] },
];

test('ghostRace: sadece ortak hareketler, senin set sayın kadar hayalet seti', () => {
  const r = ghostRace(live, [{ id: 'bench', sets: [{ kg: 75, reps: 8 }, { kg: 75, reps: 8 }] }]);
  assert.deepEqual(r, { me: 640, ghost: 600, ghostTotal: 1200, shared: 1 });
});

test('toGhost: ısınma ve bitmemiş setler alınmaz', () => {
  const g = toGhost([{ exerciseId: 'x', sets: [{ kg: 20, reps: 10, done: true, type: 'warmup' }, { kg: 50, reps: 5, done: true }, { kg: 50, reps: 5, done: false }] }]);
  assert.deepEqual(g, [{ id: 'x', sets: [{ kg: 50, reps: 5 }] }]);
});

test('pickSelfGhost: aynı adlı son antrenman, yoksa en çok ortak hareket', () => {
  const s = (title: string, ids: string[], endedAt = '2026-12-01') => ({
    title,
    endedAt,
    exercises: ids.map((id) => ({ exerciseId: id, sets: [{ kg: 10, reps: 5, done: true }] })),
  });
  const h = [s('Push', ['bench']), s('Pull', ['row']), s('Push', ['bench', 'dip'], '2026-12-08')];
  assert.equal(pickSelfGhost(h, { title: 'Push', exercises: [] })?.endedAt, '2026-12-08');
  assert.equal(pickSelfGhost(h, { title: 'Yeni', exercises: [{ exerciseId: 'row', sets: [] }] })?.title, 'Pull');
  assert.equal(pickSelfGhost(h, { title: 'Yeni', exercises: [] }), null);
});

import { formatPhone, isValidPhone, parseTrDateTime, PROVINCES } from './turkey.ts';

test('turkey: 81 il, telefon biçimi ve kontrolü', () => {
  assert.equal(PROVINCES.length, 81);
  assert.equal(new Set(PROVINCES).size, 81);
  assert.equal(formatPhone('+90 555 1112233'), '0555 111 22 33');
  assert.equal(formatPhone('5551112233'), '0555 111 22 33');
  assert.equal(isValidPhone('0555 111 22 33'), true);
  assert.equal(isValidPhone('+905551112233'), true);
  assert.equal(isValidPhone('0212 111 22 33'), false);
  assert.equal(isValidPhone('0555 111'), false);
});

test('parseTrDateTime: Türkiye saatini UTC-3 olarak çözer, geçersiz tarihleri reddeder', () => {
  assert.equal(parseTrDateTime('20.12.2026 19:30')?.toISOString(), '2026-12-20T16:30:00.000Z');
  assert.equal(parseTrDateTime('1.1.2027 02:00')?.toISOString(), '2026-12-31T23:00:00.000Z');
  assert.equal(parseTrDateTime('31.02.2027 10:00'), null);
  assert.equal(parseTrDateTime('20.12.2026 24:00'), null);
  assert.equal(parseTrDateTime('2026-12-20 19:30'), null);
});
