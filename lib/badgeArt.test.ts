import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { BADGE_ART, badgeRarity, badgeSvg, type ArtTier } from './badgeArt.ts';

// Rozet listesi progress.tsx'te (React içerdiği için burada import edilmez); id ve paketleri dosyadan okunur.
const src = readFileSync(new URL('./progress.tsx', import.meta.url), 'utf8');
const badges = [...src.matchAll(/\{ id: '([a-z0-9_]+)', title: '[^']+', description: .*?tier: '(free|pro|plus|max)'/g)].map((m) => ({ id: m[1], tier: m[2] as ArtTier }));

test('her rozetin özel çizimi var, emoji kalmadı', () => {
  assert.equal(badges.length, 24);
  for (const b of badges) assert.ok(BADGE_ART[b.id], `${b.id} çizimi yok`);
  assert.ok(!/emoji:/.test(src.slice(src.indexOf('export const BADGES'), src.indexOf('];', src.indexOf('export const BADGES')))));
});

test('SVG her durumda düzgün üretilir', () => {
  for (const b of badges)
    for (const state of ['earned', 'dim', 'locked'] as const) {
      const xml = badgeSvg(b.id, b.tier, state);
      assert.ok(xml.startsWith('<svg') && xml.endsWith('</svg>'));
      assert.ok(!/NaN|undefined|class="F"|currentColor/.test(xml), `${b.id} ${state}`);
      assert.equal((xml.match(/<g\b/g) ?? []).length, (xml.match(/<\/g>/g) ?? []).length);
    }
});

test('parlama nadirlikle artar, kazanılmamışta parlama yok', () => {
  assert.ok(badgeRarity('first_meal', 'free') < badgeRarity('pro_member', 'pro'));
  assert.ok(badgeRarity('pro_member', 'pro') < badgeRarity('max_member', 'max'));
  assert.ok(badgeRarity('streak_100', 'max') > badgeRarity('max_member', 'max'));
  assert.ok(!badgeSvg('streak_100', 'max', 'dim').includes('glow'));
  assert.ok(badgeSvg('streak_100', 'max', 'earned').includes('glow'));
});
