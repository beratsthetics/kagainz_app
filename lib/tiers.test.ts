import assert from 'node:assert/strict';
import { test } from 'node:test';

import { billingPeriod, PRICES, YEARLY_MONTHS } from './tiers.ts';

test('paket fiyatları sırayla artar', () => {
  assert.ok(PRICES.pro != null && PRICES.plus != null && PRICES.max != null);
  assert.ok(PRICES.pro! < PRICES.plus! && PRICES.plus! < PRICES.max!);
  assert.equal(PRICES.max, 599);
});

test('Max yalnız aylık satılır, diğerleri yıllık da olur', () => {
  assert.equal(billingPeriod('max', 'year'), 'month');
  assert.equal(billingPeriod('max', 'month'), 'month');
  assert.equal(billingPeriod('pro', 'year'), 'year');
  assert.equal(billingPeriod('plus', 'year'), 'year');
  assert.equal(YEARLY_MONTHS, 10);
});

test('check-in yalnız Max ve ayda bir', async () => {
  const { checkinPeriod, hasFeature } = await import('./tiers.ts');
  assert.equal(checkinPeriod('max'), 'month');
  assert.equal(checkinPeriod('plus'), null);
  assert.equal(checkinPeriod('pro'), null);
  assert.equal(hasFeature('plus', 'checkin'), false);
  assert.equal(hasFeature('max', 'checkin'), true);
});

test('Max kartı tüm özellikleri yazar', async () => {
  const { MAX_GROUPS, TIER_INFO } = await import('./tiers.ts');
  assert.equal(TIER_INFO.max.perks.length, MAX_GROUPS.reduce((n, g) => n + g.items.length, 0));
  assert.ok(TIER_INFO.max.perks.every((p) => !/haftalık check-in/i.test(p)));
});
