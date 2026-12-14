import assert from 'node:assert/strict';
import { test } from 'node:test';

import { billingPeriod, PRICES, YEARLY_MONTHS } from './tiers.ts';

test('paket fiyatları sırayla artar', () => {
  assert.ok(PRICES.pro != null && PRICES.plus != null && PRICES.max != null);
  assert.ok(PRICES.pro! < PRICES.plus! && PRICES.plus! < PRICES.max!);
  assert.equal(PRICES.max, 800);
});

test('Max yalnız aylık satılır, diğerleri yıllık da olur', () => {
  assert.equal(billingPeriod('max', 'year'), 'month');
  assert.equal(billingPeriod('max', 'month'), 'month');
  assert.equal(billingPeriod('pro', 'year'), 'year');
  assert.equal(billingPeriod('plus', 'year'), 'year');
  assert.equal(YEARLY_MONTHS, 10);
});
