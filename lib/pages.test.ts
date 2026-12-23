import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchAll } from './pages';

const all = Array.from({ length: 2300 }, (_, i) => ({ key: `log:${String(i).padStart(5, '0')}`, value: i }));

// Sunucu gibi davranır: istenen ne olursa olsun en fazla `cap` satır verir.
const server = (cap: number, withCount = true) => {
  const calls: (string | null)[] = [];
  return {
    calls,
    page: async (after: string | null) => {
      calls.push(after);
      const rest = after ? all.filter((r) => r.key > after) : all;
      return { data: rest.slice(0, cap), error: null, count: withCount && !after ? all.length : null };
    },
  };
};

test('1.000 satırdan fazlası da eksiksiz gelir', async () => {
  const s = server(1000);
  assert.deepEqual(await fetchAll(s.page), all);
  assert.equal(s.calls.length, 3);
});

test('sunucu sınırı daha küçükse ya da toplam bilinmiyorsa da eksiksiz gelir', async () => {
  assert.equal((await fetchAll(server(300).page))?.length, 2300);
  assert.equal((await fetchAll(server(1000, false).page))?.length, 2300);
});

test('az kaydı olan üyede tek istek yeter', async () => {
  let n = 0;
  const rows = await fetchAll(async () => (n++, { data: all.slice(0, 40), error: null, count: 40 }));
  assert.equal(rows?.length, 40);
  assert.equal(n, 1);
});

test('bir sayfa bile gelmezse eksik veri dönmez', async () => {
  const s = server(1000);
  const rows = await fetchAll(async (after) => (after ? { data: null, error: { message: 'x' } } : s.page(after)));
  assert.equal(rows, null);
});
