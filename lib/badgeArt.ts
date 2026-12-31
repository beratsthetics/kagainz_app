// Rozet çizimleri (Kalkan tarzı). Kaynak: /mnt/project-files/.task-notes/.../gen (art.mjs, gen2.mjs) ile üretilir, webp'ye çevrilir.
// on: kazanılmış, off: kazanılmamış (gri). Metro statik require ister, bu yüzden liste elle açık yazılı.
import type { ImageSourcePropType } from 'react-native';

type Art = { on: ImageSourcePropType; off: ImageSourcePropType };

export const BADGE_ART: Record<string, Art> = {
  checkins_4: { on: require('@/assets/badges/checkins_4.webp'), off: require('@/assets/badges/checkins_4-off.webp') },
  duel_win: { on: require('@/assets/badges/duel_win.webp'), off: require('@/assets/badges/duel_win-off.webp') },
  first_checkin: { on: require('@/assets/badges/first_checkin.webp'), off: require('@/assets/badges/first_checkin-off.webp') },
  first_form_check: { on: require('@/assets/badges/first_form_check.webp'), off: require('@/assets/badges/first_form_check-off.webp') },
  first_kudos: { on: require('@/assets/badges/first_kudos.webp'), off: require('@/assets/badges/first_kudos-off.webp') },
  first_meal: { on: require('@/assets/badges/first_meal.webp'), off: require('@/assets/badges/first_meal-off.webp') },
  first_post: { on: require('@/assets/badges/first_post.webp'), off: require('@/assets/badges/first_post-off.webp') },
  first_pr: { on: require('@/assets/badges/first_pr.webp'), off: require('@/assets/badges/first_pr-off.webp') },
  first_scan: { on: require('@/assets/badges/first_scan.webp'), off: require('@/assets/badges/first_scan-off.webp') },
  first_workout: { on: require('@/assets/badges/first_workout.webp'), off: require('@/assets/badges/first_workout-off.webp') },
  iron_100: { on: require('@/assets/badges/iron_100.webp'), off: require('@/assets/badges/iron_100-off.webp') },
  league_up: { on: require('@/assets/badges/league_up.webp'), off: require('@/assets/badges/league_up-off.webp') },
  max_member: { on: require('@/assets/badges/max_member.webp'), off: require('@/assets/badges/max_member-off.webp') },
  meals_100: { on: require('@/assets/badges/meals_100.webp'), off: require('@/assets/badges/meals_100-off.webp') },
  plus_member: { on: require('@/assets/badges/plus_member.webp'), off: require('@/assets/badges/plus_member-off.webp') },
  pro_member: { on: require('@/assets/badges/pro_member.webp'), off: require('@/assets/badges/pro_member-off.webp') },
  protein_7: { on: require('@/assets/badges/protein_7.webp'), off: require('@/assets/badges/protein_7-off.webp') },
  protein_day: { on: require('@/assets/badges/protein_day.webp'), off: require('@/assets/badges/protein_day-off.webp') },
  prs_10: { on: require('@/assets/badges/prs_10.webp'), off: require('@/assets/badges/prs_10-off.webp') },
  season_podium: { on: require('@/assets/badges/season_podium.webp'), off: require('@/assets/badges/season_podium-off.webp') },
  streak_100: { on: require('@/assets/badges/streak_100.webp'), off: require('@/assets/badges/streak_100-off.webp') },
  streak_3: { on: require('@/assets/badges/streak_3.webp'), off: require('@/assets/badges/streak_3-off.webp') },
  streak_30: { on: require('@/assets/badges/streak_30.webp'), off: require('@/assets/badges/streak_30-off.webp') },
  streak_7: { on: require('@/assets/badges/streak_7.webp'), off: require('@/assets/badges/streak_7-off.webp') },
  streak_freeze: { on: require('@/assets/badges/streak_freeze.webp'), off: require('@/assets/badges/streak_freeze-off.webp') },
  water_day: { on: require('@/assets/badges/water_day.webp'), off: require('@/assets/badges/water_day-off.webp') },
  workouts_10: { on: require('@/assets/badges/workouts_10.webp'), off: require('@/assets/badges/workouts_10-off.webp') },
  workouts_50: { on: require('@/assets/badges/workouts_50.webp'), off: require('@/assets/badges/workouts_50-off.webp') },
};

// Seviye rozetleri, aralığın başladığı seviyeye göre (lib/levels.ts LEVEL_BANDS).
export const LEVEL_ART: Record<number, Art> = {
  1: { on: require('@/assets/badges/lv1.webp'), off: require('@/assets/badges/lv1-off.webp') },
  5: { on: require('@/assets/badges/lv5.webp'), off: require('@/assets/badges/lv5-off.webp') },
  10: { on: require('@/assets/badges/lv10.webp'), off: require('@/assets/badges/lv10-off.webp') },
  20: { on: require('@/assets/badges/lv20.webp'), off: require('@/assets/badges/lv20-off.webp') },
  30: { on: require('@/assets/badges/lv30.webp'), off: require('@/assets/badges/lv30-off.webp') },
};
