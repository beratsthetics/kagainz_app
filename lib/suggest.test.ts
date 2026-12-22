import assert from 'node:assert/strict';
import { test } from 'node:test';

import { suggest } from './suggest';

const left = { kcal: 900, protein: 55, carb: 100, fat: 30 };

test('öğüne uygun, kalanı aşmayan öneriler', () => {
  const ideas = suggest(left, 'dinner', []);
  assert.equal(ideas.length, 3);
  assert.ok(ideas.every((i) => i.macros.kcal <= 940 && !/Whey|Kazein|yulaf/i.test(i.text)));
});

test('üyenin kendi yediği uyuyorsa en üstte', () => {
  const mine = [{ text: 'Benim tavuk kasem', macros: { kcal: 420, protein: 45, carb: 30, fat: 10 } }];
  assert.equal(suggest(left, 'dinner', mine)[0].text, 'Benim tavuk kasem');
});

test('kalori kalmadıysa öneri yok', () => {
  assert.deepEqual(suggest({ ...left, kcal: 40 }, 'snack', []), []);
});
