// Set, kilo ve rekor metinleri tek yerden: ondalık virgülü dile göre, vücut ağırlığı "12 tekrar", plank "45 sn".
import { exerciseById } from './exercises';
import { locale, tx } from './i18n';
import { setKind, type Delta } from './workoutMath';

export const num = (n: number, digits = 2) => n.toLocaleString(locale(), { maximumFractionDigits: digits });

// Bölünmez boşluk: "92,5 kg × 8" dar satırda ortasından kırılmasın.
export const setText = (exerciseId: string, kg: number, reps: number) => plainSetText(exerciseId, kg, reps).replace(/ /g, '\u00A0');

function plainSetText(exerciseId: string, kg: number, reps: number): string {
  const kind = setKind(exerciseById(exerciseId));
  if (kind === 'time') return kg > 0 ? tx('+{0} kg · {1} sn', [num(kg), reps]) : tx('{0} sn', [reps]);
  if (kind === 'body') return kg > 0 ? tx('+{0} kg × {1}', [num(kg), reps]) : tx('{0} tekrar', [reps]);
  return tx('{0} kg × {1}', [num(kg), reps]);
}

// "+2,5 kg", "+1 tekrar", "aynı". Kilo arttıysa tekrar farkı söylenmez.
export function deltaText(exerciseId: string, d: Delta): { text: string; sign: -1 | 0 | 1 } {
  const n = d.kg !== 0 ? d.kg : d.reps;
  if (n === 0) return { text: tx('aynı'), sign: 0 };
  const v = `${n > 0 ? '+' : '−'}${num(Math.abs(n))}`;
  const unit = d.kg !== 0 ? 'kg' : setKind(exerciseById(exerciseId)) === 'time' ? tx('sn') : tx('tekrar');
  return { text: `${v} ${unit}`, sign: n > 0 ? 1 : -1 };
}
