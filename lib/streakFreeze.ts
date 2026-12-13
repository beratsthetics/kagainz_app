// Seri dondurma: Pro ve üstünde ayda 2 hak. Kayıt girilmeyen gün(ler) için hak varsa
// o günler otomatik "donduruldu" (f) olarak işaretlenir ve seri bozulmaz.

export type FreezeDay = { m?: number; w?: number; f?: boolean };

export const FREEZES_PER_MONTH = 2;

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const minus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12);

export const isActive = (a?: FreezeDay) => Boolean(a && ((a.m ?? 0) > 0 || (a.w ?? 0) > 0 || a.f));
const isLogged = (a?: FreezeDay) => Boolean(a && ((a.m ?? 0) > 0 || (a.w ?? 0) > 0));

export function freezesUsed(activity: Record<string, FreezeDay>, today: Date) {
  const month = key(today).slice(0, 7);
  return Object.entries(activity).filter(([k, a]) => a.f && k.startsWith(month)).length;
}

// Dünden geriye boş günleri sayar. Boşluğun hepsi kalan hakla kapanıyorsa ve öncesinde
// kayıtlı bir gün (yani bozulacak bir seri) varsa, donacak günleri döner; yoksa boş dizi.
export function daysToFreeze(activity: Record<string, FreezeDay>, today: Date): string[] {
  const left = FREEZES_PER_MONTH - freezesUsed(activity, today);
  if (left <= 0) return [];
  const gap: string[] = [];
  for (let i = 1; i <= left + 1; i++) {
    const k = key(minus(today, i));
    if (isActive(activity[k])) break;
    gap.push(k);
  }
  if (gap.length === 0 || gap.length > left) return [];
  const before = key(minus(today, gap.length + 1));
  if (!isLogged(activity[before]) && !activity[before]?.f) return [];
  return gap;
}
