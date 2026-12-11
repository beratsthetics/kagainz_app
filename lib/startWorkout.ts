import { router } from 'expo-router';

import { useAuth } from './auth';
import { askAccount } from './guestGate';
import { isTrainingDay, todaysDayIndex } from './program';
import { hasFeature } from './tiers';
import { useWorkouts } from './workouts';

// "Antrenmana başla" tek dokunuşta: devam eden varsa ona döner; programda bugün antrenman günü ve
// program açıksa o günü, değilse serbest antrenmanı başlatır. Misafir önce kayıt olur.
export function useStartWorkout() {
  const { session, tier } = useAuth();
  const { program, active, startDay, startEmpty } = useWorkouts();
  return () => {
    if (!session) return askAccount('workout');
    if (!active) {
      if (hasFeature(tier, 'training_programs') && isTrainingDay(program)) startDay(program.days[todaysDayIndex(program)]);
      else startEmpty();
    }
    router.push('/workout');
  };
}
