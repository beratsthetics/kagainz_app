import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onlineUsers } from './onlineNow.ts';

test('onlineUsers: kişiyi bir kez sayar, beni ve engellediklerimi listede göstermez', () => {
  const state = {
    me: [{ uid: 'me', u: 'berat', at: 5 }],
    a: [
      { uid: 'a', u: 'mert.k', at: 1 },
      { uid: 'a', u: 'mert.k', at: 9 },
    ],
    b: [{ uid: 'b', u: 'elif', at: 3 }],
    c: [{ uid: 'c', u: 'troll', at: 10 }],
  };
  const r = onlineUsers(state, { me: 'me', blocked: ['c'] });
  assert.equal(r.count, 4);
  assert.deepEqual(
    r.others.map((p) => p.u),
    ['mert.k', 'elif'],
  );
});

test('onlineUsers: kullanıcı adı olmayan kayıtları ve boş durumu yok sayar', () => {
  assert.deepEqual(onlineUsers({}), { count: 0, others: [] });
  const r = onlineUsers({ x: [{ uid: 'x' }], y: [{ uid: 'y', u: 'can.fit' }] });
  assert.equal(r.count, 1);
  assert.equal(r.others[0].uid, 'y');
});
