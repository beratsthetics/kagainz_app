// Chat özelliklerinin seviye kilitleri. Sunucudaki kural 0020'dedir (can_use_feature); bu dosya
// arayüz için aynı hesabı yapar. Eşikler sunucudaki chat_feature_levels tablosundan gelir,
// gelmezse FEATURE_LEVELS kullanılır.
import { levelOf, xpFor } from './levels';
import type { Tier } from './tiers';

export type ChatFeature = 'reply' | 'photo' | 'gif' | 'voice';
export type FeatureLevels = Record<ChatFeature, number>;

export const FEATURES: ChatFeature[] = ['reply', 'photo', 'gif', 'voice'];
export const FEATURE_LEVELS: FeatureLevels = { reply: 2, photo: 3, gif: 5, voice: 7 };
export const FEATURE_LABELS: Record<ChatFeature, string> = {
  reply: 'Yanıt, alıntı ve @bahsetme',
  photo: 'Fotoğraf',
  gif: 'GIF ve çıkartma',
  voice: 'Sesli mesaj',
};

// Sunucudaki has_mention() ile aynı.
export const MENTION = /(^|\s)@[A-Za-z0-9._]{2,}/;
export function hasMention(body: string) {
  return MENTION.test(body);
}

export function isStaff(role: string | null | undefined) {
  return role === 'coach' || role === 'moderator';
}

// Max'ta hepsi açık, Pro ve Plus'ta 1 seviye erken.
export function requiredLevel(feature: ChatFeature, tier: Tier, levels: FeatureLevels = FEATURE_LEVELS) {
  if (tier === 'max') return 1;
  if (tier === 'pro' || tier === 'plus') return Math.max(1, levels[feature] - 1);
  return levels[feature];
}

export type Who = { xp: number | null | undefined; tier: Tier; role?: string | null };
export type LockState = { open: true } | { open: false; level: number; xpLeft: number };

export function lockState(feature: ChatFeature, who: Who, levels: FeatureLevels = FEATURE_LEVELS): LockState {
  if (isStaff(who.role)) return { open: true };
  const level = requiredLevel(feature, who.tier, levels);
  if (levelOf(who.xp) >= level) return { open: true };
  return { open: false, level, xpLeft: xpFor(level) - Math.max(0, who.xp ?? 0) };
}

// XP prevXp'den nextXp'ye çıkınca açılan özellikler (kutlama için).
export function newlyUnlocked(prevXp: number, nextXp: number, tier: Tier, levels: FeatureLevels = FEATURE_LEVELS) {
  const from = levelOf(prevXp);
  const to = levelOf(nextXp);
  return FEATURES.filter((f) => {
    const need = requiredLevel(f, tier, levels);
    return need > from && need <= to;
  });
}
