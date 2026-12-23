// Lig atlama ve düello zaferi için tam ekran an: renkli ışık, yaylanarak gelen kupa, konfeti, titreşim.
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { Emoji } from '@/components/Emoji';
import { Text } from '@/components/T';
import { Button, PressScale } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { Piece } from '@/lib/celebrate';
import { locale, tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const PIECES = 52;

export function CompetitionReveal({
  color,
  emoji,
  eyebrow,
  title,
  text,
  action,
  onAction,
  onClose,
  calm,
}: {
  color: string;
  emoji: string;
  eyebrow: string;
  title: string;
  text: string;
  action: string;
  onAction: () => void;
  onClose: () => void;
  // Kaybedilen ya da berabere biten düello: konfeti yok.
  calm?: boolean;
}) {
  const colors = useColors();
  const s = useSharedValue(0);
  useEffect(() => {
    s.value = withDelay(120, withSpring(1, { damping: 11, stiffness: 120 }));
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [s]);
  const pop = useAnimatedStyle(() => ({
    transform: [{ scale: 0.2 + 0.8 * s.value }, { rotate: `${(1 - s.value) * -30}deg` }],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: 0.28 * Math.min(1, s.value), transform: [{ scale: 0.5 + 0.7 * s.value }] }));
  const palette = [color, color, colors.gold, '#F4F4F5'];
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, styles.back]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tx('Kapat')} />
        {!calm && Array.from({ length: PIECES }, (_, i) => (
          <Piece key={i} color={palette[i % palette.length]} />
        ))}
        <View style={styles.body} pointerEvents="box-none">
          <View style={styles.medalBox} pointerEvents="none">
            <Animated.View style={[styles.glow, { backgroundColor: color }, glow]} />
            <Animated.View style={[styles.medal, { borderColor: color }, pop]}>
              <Emoji char={emoji} size={84} />
            </Animated.View>
          </View>
          <Text style={[styles.eyebrow, { color }]}>{tx(eyebrow)}</Text>
          <Text style={styles.title}>{title.toLocaleUpperCase(locale())}</Text>
          <Text style={styles.text}>{text}</Text>
          <View style={{ alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.md }}>
            <Button title={action} arrow onPress={onAction} />
            <PressScale onPress={onClose} style={{ alignSelf: 'center', padding: spacing.sm }}>
              <Text style={styles.close}>Kapat</Text>
            </PressScale>
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { backgroundColor: '#050608', alignItems: 'center', justifyContent: 'center' },
  body: { width: '100%', maxWidth: 420, alignItems: 'center', paddingHorizontal: spacing.lg, gap: 6 },
  medalBox: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg + spacing.sm },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110 },
  medal: { width: 150, height: 150, borderRadius: 75, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111215' },
  eyebrow: { fontFamily: fonts.bodyBold, fontSize: 14 },
  title: { fontFamily: fonts.display, fontSize: 40, lineHeight: 52, color: '#F4F4F5', textAlign: 'center' },
  text: { fontFamily: fonts.body, fontSize: 15, color: '#A1A1AA', textAlign: 'center' },
  close: { fontFamily: fonts.bodyBold, fontSize: 14, color: '#A1A1AA' },
});
