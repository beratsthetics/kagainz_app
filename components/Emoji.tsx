// 3D emoji (Microsoft Fluent Emoji 3D, MIT; assets/emoji/LICENSE-fluentui-emoji.txt).
// Rozet, seri, meydan okuma gibi yerlerde metin emoji yerine görsel çizer; listede olmayan emoji metin kalır.
// Yeni emoji: github.com/microsoft/fluentui-emoji assets/<Ad>/3D/<ad>_3d.png, 160 px'e küçült, buraya ekle.
import { Image } from 'expo-image';

import { Text } from '@/components/T';

const IMAGES: Record<string, number> = {
  // Kilo: Fluent'te KG ağırlığı yok, aynı tarzda çizildi.
  '⚖': require('@/assets/emoji/kg_weight.png'),
  '⚡': require('@/assets/emoji/high_voltage.png'),
  '☀': require('@/assets/emoji/sun.png'),
  '🌙': require('@/assets/emoji/crescent_moon.png'),
  '🌅': require('@/assets/emoji/sunrise.png'),
  '⭐': require('@/assets/emoji/star.png'),
  '🌋': require('@/assets/emoji/volcano.png'),
  '🍗': require('@/assets/emoji/poultry_leg.png'),
  '🍽': require('@/assets/emoji/fork_and_knife_with_plate.png'),
  '🎁': require('@/assets/emoji/wrapped_gift.png'),
  '🎯': require('@/assets/emoji/bullseye.png'),
  '🏆': require('@/assets/emoji/trophy.png'),
  '🏋': require('@/assets/emoji/person_lifting_weights.png'),
  '👏': require('@/assets/emoji/clapping_hands.png'),
  '👑': require('@/assets/emoji/crown.png'),
  '💎': require('@/assets/emoji/gem_stone.png'),
  '💧': require('@/assets/emoji/droplet.png'),
  '💪': require('@/assets/emoji/flexed_biceps.png'),
  '💯': require('@/assets/emoji/hundred_points.png'),
  '📏': require('@/assets/emoji/straight_ruler.png'),
  '📒': require('@/assets/emoji/ledger.png'),
  '📣': require('@/assets/emoji/megaphone.png'),
  '📦': require('@/assets/emoji/package.png'),
  '📸': require('@/assets/emoji/camera_with_flash.png'),
  '🔓': require('@/assets/emoji/unlocked.png'),
  '🔥': require('@/assets/emoji/fire.png'),
  '🗓': require('@/assets/emoji/spiral_calendar.png'),
  '🛡': require('@/assets/emoji/shield.png'),
  '🥇': require('@/assets/emoji/1st_place_medal.png'),
  '🥈': require('@/assets/emoji/2nd_place_medal.png'),
  '🥉': require('@/assets/emoji/3rd_place_medal.png'),
  '🥩': require('@/assets/emoji/cut_of_meat.png'),
  '🦾': require('@/assets/emoji/mechanical_arm.png'),
  '🔒': require('@/assets/emoji/locked.png'),
  '🏅': require('@/assets/emoji/sports_medal.png'),
};

// Varyasyon seçicisi (U+FE0F) olmadan arar: '🏋️' ve '🏋' aynı görsel.
export function emojiImage(char: string) {
  return IMAGES[char.replace(/\uFE0F/g, '')];
}

export function Emoji({ char, size = 24 }: { char: string; size?: number }) {
  const src = emojiImage(char);
  if (!src) return <Text style={{ fontSize: size * 0.85, lineHeight: size * 1.15 }}>{char}</Text>;
  return <Image source={src} style={{ width: size, height: size }} contentFit="contain" accessibilityIgnoresInvertColors />;
}
