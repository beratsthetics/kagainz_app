import assert from 'node:assert/strict';
import { test } from 'node:test';

import { duelState, promoteSlots, rivalsOf, valueToPass, workoutsFor, nextWeekReset, pointsToPass, timeLeft, workoutPoints, zoneFor } from './league.ts';

test('zoneFor: ilk 5 yükselir, puansız yükselmez, Elmas yükselmez', () => {
  assert.equal(zoneFor(1, 25, 120, 0), 'up');
  assert.equal(zoneFor(5, 25, 10, 1), 'up');
  assert.equal(zoneFor(6, 25, 100, 1), 'stay');
  assert.equal(zoneFor(1, 25, 0, 0), 'stay');
  assert.equal(zoneFor(1, 25, 300, 3), 'stay');
});

test('zoneFor: son 5 düşer (10+ kişi), Bronz düşmez, 0 puan düşer', () => {
  assert.equal(zoneFor(21, 25, 40, 2), 'down');
  assert.equal(zoneFor(20, 25, 40, 2), 'stay');
  assert.equal(zoneFor(25, 25, 0, 0), 'stay');
  assert.equal(zoneFor(8, 9, 5, 1), 'stay');
  assert.equal(zoneFor(3, 4, 0, 1), 'down');
});

test('workoutPoints: 15 dk ve 6 set alt sınırı, 25 set tavanı', () => {
  assert.equal(workoutPoints(14, 20), 0);
  assert.equal(workoutPoints(45, 5), 0);
  assert.equal(workoutPoints(45, 6), 16);
  assert.equal(workoutPoints(90, 40), 35);
});

test('nextWeekReset: pazartesi 00:00 TR (pazar 21:00 UTC)', () => {
  assert.equal(nextWeekReset(new Date('2026-12-09T17:00:00Z')).toISOString(), '2026-12-13T21:00:00.000Z');
  // Pazar 22:00 UTC = pazartesi 01:00 TR: bir sonraki hafta.
  assert.equal(nextWeekReset(new Date('2026-12-13T22:00:00Z')).toISOString(), '2026-12-20T21:00:00.000Z');
  assert.equal(nextWeekReset(new Date('2026-12-13T20:59:00Z')).toISOString(), '2026-12-13T21:00:00.000Z');
});

test('timeLeft', () => {
  assert.deepEqual(timeLeft(3 * 86400_000 + 5 * 3600_000 + 59_999), { d: 3, h: 5, m: 0 });
  assert.deepEqual(timeLeft(-5), { d: 0, h: 0, m: 0 });
});

test('duelState', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const base = { my_points: 50, their_points: 40 };
  assert.equal(duelState({ ...base, starts_at: null, ends_at: null }, now), 'open');
  assert.equal(duelState({ ...base, starts_at: '2026-12-08T00:00:00Z', ends_at: '2026-12-15T00:00:00Z' }, now), 'live');
  assert.equal(duelState({ ...base, starts_at: '2026-12-01T00:00:00Z', ends_at: '2026-12-08T00:00:00Z' }, now), 'won');
  assert.equal(duelState({ my_points: 1, their_points: 1, starts_at: '2026-12-01T00:00:00Z', ends_at: '2026-12-08T00:00:00Z' }, now), 'draw');
});

test('pointsToPass', () => {
  assert.equal(pointsToPass([90, 70, 70], 0), null);
  assert.equal(pointsToPass([90, 70, 70], 1), 21);
  assert.equal(pointsToPass([90, 70, 70], 2), 1);
});

test('duelRecord: bitenleri sayar, açık davetleri saymaz', async () => {
  const { duelRecord } = await import('./league.ts');
  const now = new Date('2026-12-13T12:00:00Z');
  const past = { starts_at: '2026-12-01T00:00:00Z', ends_at: '2026-12-08T00:00:00Z' };
  const r = duelRecord(
    [
      { ...past, my_points: 50, their_points: 20 },
      { ...past, my_points: 10, their_points: 30 },
      { ...past, my_points: 15, their_points: 15 },
      { starts_at: '2026-12-10T00:00:00Z', ends_at: '2026-12-17T00:00:00Z', my_points: 5, their_points: 0 },
      { starts_at: null, ends_at: null, my_points: 0, their_points: 0 },
    ],
    now,
  );
  assert.deepEqual(r, { won: 1, lost: 1, draw: 1, live: 1 });
  assert.deepEqual(duelRecord([], now), { won: 0, lost: 0, draw: 0, live: 0 });
});

test('trDay: Türkiye saatine göre gün (UTC+3)', async () => {
  const { trDay } = await import('./league.ts');
  assert.equal(trDay(new Date('2026-12-13T20:59:00Z')), '2026-12-13');
  assert.equal(trDay(new Date('2026-12-13T21:00:00Z')), '2026-12-14');
});

test('pointsLeftToday: günlük ve haftalık sınırın küçüğü', async () => {
  const { pointsLeftToday } = await import('./league.ts');
  assert.equal(pointsLeftToday(0, 0), 60);
  assert.equal(pointsLeftToday(25, 100), 35);
  assert.equal(pointsLeftToday(10, 280), 20);
  assert.equal(pointsLeftToday(60, 100), 0);
  assert.equal(pointsLeftToday(0, 300), 0);
});

test('rivalsOf: önündeki ve arkandaki, uçlarda null', () => {
  const rows = [{ points: 90, is_me: false }, { points: 60, is_me: true }];
  assert.deepEqual(rivalsOf(rows), { me: rows[1], ahead: rows[0], behind: null });
  assert.equal(rivalsOf([{ points: 1, is_me: true }])!.ahead, null);
  assert.equal(rivalsOf([{ points: 1, is_me: false }]), null);
});

test('workoutsFor: puanı antrenmana çevirir, en az 1', () => {
  assert.equal(workoutsFor(1), 1);
  assert.equal(workoutsFor(25), 1);
  assert.equal(workoutsFor(39), 2);
});

test('valueToPass: eşitler atlanır, zirvede null', () => {
  const rows = [{ value: 30, is_me: false }, { value: 12, is_me: false }, { value: 9, is_me: false }, { value: 9, is_me: true }];
  assert.equal(valueToPass(rows), 4);
  assert.equal(valueToPass([{ value: 9, is_me: true }]), null);
  assert.equal(valueToPass([{ value: 9, is_me: false }]), null);
});

test('promoteSlots: küçük grupta herkes yükselmez', () => {
  assert.deepEqual([1, 2, 3, 6, 15, 25].map(promoteSlots), [0, 0, 1, 2, 5, 5]);
  assert.equal(zoneFor(1, 1, 5, 0), 'stay');
  assert.equal(zoneFor(2, 5, 5, 0), 'stay');
  assert.equal(zoneFor(2, 6, 5, 0), 'up');
});
