import assert from 'node:assert/strict';
import test from 'node:test';

import { palettes, readable, tierColors } from '../constants/theme';
import { DIVISION_COLORS } from './league';
import { LEVEL_BANDS } from './levels';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const over = (top: number[], alpha: number, base: number[]) => top.map((v, i) => v * alpha + base[i] * (1 - alpha));

const TEXT = ['text', 'textMuted', 'textDim', 'silver', 'accentBright', 'success', 'danger', 'gold', 'water'] as const;
const MACROS = ['protein', 'carb', 'fat'] as const;

for (const mode of ['dark', 'light'] as const) {
  const c = palettes[mode];
  test(`${mode}: yazı renkleri her yüzeyde okunur (4,5:1)`, () => {
    for (const key of TEXT)
      for (const bg of [c.background, c.surface, c.surfaceAlt])
        assert.ok(ratio(rgb(c[key]), rgb(bg)) >= 4.5, `${key} ${c[key]} / ${bg}: ${ratio(rgb(c[key]), rgb(bg)).toFixed(2)}`);
  });

  test(`${mode}: makro çubukları seçilir (3:1), yazısı okunur (4,5:1)`, () => {
    for (const key of MACROS)
      for (const bg of [c.surface, c.surfaceAlt]) {
        assert.ok(ratio(rgb(c[key]), rgb(bg)) >= 3, `${key} ${c[key]} / ${bg}: ${ratio(rgb(c[key]), rgb(bg)).toFixed(2)}`);
        assert.ok(ratio(rgb(readable(c[key], c)), rgb(bg)) >= 4.5, `${key} yazı / ${bg}`);
      }
  });

  // Lig ve seviye etiketi: aynı rengin %13'lük zemini üstünde.
  test(`${mode}: lig, seviye ve paket renkleri etiket olarak okunur`, () => {
    for (const color of [...DIVISION_COLORS, ...LEVEL_BANDS.map((b) => b.color), ...Object.values(tierColors).map((t) => t[0])]) {
      const ink = readable(color, c);
      const bg = over(rgb(color), 0.13, rgb(c.surface));
      assert.ok(ratio(rgb(ink), bg) >= 4.5, `${color} -> ${ink}: ${ratio(rgb(ink), bg).toFixed(2)}`);
    }
  });
}
