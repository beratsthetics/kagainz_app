import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exerciseById } from './exercises.ts';
import { DEFAULT_PROGRAM } from './program.ts';
import { buildPersonalProgram, fatBand, needsRefresh, PROGRAM_DAYS, type Intake } from './programGen.ts';

const base: Intake = { sex: 'male', heightCm: 180, weightKg: 80, measurements: {}, level: 'intermediate', days: 3, place: 'gym', weak: [], updatedAt: '2026-12-01T00:00:00Z' };

test('her gün sayısı için o kadar gün ve geçerli hareketler', () => {
  for (const days of PROGRAM_DAYS) {
    const p = buildPersonalProgram({ ...base, days });
    assert.equal(p.days.length, days);
    for (const d of p.days) {
      assert.ok(d.exercises.length >= 4);
      for (const e of d.exercises) assert.ok(exerciseById(e.exerciseId), e.exerciseId);
      assert.equal(new Set(d.exercises.map((e) => e.exerciseId)).size, d.exercises.length);
    }
  }
});

test('evde sadece dambıl ve vücut ağırlığı', () => {
  const p = buildPersonalProgram({ ...base, days: 4, place: 'home' });
  for (const d of p.days) for (const e of d.exercises) assert.ok(['Dumbbell', 'Vücut ağırlığı'].includes(exerciseById(e.exerciseId)!.equipment));
});

test('eksik bölge başa gelir, set ve hareket artar', () => {
  const plain = buildPersonalProgram(base);
  const weak = buildPersonalProgram({ ...base, weak: ['Omuz'] });
  const push = weak.days[0];
  assert.equal(exerciseById(push.exercises[0].exerciseId)!.primary.some((m) => m.endsWith('delts')), true);
  assert.ok(push.exercises.length > plain.days[0].exercises.length);
  assert.match(weak.note!, /Omuz/);
});

test('karın hiçbir günde yoksa son iki güne eklenir', () => {
  const p = buildPersonalProgram({ ...base, weak: ['Karın'] });
  const hasAbs = p.days.map((d) => d.exercises.some((e) => exerciseById(e.exerciseId)!.primary.includes('abs')));
  assert.deepEqual(hasAbs, [false, true, true]);
});

test('yağ oranı tekrar aralığını belirler', () => {
  assert.equal(fatBand('male', 25), 'high');
  assert.equal(fatBand('female', 18), 'low');
  assert.equal(fatBand('male'), 'mid');
  assert.equal(buildPersonalProgram({ ...base, fatPct: 28 }).days[0].exercises.at(-1)!.reps, '12-15');
});

test('koç şablonu temel alınır, şablon değişmez', () => {
  const before = JSON.stringify(DEFAULT_PROGRAM);
  const p = buildPersonalProgram({ ...base, weak: ['Göğüs'] }, DEFAULT_PROGRAM);
  assert.equal(JSON.stringify(DEFAULT_PROGRAM), before);
  assert.equal(p.days[0].exercises[0].exerciseId, 'incline_smith_press');
  assert.equal(p.days[0].exercises[0].sets, 3);
});

test('4 hafta sonra yenileme', () => {
  assert.equal(needsRefresh(base, Date.parse('2026-12-20')), false);
  assert.equal(needsRefresh(base, Date.parse('2027-01-05')), true);
  assert.equal(needsRefresh(null), false);
});

test('kol eksikse bile gün ağır hareketle başlar, güne en fazla 1 ek hareket', () => {
  const plain = buildPersonalProgram({ ...base, days: 4 });
  const p = buildPersonalProgram({ ...base, days: 4, weak: ['Omuz', 'Kol'] });
  assert.ok(!['curl', 'pushdown', 'overhead_extension'].includes(exerciseById(p.days[0].exercises[0].exerciseId)!.pattern));
  assert.ok(p.days[0].exercises.length <= plain.days[0].exercises.length + 1);
});
