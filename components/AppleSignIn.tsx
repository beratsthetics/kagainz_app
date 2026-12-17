// Apple ile giriş (sadece iOS). Google girişi olduğu için App Store şartı (4.8).
// Apple'ın kendi düğmesi kullanılır; tasarım kuralları bunu istiyor.
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { finishSignIn, useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

export function AppleSignInButton({ onStart, setError }: { onStart?: () => void; setError: (e: string | null) => void }) {
  const { signInWithApple } = useAuth();
  const { mode } = useTheme();
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAvailable).catch(() => {});
  }, []);

  if (!available) return null;

  async function press() {
    if (busy) return;
    onStart?.();
    setBusy(true);
    setError(null);
    const err = await signInWithApple();
    setBusy(false);
    if (err === 'cancelled') return;
    if (err) return setError(err);
    await finishSignIn();
  }

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        mode === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={999}
      style={{ height: 52, width: '100%', opacity: busy ? 0.5 : 1 }}
      onPress={press}
    />
  );
}
