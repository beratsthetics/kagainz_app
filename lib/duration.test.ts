// Çalıştır: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { finishTime, plausibleMinutes, sessionMinutes } from './duration';

const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 12, h, m)).toISOString();

test('normal antrenman: bitir anı sayılır', () => {
  const s = { startedAt: at(18), lastActiveAt: at(18, 50) };
  assert.equal(finishTime(s, new Date(at(18, 55)).getTime()), at(18, 55));
});

test('açık unutulan antrenman: son set + 2 dk', () => {
  const s = { startedAt: at(18), lastActiveAt: at(18, 20) };
  const next = new Date(Date.UTC(2026, 11, 13, 15, 25)).getTime();
  assert.equal(finishTime(s, next), at(18, 22));
  assert.equal(sessionMinutes({ ...s, endedAt: finishTime(s, next) }), 22);
});

test('eski kayıt: 1285 dk gösterilmez', () => {
  const s = { startedAt: at(0), endedAt: new Date(Date.UTC(2026, 11, 12, 21, 25)).toISOString() };
  assert.equal(sessionMinutes(s), 0);
  assert.equal(plausibleMinutes(1285), null);
  assert.equal(plausibleMinutes(45), 45);
});
