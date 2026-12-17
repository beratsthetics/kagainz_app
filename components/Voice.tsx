import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Text } from '@/components/T';
import { Icon, PressScale, Row } from '@/components/ui';
import { fonts } from '@/constants/theme';
import { useSignedUrl } from '@/lib/media';
import { useColors } from '@/lib/theme';

export const VOICE_MAX_MS = 60000;
const RECORDING = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };

export function voiceMime(uri: string) {
  return /\.webm($|\?)/.test(uri) || Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
}

export function formatMs(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Basılı tut: kaydeder, bırakınca onDone ile gönderilir. 1 saniyeden kısa kayıt atılır,
// 60 saniyede kendiliğinden biter. Kayıt sürerken süre onTick ile üst bileşene bildirilir.
export function VoiceRecordButton({
  style,
  onDone,
  onTick,
  onError,
}: {
  style: object;
  onDone: (uri: string, ms: number) => void;
  onTick: (ms: number | null) => void;
  onError: (message: string) => void;
}) {
  const colors = useColors();
  const recorder = useAudioRecorder(RECORDING);
  const state = useAudioRecorderState(recorder, 200);
  const holding = useRef(false);
  // busy: kayıt gerçekten başladı. starting: izin/hazırlık sürüyor (parmak bu arada kalkabilir).
  const busy = useRef(false);
  const starting = useRef(false);

  async function start() {
    holding.current = true;
    if (busy.current || starting.current) return;
    starting.current = true;
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return onError('Sesli mesaj için mikrofon izni gerekiyor.');
      // İzin penceresi açıldıysa parmak çoktan kalkmıştır; bir sonraki basışta kaydeder.
      if (!holding.current) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: VOICE_MAX_MS / 1000 });
      busy.current = true;
    } catch {
      onError('Kayıt başlatılamadı.');
    } finally {
      starting.current = false;
    }
    // Hazırlık sürerken bırakıldıysa: kaydı burada bitir (yoksa mikrofon açık kalırdı).
    if (busy.current && !holding.current) await finish();
  }

  async function finish() {
    holding.current = false;
    // Kayıt henüz başlamadıysa start() kendi sonunda bitirir.
    if (!busy.current) return;
    busy.current = false;
    const ms = recorder.getStatus().durationMillis;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      // Durdurulamasa da arayüz kayıt modunda kalmasın.
    }
    onTick(null);
    if (ms < 1000 || !recorder.uri) return onError('Kaydetmek için mikrofona basılı tut.');
    onDone(recorder.uri, Math.min(ms, VOICE_MAX_MS));
  }

  useEffect(() => {
    if (state.isRecording) onTick(state.durationMillis);
    // 60 saniye dolunca kayıt kendiliğinden durur; bırakmayı beklemeden gönder.
    if (busy.current && !state.isRecording && state.durationMillis >= VOICE_MAX_MS - 500) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isRecording, state.durationMillis]);

  return (
    <Pressable onPressIn={start} onPressOut={finish} style={[style, state.isRecording && { backgroundColor: colors.danger, transform: [{ scale: 1.15 }] }]}>
      <Icon name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }} size={20} color={state.isRecording ? '#fff' : colors.onAccent} />
    </Pressable>
  );
}

// Mesaj balonundaki oynatıcı: oynat/durdur, ilerleyen dalga çubukları ve süre.
export function VoicePlayer({ path, ms, mine }: { path: string; ms: number | null; mine: boolean }) {
  const colors = useColors();
  const url = useSignedUrl('chat', path);
  const player = useAudioPlayer(url ? { uri: url } : null);
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration * 1000 : (ms ?? 0);
  const progress = total > 0 ? Math.min(1, (status.currentTime * 1000) / total) : 0;
  const ink = mine ? colors.onAccent : colors.text;
  const bars = useRef(waveform(path)).current;

  useEffect(() => {
    if (status.didJustFinish) {
      player.pause();
      player.seekTo(0);
    }
  }, [status.didJustFinish, player]);

  function toggle() {
    if (!url) return;
    if (status.playing) player.pause();
    else player.play();
  }

  return (
    <Row gap={8} style={{ minWidth: 200 }}>
      <PressScale onPress={toggle} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: mine ? colors.onAccentSoft : colors.accentSoft }}>
        <Icon
          name={status.playing ? { ios: 'pause.fill', android: 'pause', web: 'pause' } : { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
          size={16}
          color={mine ? colors.onAccent : colors.accentBright}
        />
      </PressScale>
      <Row gap={4} style={{ flex: 1, height: 28, alignItems: 'center' }}>
        {bars.map((h, i) => (
          <View key={i} style={{ flex: 1, height: h * 28, borderRadius: 2, backgroundColor: ink, opacity: i / bars.length <= progress && progress > 0 ? 1 : 0.3 }} />
        ))}
      </Row>
      <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: ink, opacity: 0.8 }}>
        {formatMs(status.playing || status.currentTime > 0 ? status.currentTime * 1000 : total)}
      </Text>
    </Row>
  );
}

// Dosya yolundan sabit görünümlü dalga çubukları (gerçek ses analizi değil).
function waveform(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: 24 }, () => {
    h = (h * 1103515245 + 12345) >>> 0;
    return 0.25 + ((h >>> 16) % 75) / 100;
  });
}
