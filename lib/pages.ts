// Supabase tek sorguda en fazla (varsayılan) 1.000 satır verir ve fazlasını sessizce keser. Uzun süredir kayıt
// giren üyenin verisi bu sınırı aşar; bu yüzden satırlar sıralı anahtarla sayfa sayfa çekilir.
export const PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; error: unknown; count?: number | null };

// Bütün sayfalar gelirse satırları, biri bile gelmezse null döner: eksik veri tam veri sanılmaz.
export async function fetchAll<T extends { key: string }>(page: (after: string | null) => PromiseLike<Page<T>>): Promise<T[] | null> {
  const rows: T[] = [];
  let total: number | null = null;
  for (;;) {
    const { data, error, count } = await page(rows.length ? rows[rows.length - 1].key : null);
    if (error || !data) return null;
    total ??= count ?? null;
    rows.push(...data);
    // Sunucunun sınırı PAGE_SIZE'dan küçük ayarlanmış olabilir; toplam bilinmiyorsa boş sayfaya kadar sürer.
    if (!data.length || (total != null && rows.length >= total)) return rows;
  }
}
