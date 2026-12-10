// Çalıştır: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { remaining } from './goals';

test('kalan: hedefin altında', () => {
  assert.deepEqual(remaining(1500, 2200), { left: 700, over: 0 });
});

test('kalan: hedef aşılınca kalan 0, aşım ayrı', () => {
  assert.deepEqual(remaining(2350.4, 2200), { left: 0, over: 150 });
  assert.deepEqual(remaining(2200, 2200), { left: 0, over: 0 });
});
