// Sunucudan ya da cihazdan gelen hatayı üyenin anlayacağı bir cümleye çevirir. İngilizce/teknik metin ekrana
// çıkmaz, geliştirirken konsola yazılır. Eksik SQL dosyaları yönetim panelindeki "Yayın kontrolü"nde görünür.
export const ERR_NOT_READY = 'Bu bölüm şu an açılamıyor. Biraz sonra tekrar dene.';
export const ERR_OFFLINE = 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.';
export const ERR_BUSY = 'Çok sık denedin. Biraz bekleyip tekrar dene.';
export const ERR_CODE = 'Kod ya da bağlantı geçersiz. Yenisini iste.';
export const ERR_DENIED = 'Bunu yapmaya iznin yok.';
export const ERR_GENERIC = 'Bir şeyler ters gitti. Biraz sonra tekrar dene.';

export function userError(message: string | null | undefined, fallback = ERR_GENERIC): string {
  const m = message ?? '';
  // Sunucudaki kurallar (raise exception) ve uygulamanın kendi metinleri Türkçe yazılır; olduğu gibi gösterilir.
  if (/[çğıöşüÇĞİÖŞÜ]/.test(m)) return m;
  if (typeof __DEV__ !== 'undefined' && __DEV__ && m) console.warn('[hata]', m);
  if (/failed to fetch|network|load failed|timed? ?out|connection/i.test(m)) return ERR_OFFLINE;
  if (/schema cache|does not exist|could not find|bucket not found/i.test(m)) return ERR_NOT_READY;
  if (/rate limit|security purposes|too many/i.test(m)) return ERR_BUSY;
  if (/(token|otp|code|link).*(expired|invalid)|(expired|invalid).*(token|otp|code|link)/i.test(m)) return ERR_CODE;
  if (/row-level security|permission denied|not authorized|unauthorized/i.test(m)) return ERR_DENIED;
  return fallback;
}
