import { useEffect, useState } from 'react';

import type { LogEntry } from '@/lib/daily';
import { dayKey, daysAgo, readItem, subscribeItem } from '@/lib/store';

export type LoggedDay = { day: string; date: Date; entries: LogEntry[] };

// Son 7 günün günlükleri (eskiden yeniye, sonuncusu bugün). Bir güne yazılınca yeniden okunur.
export function useWeekLog(today: string): LoggedDay[] {
  const [days, setDays] = useState<LoggedDay[]>([]);
  useEffect(() => {
    let alive = true;
    const dates = Array.from({ length: 7 }, (_, i) => daysAgo(6 - i));
    const load = () =>
      Promise.all(dates.map(async (date) => ({ day: dayKey(date), date, entries: await readItem<LogEntry[]>(`log:${dayKey(date)}`, []) }))).then(
        (list) => alive && setDays(list),
      );
    load();
    const off = dates.map((d) => subscribeItem(`log:${dayKey(d)}`, load));
    return () => {
      alive = false;
      off.forEach((f) => f());
    };
  }, [today]);
  return days;
}
