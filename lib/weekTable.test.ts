import assert from 'node:assert/strict';
import test from 'node:test';

import { generateDay, shoppingList } from './mealplan';
import { cellKey, dayKcal, fillEmpty, tablePlan, todayIndex, writeCells, type WeekTable } from './weekTable';

const goals = { kcal: 2300, protein: 165, carb: 245, fat: 70 };
const eggs = { text: '2 yumurta', macros: { kcal: 143, protein: 12.6, carb: 0.7, fat: 9.5 } };
const plan = Array.from({ length: 7 }, (_, i) => generateDay(goals, 40 + i));

test('hafta pazartesiyle başlar', () => {
  assert.equal(todayIndex(new Date(2026, 11, 21)), 0);
  assert.equal(todayIndex(new Date(2026, 11, 27)), 6);
});

test('öğün birden çok güne yazılır ve tek günden silinir', () => {
  const t = writeCells({}, [0, 2, 4], 'breakfast', eggs);
  assert.deepEqual(Object.keys(t), ['0-breakfast', '2-breakfast', '4-breakfast']);
  assert.equal(dayKcal(t, 2), 143);
  assert.equal(writeCells(t, [2], 'breakfast', null)[cellKey(2, 'breakfast')], undefined);
  assert.equal(dayKcal(t, 1), 0);
});

test('hazır menü yalnız boş hücrelere yazılır', () => {
  const t = fillEmpty(writeCells({}, [0], 'breakfast', eggs), plan);
  assert.equal(Object.keys(t).length, 28);
  assert.equal(t['0-breakfast'].text, '2 yumurta');
});

test('hazır menüden dolan tablo aynı alışveriş listesini verir', () => {
  const { days, unknown } = tablePlan(fillEmpty({}, plan));
  assert.deepEqual(unknown.flat(), []);
  const names = (d: typeof plan) => shoppingList(d).map((i) => i.key).sort();
  assert.deepEqual(names(days), names(plan));
});

test('tanınmayan yemek listede kaybolmaz', () => {
  const t: WeekTable = writeCells({}, [1], 'dinner', { text: '2 yumurta, zıbırtı', macros: eggs.macros });
  const { days, unknown } = tablePlan(t);
  assert.deepEqual(unknown[1], ['zıbırtı']);
  assert.equal(shoppingList([days[1]]).length, 1);
});
