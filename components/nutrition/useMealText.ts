import { useMemo } from 'react';

import { searchLocal } from '@/lib/foodsearch';
import { tx } from '@/lib/i18n';
import { parseMeal, sumMacros } from '@/lib/macros';

// Yazılan öğün metninin çözümü: tanınan yiyecekler ve toplamları, listede olmayanlar ve son kelime için ad önerileri.
export function useMealText(text: string) {
  return useMemo(() => {
    const lines = parseMeal(text);
    const unknown = lines.filter((l) => !l.food).map((l) => l.input);
    const last = lines.at(-1);
    const query = (last?.input ?? '').replace(/^[\d.,/]+\s*(?:(?:g|gr|gram|kg|ml|adet|dilim|tabak|kase|avuç|ölçek|bardak)\s+)?/i, '');
    const matched = last?.food ? tx(last.food.name) : null;
    const names = query.length < 2 ? [] : searchLocal(query, 5).map((f) => tx(f.name)).filter((name) => name !== matched);
    // Yarım yazılmış son kelimenin önerisi varken "listede yok" denmez.
    const missing = last && !last.food && names.length ? unknown.slice(0, -1) : unknown;
    return { known: lines.filter((l) => l.food), unknown, missing, total: sumMacros(lines), names };
  }, [text]);
}
