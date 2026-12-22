import { useEffect, useState } from 'react';

// Belirli aralıkla yenilenen saat; interval null ise durur.
export function useNow(interval: number | null = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (interval == null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}
