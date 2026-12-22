import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { LevelProgress } from '@/components/Level';
import { Text } from '@/components/T';
import { Body, Button, Heading, Icon, Label, Row, Sheet } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  type ChatFeature,
  FEATURE_LABELS,
  FEATURE_LEVELS,
  FEATURES,
  type FeatureLevels,
  lockState,
  newlyUnlocked,
} from '@/lib/chatLocks';
import { tx } from '@/lib/i18n';
import { useCelebrate } from '@/lib/celebrate';
import { readItem, writeItem } from '@/lib/store';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

// Eşikler sunucudaki chat_feature_levels tablosundan bir kez okunur; okunamazsa varsayılanlar.
let cached: FeatureLevels | null = null;
function useFeatureLevels() {
  const [levels, setLevels] = useState<FeatureLevels>(cached ?? FEATURE_LEVELS);
  useEffect(() => {
    if (cached || !isSupabaseConfigured) return;
    supabase
      .from('chat_feature_levels')
      .select('feature, min_level')
      .then(({ data }) => {
        if (!data?.length) return;
        cached = { ...FEATURE_LEVELS };
        for (const r of data) if (r.feature in cached) cached[r.feature as ChatFeature] = r.min_level;
        setLevels(cached);
      });
  }, []);
  return levels;
}

export function useChatLocks() {
  const { profile, tier } = useAuth();
  const levels = useFeatureLevels();
  const who = { xp: profile?.xp, tier, role: profile?.role };
  return { lock: (f: ChatFeature) => lockState(f, who, levels), levels };
}

// Chat açıldığında son görülen XP'den bu yana açılan kilitleri kutlar. İlk açılışta kutlama yok.
export function useUnlockCelebration() {
  const { profile, tier, refreshProfile } = useAuth();
  const celebrate = useCelebrate();
  const levels = useFeatureLevels();
  const xp = profile?.xp;

  useEffect(() => {
    refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (xp == null || !profile?.id) return;
    const key = `chat:unlockXp:${profile.id}`;
    readItem<number | null>(key, null).then((seen) => {
      if (seen != null) {
        for (const f of newlyUnlocked(seen, xp, tier, levels)) {
          celebrate({ emoji: '🔓', title: tx('{0} açıldı', [tx(FEATURE_LABELS[f])]), subtitle: tx("Artık chat'te kullanabilirsin.") });
        }
      }
      if (seen !== xp) writeItem(key, xp, false);
    });
  }, [xp, tier, levels, profile?.id, celebrate]);
}

const XP_WAYS: [string, string][] = [
  ['Antrenmanı bitir', '+20'],
  ['Seriyi sürdür (gün başına)', '+5'],
  ['Haftalık meydan okuma', '+50'],
  ['Aylık check-in', '+30'],
  ['Form check gönder', '+20'],
  ['Tebrik al', '+5'],
  ['Chat mesajı (günde 10)', '+2'],
];

// Kilitli bir özelliğe dokununca: ne zaman açılacağı, tüm kilitler ve XP kazanma yolları.
export function ChatLockSheet({ feature, onClose }: { feature: ChatFeature | null; onClose: () => void }) {
  const colors = useColors();
  const { profile, tier } = useAuth();
  const { lock } = useChatLocks();
  const state = feature ? lock(feature) : null;

  const go = useCallback(() => {
    onClose();
    router.push('/plans');
  }, [onClose]);

  return (
    <Sheet visible={feature != null} onClose={onClose}>
      {feature && state && (
        <View style={{ gap: spacing.md }}>
          <Heading>{FEATURE_LABELS[feature]}</Heading>
          <Body muted>
            {state.open
              ? tx('Bu özellik sende açık.')
              : tx('Seviye {0} olunca açılır, {1} XP kaldı.', [state.level, state.xpLeft])}
          </Body>
          <LevelProgress xp={profile?.xp} plain />

          <View style={{ gap: spacing.xs }}>
            {FEATURES.map((f) => {
              const s = lock(f);
              return (
                <Row key={f} gap={spacing.sm}>
                  <Icon
                    name={s.open ? { ios: 'lock.open.fill', android: 'lock_open', web: 'lock_open' } : { ios: 'lock.fill', android: 'lock', web: 'lock' }}
                    size={14}
                    color={s.open ? colors.success : colors.textMuted}
                  />
                  <Text style={{ flex: 1, color: f === feature ? colors.text : colors.textMuted, fontFamily: f === feature ? fonts.bodyBold : fonts.body }}>
                    {FEATURE_LABELS[f]}
                  </Text>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted }}>{s.open ? tx('Açıldı') : tx('Seviye {0}', [s.level])}</Text>
                </Row>
              );
            })}
          </View>

          <Label>Nasıl XP kazanırım?</Label>
          <View style={{ gap: 4 }}>
            {XP_WAYS.map(([label, xp]) => (
              <Row key={label} gap={spacing.sm}>
                <Body style={{ flex: 1, fontSize: 14 }}>{label}</Body>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accentBright }}>{xp}</Text>
              </Row>
            ))}
          </View>

          {tier !== 'max' && (
            <>
              <Body muted style={{ fontSize: 13 }}>
                Pro ve Plus'ta kilitler 1 seviye erken açılır, Max'ta hepsi hemen açık.
              </Body>
              <Button title="Paketlere bak" variant="outline" onPress={go} />
            </>
          )}
        </View>
      )}
    </Sheet>
  );
}
