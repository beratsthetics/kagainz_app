// Kullanıcı adı kuralları; sunucudaki kontrolle (0001, profiles.username) aynı.
export const USERNAME_RULES = [
  { text: '3-20 karakter', test: (s: string) => s.length >= 3 && s.length <= 20 },
  { text: 'Küçük harf, rakam, nokta veya alt çizgi', test: (s: string) => s.length > 0 && /^[a-z0-9_.]+$/.test(s) },
];

export const validUsername = (s: string) => USERNAME_RULES.every((r) => r.test(s));

const PLAIN: Record<string, string> = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c' };

// Yazarken düzeltir: büyük harf küçülür, boşluk silinir, Türkçe harf sadeleşir ("Işık" = "isik").
export function cleanUsername(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/\s|^@/g, '')
    .replace(/[ığüşöç]/g, (c) => PLAIN[c]);
}
