import assert from 'node:assert/strict';
import test from 'node:test';

import type { LogEntry, MealSlot } from './daily';
import { completeLast, usuals } from './usuals';

const e = (text: string, meal: MealSlot, kcal = 100): LogEntry => ({ id: `${text}-${kcal}`, text, meal, at: '', macros: { kcal, protein: 1, carb: 1, fat: 1 } });

test('sık yenenler: en çok tekrar eden başta, yalnız o öğün, bugün yazılan çıkmaz', () => {
  const days = [
    { day: '2026-12-20', entries: [e('yulaf', 'breakfast'), e('menemen', 'breakfast'), e('tavuk', 'dinner')] },
    { day: '2026-12-21', entries: [e('yulaf', 'breakfast'), e('simit', 'breakfast')] },
    { day: '2026-12-22', entries: [e('yulaf', 'breakfast', 320), e('peynir', 'breakfast')] },
    { day: '2026-12-23', entries: [e('peynir', 'breakfast')] },
  ];
  const list = usuals(days, '2026-12-23', 'breakfast');
  assert.deepEqual(list.map((i) => i.text), ['yulaf', 'simit', 'menemen']);
  // Miktarı değişmiş kaydın en son hâli eklenir.
  assert.equal(list[0].macros.kcal, 320);
  assert.deepEqual(usuals(days, '2026-12-23', 'snack'), []);
});

test('öneri yalnız son yiyeceğin adını değiştirir, miktar ve öncekiler kalır', () => {
  assert.equal(completeLast('2 yum', 'Yumurta'), '2 Yumurta');
  assert.equal(completeLast('150g tav', 'Tavuk göğsü'), '150g Tavuk göğsü');
  assert.equal(completeLast('2 yumurta, 1 dilim ekm', 'Tam buğday ekmeği'), '2 yumurta, 1 dilim Tam buğday ekmeği');
  assert.equal(completeLast('1,5 dilim ekm', 'Beyaz ekmek'), '1,5 dilim Beyaz ekmek');
  assert.equal(completeLast('pilav ve ayr', 'Ayran'), 'pilav ve Ayran');
  assert.equal(completeLast('muz', 'Muz'), 'Muz');
});
