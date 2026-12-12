// Türkiye'nin 81 ili (plaka sırasıyla). Ödül kargo formunda il seçimi için.
export const PROVINCES = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin', 'Aydın', 'Balıkesir',
  'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli',
  'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari',
  'Hatay', 'Isparta', 'Mersin', 'İstanbul', 'İzmir', 'Kars', 'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir',
  'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin', 'Muğla', 'Muş', 'Nevşehir',
  'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Tekirdağ', 'Tokat',
  'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak', 'Van', 'Yozgat', 'Zonguldak', 'Aksaray', 'Bayburt', 'Karaman',
  'Kırıkkale', 'Batman', 'Şırnak', 'Bartın', 'Ardahan', 'Iğdır', 'Yalova', 'Karabük', 'Kilis', 'Osmaniye',
  'Düzce',
] as const;

// "0555 123 45 67" biçiminde gösterir; rakam dışını atar.
export function formatPhone(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('90') && d.length > 10) d = d.slice(2);
  if (d && !d.startsWith('0')) d = '0' + d;
  d = d.slice(0, 11);
  const parts = [d.slice(0, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean);
  return parts.join(' ');
}

export const isValidPhone = (s: string) => /^05\d{9}$/.test(s.replace(/\D/g, '').replace(/^90(?=5)/, '0').replace(/^(?=5)/, '0'));

// Türkiye saatiyle (UTC+3, yaz saati yok) "GG.AA.YYYY SS:DD" yazımını çözer; cihaz saat dilimi önemsiz.
export function parseTrDateTime(s: string): Date | null {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [d, mo, y, h, mi] = m.slice(1).map(Number);
  if (h > 23 || mi > 59) return null;
  const t = new Date(Date.UTC(y, mo - 1, d, h - 3, mi));
  const tr = new Date(t.getTime() + 3 * 3600_000);
  return tr.getUTCFullYear() === y && tr.getUTCMonth() === mo - 1 && tr.getUTCDate() === d ? t : null;
}
