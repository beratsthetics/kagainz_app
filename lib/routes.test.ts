import assert from 'node:assert/strict';
import { test } from 'node:test';

import { legacyRoute, plansFor } from './routes.ts';

test('legacyRoute maps removed coach DM links', () => {
  assert.equal(legacyRoute('/dm/me'), '/chat/koca-sor');
  assert.equal(legacyRoute('/dm/0b6f2c8e-1d2a-4f5b-9c3d-7e8f9a0b1c2d'), '/coach/member/0b6f2c8e-1d2a-4f5b-9c3d-7e8f9a0b1c2d');
  assert.equal(legacyRoute('/chat/genel'), '/chat/genel');
  assert.equal(legacyRoute('/duel/ABCD1234'), '/duel/ABCD1234');
});

test('plansFor opens the right tier', () => {
  assert.equal(plansFor('pro'), '/plans');
  assert.deepEqual(plansFor('max'), { pathname: '/plans', params: { tier: 'max' } });
  assert.equal(plansFor(), '/plans');
});
