import type { LogEntry, MealSlot, SavedMeal } from './daily';

// Öğün ekleme penceresinde gösterilen "sık yediklerin": geçmiş günlerde aynı öğüne yazılanlar, en çok tekrar eden başta,
// eşitlikte en son yenen önde. Bugün o öğüne zaten yazılmış olanlar gösterilmez.
export function usuals(days: { day: string; entries: LogEntry[] }[], today: string, meal: MealSlot, limit = 3): SavedMeal[] {
  const eaten = new Set(days.find((d) => d.day === today)?.entries.filter((e) => e.meal === meal).map((e) => e.text));
  const found = new Map<string, { item: SavedMeal; count: number; last: string }>();
  for (const d of days) {
    if (d.day === today) continue;
    for (const e of d.entries) {
      if (e.meal !== meal || eaten.has(e.text)) continue;
      const seen = found.get(e.text);
      const newer = !seen || d.day >= seen.last;
      found.set(e.text, {
        item: newer ? { id: e.id, text: e.text, macros: e.macros } : seen.item,
        count: (seen?.count ?? 0) + 1,
        last: newer ? d.day : seen.last,
      });
    }
  }
  return [...found.values()]
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map((f) => f.item);
}

// Yazılan son yiyeceğin adını seçilen öneriyle değiştirir, başındaki miktar kalır: "2 yum" + "Yumurta" = "2 Yumurta".
export function completeLast(text: string, name: string): string {
  const cut = Math.max(...[...text.matchAll(/\n|,(?!\d)|\+|\s(?:ve|and)\s/gi)].map((m) => m.index + m[0].length), 0);
  const head = text.slice(0, cut);
  const last = text.slice(cut).trim();
  const amount = last.match(/^[\d.,/]+\s*(?:(?:g|gr|gram|kg|ml|adet|dilim|tabak|kase|avuç|ölçek|bardak|porsiyon)\s+)?/i)?.[0] ?? '';
  return `${head}${head && !/\s$/.test(head) ? ' ' : ''}${amount}${amount && !/\s$/.test(amount) ? ' ' : ''}${name}`;
}
