// Antrenman süresi. Eskiden süre "bitir'e basılan an - başlangıç" idi; antrenman açık unutulup ertesi gün
// bitirilince 1285 dk gibi saatler sayılıyordu. Artık son set işaretlemesinden sonraki boşluk sayılmaz.

// Son hareketten bu kadar sonra bitirilen antrenmanda bitiş, son hareket + kısa pay sayılır.
export const IDLE_MS = 30 * 60_000;
export const TAIL_MS = 2 * 60_000;
// Bundan uzun süren kayıt gerçek değildir (eski kayıtlar); süre gösterilmez.
export const MAX_MINUTES = 300;

type Timed = { startedAt: string; endedAt?: string; lastActiveAt?: string };

// Bitir'e basıldığında yazılacak bitiş zamanı.
export function finishTime(s: Timed, now = Date.now()): string {
  const start = new Date(s.startedAt).getTime();
  const last = s.lastActiveAt ? new Date(s.lastActiveAt).getTime() : null;
  if (last != null && now - last > IDLE_MS) return new Date(Math.max(start, last + TAIL_MS)).toISOString();
  return new Date(now).toISOString();
}

// Dakika cinsinden süre; inanılmaz uzunsa (eski, açık unutulmuş kayıt) 0 döner ve gösterilmez.
export function sessionMinutes(s: Timed): number {
  const ms = new Date(s.endedAt ?? s.startedAt).getTime() - new Date(s.startedAt).getTime();
  const min = Math.max(1, Math.round(ms / 60_000));
  return min > MAX_MINUTES ? 0 : min;
}

// Paylaşılmış eski mesajlarda da (meta içinde 1285 gibi) süre gizlenir.
export const plausibleMinutes = (m: number | null | undefined) => (m != null && m > 0 && m <= MAX_MINUTES ? m : null);
