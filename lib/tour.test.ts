import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { EN } from './i18n-en.ts';
import { isNewMember, TOUR } from './tour.ts';

test('tur yalnız kaydının ilk 7 günündeki üyeye açılır', () => {
  const now = Date.parse('2026-12-23T12:00:00Z');
  assert.equal(isNewMember('2026-12-23T11:59:00Z', now), true);
  assert.equal(isNewMember('2026-12-17T12:00:01Z', now), true);
  assert.equal(isNewMember('2026-12-16T11:59:59Z', now), false);
  assert.equal(isNewMember(null, now), false);
});

test('turdaki her durak alt çubukta var, her metnin İngilizcesi var', () => {
  const tabs = readFileSync(new URL('../app/(tabs)/_layout.tsx', import.meta.url), 'utf8');
  for (const t of TOUR) {
    if (t.stop !== 'plus') assert.ok(tabs.includes(`name="${t.stop}"`), t.stop);
    assert.ok(EN[t.title], t.title);
    assert.ok(EN[t.body], t.body);
  }
});
