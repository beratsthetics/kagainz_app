import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { AnimatedLogo } from '@/components/AnimatedLogo';
import { Text } from '@/components/T';
import { Body, Button, Hero, PressScale, Sheet } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { closeAccountPrompt, GATE_REASONS, useAccountPrompt, type GateReason } from '@/lib/guestGate';
import { makeStyles, useColors } from '@/lib/theme';

// Misafir hesap isteyen bir şeye dokununca açılan pencere: ne için hesap gerektiği, kayıt ve giriş butonları.
export function AccountPrompt() {
  const reason = useAccountPrompt();
  const { session } = useAuth();
  const colors = useColors();
  const styles = useStyles();
  // Kapanış animasyonu sürerken metin boşalmasın.
  const last = useRef<GateReason>('account');
  if (reason) last.current = reason;

  useEffect(() => {
    if (session) closeAccountPrompt();
  }, [session]);

  function go(href: '/auth' | '/auth?mode=signin') {
    const r = last.current;
    closeAccountPrompt();
    router.push(href === '/auth' ? `/auth?reason=${r}` : href);
  }

  return (
    <Sheet visible={!!reason && !session} onClose={closeAccountPrompt}>
      <View style={styles.body}>
        <AnimatedLogo height={40} color={colors.text} key={reason ?? 'closed'} />
        <Hero lines={['Ücretsiz', 'hesap oluştur']} size={40} />
        <Body muted>{GATE_REASONS[last.current]}</Body>
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <Button title="Ücretsiz hesap oluştur" arrow onPress={() => go('/auth')} />
          <PressScale onPress={() => go('/auth?mode=signin')}>
            <Text style={styles.link}>Hesabım var, giriş yap</Text>
          </PressScale>
        </View>
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((colors) => ({
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted, textAlign: 'center', paddingVertical: spacing.xs },
}));
