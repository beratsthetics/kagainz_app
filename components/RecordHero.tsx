// Antrenman sonu rekor kartı: ilk rekor büyük, öncekiyle farkı yanında; diğer rekorlar altta satır satır.
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/T';
import { Card, DISPLAY_LINE, Icon, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { exerciseById } from '@/lib/exercises';
import { tx } from '@/lib/i18n';
import { deltaText, setText } from '@/lib/setFormat';
import { makeStyles, useColors } from '@/lib/theme';
import type { PR } from '@/lib/workouts';

const nameOf = (p: PR) => exerciseById(p.exerciseId)?.trName ?? p.exerciseId;

export function RecordHero({ prs }: { prs: PR[] }) {
  const colors = useColors();
  const styles = useStyles();
  const scale = useSharedValue(0.6);
  const glow = useSharedValue(0);
  useEffect(() => {
    scale.value = withDelay(150, withSpring(1, { damping: 9, stiffness: 180 }));
    glow.value = withDelay(150, withSequence(withTiming(1, { duration: 350 }), withTiming(0.35, { duration: 900 })));
  }, [scale, glow]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const halo = useAnimatedStyle(() => ({ opacity: glow.value }));
  const [first, ...rest] = prs;
  if (!first) return null;

  return (
    <Card style={{ borderColor: colors.gold }}>
      <Row gap={spacing.md}>
        <Animated.View style={pop}>
          <Animated.View style={[styles.halo, halo]} />
          <View style={styles.cup}>
            <Icon name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} size={30} color={colors.gold} />
          </View>
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.eyebrow}>{prs.length > 1 ? tx('{0} yeni rekor', [prs.length]) : tx('Yeni rekor')}</Text>
          <Text numberOfLines={2} style={styles.name}>{nameOf(first)}</Text>
        </View>
      </Row>
      <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.big}>
        {setText(first.exerciseId, first.kg, first.reps)}
      </Text>
      <Was pr={first} />
      {rest.map((p) => (
        <View key={p.exerciseId} style={styles.row}>
          <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
            <Text numberOfLines={1} style={styles.rowName}>{nameOf(p)}</Text>
            <Text raw style={styles.rowValue}>{setText(p.exerciseId, p.kg, p.reps)}</Text>
          </Row>
          <Was pr={p} />
        </View>
      ))}
    </Card>
  );
}

// "Önceki 90 kg × 8" ve fark. Rekor daha hafif ama daha çok tekrarla geldiyse fark tahmini 1RM üzerindendir.
function Was({ pr }: { pr: PR }) {
  const colors = useColors();
  const styles = useStyles();
  if (!pr.prev) return null;
  const d = pr.kind === 'e1rm' ? null : deltaText(pr.exerciseId, { kg: Math.round((pr.kg - pr.prev.kg) * 100) / 100, reps: pr.reps - pr.prev.reps });
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
      <Text raw style={styles.prev}>{tx('Önceki en iyi {0}', [setText(pr.exerciseId, pr.prev.kg, pr.prev.reps)])}</Text>
      <View style={[styles.chip, { backgroundColor: colors.gold + '22' }]}>
        <Text raw style={styles.chipText}>{d ? d.text : tx('1RM ~{0} kg', [Math.round(pr.e1rm)])}</Text>
      </View>
    </Row>
  );
}

const useStyles = makeStyles((colors) => ({
  halo: { position: 'absolute', left: -6, top: -6, right: -6, bottom: -6, borderRadius: 34, backgroundColor: colors.gold + '33' },
  cup: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh, borderWidth: 1.5, borderColor: colors.gold },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.gold },
  name: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
  big: { fontFamily: fonts.display, fontSize: 46, lineHeight: 46 * DISPLAY_LINE, color: colors.text },
  prev: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.gold },
  row: { gap: 4, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  rowName: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  rowValue: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
}));
