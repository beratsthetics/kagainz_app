import { useEffect } from 'react';

import { useAuth } from './auth';
import { useDuels, useLeagueResult, useTrophies } from './competition';
import { useProgress } from './progress';

// Rekabet rozetleri (Düello Ustası, Lig Atlayan, Sezon Kürsüsü) için sayaçları sunucudaki veriden günceller.
// Sayaçlar sadece artar: eski düello listeden düşse de kazanılan rozet kalır.
export function useCompetitionBadges() {
  const { session } = useAuth();
  const { record } = useProgress();
  const { duels } = useDuels();
  const league = useLeagueResult();
  const trophies = useTrophies(session?.user.id);

  useEffect(() => {
    if (!duels) return;
    const now = Date.now();
    const wins = duels.filter((d) => d.ends_at && new Date(d.ends_at).getTime() <= now && d.my_points > d.their_points).length;
    if (wins > 0) record('duelWins', wins);
  }, [duels, record]);

  useEffect(() => {
    if (league?.result === 'up') record('leagueUps', 1);
  }, [league, record]);

  useEffect(() => {
    const podiums = trophies.filter((t) => t.trophy === 'gold' || t.trophy === 'silver' || t.trophy === 'bronze').length;
    if (podiums > 0) record('podiums', podiums);
  }, [trophies, record]);
}
