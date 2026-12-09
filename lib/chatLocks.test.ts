// Çalıştır: npm test (node --test, ek paket gerekmez).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hasMention, lockState, newlyUnlocked, requiredLevel } from './chatLocks';
import { levelOf, xpFor } from './levels';

test('seviye eşikleri: Lv2 = 10, Lv3 = 40, Lv5 = 160, Lv7 = 360 XP', () => {
  assert.deepEqual([2, 3, 5, 7].map(xpFor), [10, 40, 160, 360]);
  assert.equal(levelOf(39), 2);
  assert.equal(levelOf(40), 3);
  assert.equal(levelOf(null), 1);
  assert.equal(levelOf(-5), 1);
});

test('ücretsiz üye taslak seviyelerde açar', () => {
  assert.equal(requiredLevel('reply', 'free'), 2);
  assert.equal(requiredLevel('photo', 'free'), 3);
  assert.equal(requiredLevel('gif', 'free'), 5);
  assert.equal(requiredLevel('voice', 'free'), 7);
});

test('Pro ve Plus 1 seviye erken, Max hepsi açık', () => {
  assert.equal(requiredLevel('voice', 'pro'), 6);
  assert.equal(requiredLevel('photo', 'plus'), 2);
  assert.equal(requiredLevel('reply', 'pro'), 1);
  for (const f of ['reply', 'photo', 'gif', 'voice'] as const) assert.equal(requiredLevel(f, 'max'), 1);
});

test('kilitli özellik kalan XP ile döner', () => {
  assert.deepEqual(lockState('gif', { xp: 40, tier: 'free' }), { open: false, level: 5, xpLeft: 120 });
  assert.deepEqual(lockState('photo', { xp: 40, tier: 'free' }), { open: true });
  assert.deepEqual(lockState('voice', { xp: 0, tier: 'free' }), { open: false, level: 7, xpLeft: 360 });
});

test('koç ve moderatör için her şey açık', () => {
  assert.deepEqual(lockState('voice', { xp: 0, tier: 'free', role: 'coach' }), { open: true });
  assert.deepEqual(lockState('voice', { xp: 0, tier: 'free', role: 'moderator' }), { open: true });
  assert.equal(lockState('voice', { xp: 0, tier: 'free', role: 'member' }).open, false);
});

test('sunucudan gelen eşikler kullanılır', () => {
  const levels = { reply: 1, photo: 4, gif: 5, voice: 7 };
  assert.deepEqual(lockState('photo', { xp: 40, tier: 'free' }, levels), { open: false, level: 4, xpLeft: 50 });
});

test('seviye atlayınca açılanlar', () => {
  assert.deepEqual(newlyUnlocked(0, 40, 'free'), ['reply', 'photo']);
  assert.deepEqual(newlyUnlocked(40, 159, 'free'), []);
  assert.deepEqual(newlyUnlocked(159, 360, 'free'), ['gif', 'voice']);
  assert.deepEqual(newlyUnlocked(0, 10, 'pro'), ['photo']);
  assert.deepEqual(newlyUnlocked(0, 1000, 'max'), []);
});

test('@bahsetme tespiti sunucudaki kuralla aynı', () => {
  assert.equal(hasMention('@ali selam'), true);
  assert.equal(hasMention('selam @ali.k'), true);
  assert.equal(hasMention('mail@site.com'), false);
  assert.equal(hasMention('@ tek'), false);
  assert.equal(hasMention('@a'), false);
});
