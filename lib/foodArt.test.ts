import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { foodArt, mealArt, palette } from './foodArt';
import { FOODS } from './foods';
import { parseMeal } from './macros';
import { label } from './mealplan';

test('her yiyeceğin çizilebilen bir resmi var', () => {
  const emoji = readFileSync(new URL('../components/Emoji.tsx', import.meta.url), 'utf8');
  for (const f of FOODS) {
    assert.notEqual(foodArt(f.key), '🍽', `${f.name} resimsiz`);
    assert.ok(emoji.includes(`'${foodArt(f.key)}': require(`), `${f.name}: ${foodArt(f.key)} Emoji.tsx'te yok`);
  }
});

test('öğünün yüzü ana yemektir, yağ sona kalır', () => {
  assert.deepEqual(mealArt('150 g tavuk göğsü, 150 g pirinç pilavı, 20 g zeytinyağı'), ['🍗', '🍚', '🫒']);
  assert.deepEqual(mealArt('zıbırtı'), ['🍽']);
});

test('dokunarak eklenen her yiyecek geri okununca aynı yiyecektir', () => {
  for (const slot of ['breakfast', 'lunch', 'dinner', 'snack'] as const)
    for (const { food, grams } of palette(slot)) {
      const [line, ...rest] = parseMeal(label(food, grams));
      assert.equal(rest.length, 0, food.name);
      assert.equal(line.food?.key, food.key, label(food, grams));
    }
});
