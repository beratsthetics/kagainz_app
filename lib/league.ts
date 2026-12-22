// Lig ve düello için saf hesaplar. Sunucudaki kurallarla aynı (0031_competition.sql); ekranda bölge ve süre göstermek için.

export const DIVISIONS = ['Bronz', 'Gümüş', 'Altın', 'Elmas'] as const;
export const DIVISION_COLORS = ['#C27C4E', '#A9B1BC', '#E2B33C', '#5CC8F2'] as const;
export const LEAGUE_SIZE = 25;

// Puan kuralları (0031_competition.sql ile aynı; değişirse ikisi birlikte değişmeli).
// Lig haftalık, sezon aylık: ikisi de bu puanlardan oluşur.
export const POINT_RULES: [kind: string, label: string, rule: string][] = [
  ['workout', 'Antrenman', '10 + set başına 1 (en az 15 dk, 6 set)'],
  ['pr', 'Rekor', '5, haftada en fazla 5'],
  ['nutrition', 'Beslenme günü', '5 (3 öğün, hedefin %80-120)'],
  ['weight', 'Tartı', '1, haftada en fazla 3'],
  ['streak', '7 gün seri', '10'],
];
export const POINT_LIMITS = 'Günde en fazla 60, haftada en fazla 300 puan. Bir günde en fazla 2 antrenman puan alır, aralarında 4 saat olmalı. Gerçek tempoya sığmayan antrenman (set başına 40 saniyeden kısa) puan almaz.';
export const ZONE = 5;
// Haftalık puan sınırı (sunucu da aynı sınırı uygular, bkz. POINT_LIMITS).
export const WEEK_CAP = 300;

export type Zone = 'up' | 'down' | 'stay';

// Bir gruptan yükselen kişi sayısı: en fazla 5 ve grubun en fazla üçte biri (0061). Küçük grupta herkes yükselmez.
export function promoteSlots(size: number) {
  return Math.min(ZONE, Math.floor(size / 3));
}

// SQL league_zone ile aynı (0061): yükselme sayısı içinde ve puanı > 0 ise yükselir (Elmas hariç);
// Bronz dışında puanı 0 olan ya da 10+ kişilik ligde son 5'te olan düşer.
export function zoneFor(rank: number, size: number, points: number, division: number): Zone {
  if (division < 3 && rank <= promoteSlots(size) && points > 0) return 'up';
  if (division > 0 && (points === 0 || (size >= 10 && rank > size - ZONE))) return 'down';
  return 'stay';
}

// Antrenman puanı önizlemesi (sunucu: en az 15 dk ve 6 set ise 10 + set başına 1, en fazla 25 set).
export function workoutPoints(minutes: number, sets: number) {
  return minutes >= 15 && sets >= 6 ? 10 + Math.min(sets, 25) : 0;
}

// Türkiye saati UTC+3 (yaz saati yok). Bir sonraki pazartesi 00:00 TR.
const TR_OFFSET_MS = 3 * 3600_000;
export function nextWeekReset(now: Date) {
  const tr = new Date(now.getTime() + TR_OFFSET_MS);
  const dow = (tr.getUTCDay() + 6) % 7; // pazartesi 0
  const monday = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate() + 7 - dow);
  return new Date(monday - TR_OFFSET_MS);
}

// Kalan süre: gün ve saat (saat yukarı yuvarlanmaz; 0 gün 0 saat ise dakika).
export function timeLeft(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
}

export type DuelState = 'open' | 'live' | 'won' | 'lost' | 'draw';
export function duelState(d: { starts_at: string | null; ends_at: string | null; my_points: number; their_points: number }, now: Date): DuelState {
  if (!d.starts_at || !d.ends_at) return 'open';
  if (now.getTime() < new Date(d.ends_at).getTime()) return 'live';
  if (d.my_points === d.their_points) return 'draw';
  return d.my_points > d.their_points ? 'won' : 'lost';
}

// Bir üst sıradakini geçmek için gereken puan (ilk sıradaysa null).
export function pointsToPass(points: number[], myIndex: number) {
  if (myIndex <= 0) return null;
  return points[myIndex - 1] - points[myIndex] + 1;
}

// Profil istatistiği: bitmiş düellolardan galibiyet/mağlubiyet/beraberlik ve süren düello sayısı.
export function duelRecord(duels: Parameters<typeof duelState>[0][], now: Date) {
  const r = { won: 0, lost: 0, draw: 0, live: 0 };
  for (const d of duels) {
    const s = duelState(d, now);
    if (s !== 'open') r[s] += 1;
  }
  return r;
}

// Günlük puan sınırı (award_points ile aynı).
export const DAY_CAP = 60;

// Sunucunun tr_today() ile aynı gün: Türkiye UTC+3, yaz saati yok.
export function trDay(now = new Date()): string {
  return new Date(now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

// Bugün daha alınabilecek puan: günlük ve haftalık sınırdan kalanın küçüğü.
export function pointsLeftToday(todaySum: number, weekSum: number): number {
  return Math.max(0, Math.min(DAY_CAP - todaySum, WEEK_CAP - weekSum));
}

// Ligde senden hemen önceki ve sonraki kişi. Satırlar sıraya göre gelir; listede yoksan null.
export function rivalsOf<T extends { points: number; is_me: boolean }>(rows: T[]) {
  const i = rows.findIndex((r) => r.is_me);
  if (i < 0) return null;
  return { me: rows[i], ahead: rows[i - 1] ?? null, behind: rows[i + 1] ?? null };
}

// Bu kadar puan yaklaşık kaç antrenman eder (ortalama 15 setlik antrenman: 25 puan).
export function workoutsFor(points: number) {
  return Math.max(1, Math.ceil(points / workoutPoints(60, 15)));
}

// Sıralamada bir üsttekini geçmek için gereken değer. Eşit değerler aynı sırayı paylaşır; kimse yoksa null.
export function valueToPass(rows: { value: number; is_me: boolean }[]) {
  const me = rows.find((r) => r.is_me);
  if (!me) return null;
  const above = rows.filter((r) => r.value > me.value).map((r) => r.value);
  return above.length ? Math.min(...above) - me.value + 1 : null;
}
