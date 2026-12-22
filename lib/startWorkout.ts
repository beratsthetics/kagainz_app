import { router } from 'expo-router';

import { useAuth } from './auth';
import { askAccount } from './guestGate';
import { todaysDayIndex, type ProgramDay } from './program';
import { starterDay, starterProgress } from './starter';
import { hasFeature } from './tiers';
import { useWorkouts } from './workouts';

// Şimdi başlanacak gün: programı açık üyede bugünün (dinlenme günündeyse sıradaki) günü, ücretsiz üyede
// başlangıç programının sıradaki günü. Başlangıç programı bittiyse null (serbest antrenman).
export function useNextDay(): ProgramDay | null {
  const { tier } = useAuth();
  const { program, assigned, history } = useWorkouts();
  if (assigned || hasFeature(tier, 'training_programs')) return program.days[todaysDayIndex(program)] ?? null;
  const s = starterProgress(history);
  return s.next ? starterDay(s.next, s.week) : null;
}

// "Antrenmana başla" tek dokunuşta: devam eden varsa ona döner, yoksa sıradaki günü başlatır.
// empty: hareketsiz, serbest antrenman. Misafir önce kayıt olur.
export function useStartWorkout() {
  const { session } = useAuth();
  const { active, startDay, startEmpty } = useWorkouts();
  const day = useNextDay();
  return (empty = false) => {
    if (!session) return askAccount('workout');
    if (!active) {
      if (day && !empty) startDay(day);
      else startEmpty();
    }
    router.push('/workout');
  };
}
