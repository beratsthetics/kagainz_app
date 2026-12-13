// Rekabet ekranlarının üstündeki sekme: Lig, Düello, Sezon, Sıralama tek yerde.
// Sekme değişince ekran yerinde değişir (geri tuşu rekabete nereden gelindiyse oraya döner).
import { router } from 'expo-router';

import { Segmented } from '@/components/ui';

export type CompetitionTab = 'league' | 'duel' | 'season' | 'leaderboard';

const TABS: { value: CompetitionTab; label: string }[] = [
  { value: 'league', label: 'Lig' },
  { value: 'duel', label: 'Düello' },
  { value: 'season', label: 'Sezon' },
  { value: 'leaderboard', label: 'Sıralama' },
];

export function CompetitionTabs({ value }: { value: CompetitionTab }) {
  return (
    <Segmented
      options={TABS}
      value={value}
      onChange={(v) => {
        if (v !== value) router.replace(`/${v}`);
      }}
    />
  );
}
