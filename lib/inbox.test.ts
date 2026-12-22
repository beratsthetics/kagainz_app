import assert from 'node:assert/strict';
import { test } from 'node:test';

import { badgeCount, inboxKind, withoutOpenInvites } from './inboxView.ts';

test('inboxKind: kind önce, yoksa ekran adresi', () => {
  assert.equal(inboxKind({ data: { kind: 'broadcast', route: '/league' } }), 'news');
  assert.equal(inboxKind({ data: { kind: 'duel_invite', route: '/duel/ab12cd34' } }), 'duel');
  assert.equal(inboxKind({ data: { route: '/league' } }), 'league');
  assert.equal(inboxKind({ data: { route: '/checkin/5' } }), 'coach');
  assert.equal(inboxKind({ data: { route: '/chat/genel' } }), 'chat');
  assert.equal(inboxKind({ data: null }), 'news');
});

test('badgeCount: 0 gizli, 9 üstü 9+', () => {
  assert.deepEqual([0, 3, 9, 10].map(badgeCount), [null, '3', '9', '9+']);
});

test('withoutOpenInvites: yalnız açık davet çıkar', () => {
  const items = [{ data: { kind: 'duel_invite', route: '/duel/aa' } }, { data: { kind: 'duel_invite', route: '/duel/bb' } }, { data: { route: '/duel' } }];
  assert.deepEqual(withoutOpenInvites(items, ['aa']), items.slice(1));
});
