// Dinlenme bitince titreşim ve ses. Kök layout'ta durur: antrenman küçültülüp başka sekmeye geçilse de uyarır.
import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useNow } from '@/lib/useNow';
import { useWorkouts } from '@/lib/workouts';

export function RestWatcher() {
  const { rest, stopRest } = useWorkouts();
  const now = useNow(rest ? 250 : null);
  const beep = useAudioPlayer(require('@/assets/sounds/rest-done.wav'));

  useEffect(() => {
    if (!rest || now < rest.endsAt) return;
    // Uygulama kapalıyken çoktan bitmiş dinlenme sessizce kapanır; bildirimi zaten geldi.
    if (now - rest.endsAt <= 3000) {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      beep.seekTo(0);
      beep.play();
    }
    stopRest();
  }, [rest, now, stopRest, beep]);

  return null;
}
