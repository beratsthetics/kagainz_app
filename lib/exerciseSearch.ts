// Hareket arama: Türkçe harfsiz de bulur ("gogus" = göğüs), kas ve ekipman adıyla da arar, kelime sırası önemsiz.
import { MUSCLES, type Equipment, type Exercise, type MuscleGroup } from './exercises';

export const EQUIPMENT: Equipment[] = ['Barbell', 'Dumbbell', 'Makine', 'Kablo', 'Smith', 'Vücut ağırlığı'];

// Salonda kullanılan başka adlar.
const ALIASES: Record<Equipment, string> = {
  Barbell: 'halter bar',
  Dumbbell: 'dambil dumbell',
  Makine: 'machine alet',
  Kablo: 'cable makara',
  Smith: 'smith machine',
  'Vücut ağırlığı': 'bodyweight aletsiz evde',
};

export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function haystack(e: Exercise): string {
  const muscles = e.primary.map((m) => `${MUSCLES[m].name} ${MUSCLES[m].group}`).join(' ');
  return fold(`${e.trName} ${e.name} ${muscles} ${e.equipment} ${ALIASES[e.equipment]}`);
}

export type ExerciseFilter = { q?: string; group?: MuscleGroup | null; equipment?: Equipment | null };

export function searchExercises<T extends Exercise>(list: T[], { q = '', group, equipment }: ExerciseFilter): T[] {
  const words = fold(q).split(' ').filter(Boolean);
  const found = list.filter(
    (e) =>
      (!group || e.primary.some((m) => MUSCLES[m].group === group)) &&
      (!equipment || e.equipment === equipment) &&
      (() => {
        const h = haystack(e);
        // "pushup" yazan "push-up"ı da bulsun.
        const tight = h.replace(/ /g, '');
        return words.every((w) => h.includes(w) || tight.includes(w));
      })(),
  );
  if (!words.length) return found;
  // Adı aramayla başlayan, sonra adında geçen, sonra kas/ekipmanla eşleşen.
  const rank = (e: T) => {
    const names = [fold(e.trName), fold(e.name)];
    const s = words.join(' ');
    return names.some((n) => n.startsWith(s)) ? 0 : names.some((n) => words.every((w) => n.includes(w))) ? 1 : 2;
  };
  return found.map((e, i) => ({ e, i, r: rank(e) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.e);
}
