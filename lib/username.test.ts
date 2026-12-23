import assert from 'node:assert/strict';
import test from 'node:test';

import { cleanUsername, validUsername } from './username';

test('kullanıcı adı yazarken düzelir', () => {
  assert.equal(cleanUsername('@Işık Şen'), 'isiksen');
  assert.equal(cleanUsername('KAGAINZ'), 'kagainz');
  assert.equal(cleanUsername('berat_99.x'), 'berat_99.x');
});

test('kurallar sunucudakiyle aynı', () => {
  assert.equal(validUsername('ab'), false);
  assert.equal(validUsername('a'.repeat(21)), false);
  assert.equal(validUsername('berat-1'), false);
  assert.equal(validUsername('mert.lifts'), true);
});
