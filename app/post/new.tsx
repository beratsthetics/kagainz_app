import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/T';
import { Avatar, Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { CAPTION_MAX, checkMedia, MAX_VIDEO_SECONDS } from '@/lib/friendship';
import { pickFromGallery, sharePost, type Draft, type PostKind } from '@/lib/posts';
import { isPreview } from '@/lib/preview';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

// Paylaşım ekranı: kamera hemen açılır (Instagram ve TikTok gibi). Altta Gönderi / Hikaye seçilir,
// deklanşörün üstünde Fotoğraf / Video. Galeri sol altta. Çekince tam ekran önizleme ve açıklama.

type Asset = Draft['asset'];
type Capture = 'photo' | 'video';

const WHITE = '#FFFFFF';
const sample = (n: number) => supabase.storage.from('social').getPublicUrl(`social-sample-${n}`).data.publicUrl;

export default function CreateScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ kind?: string; previewShot?: string }>();
  const { session, profile } = useAuth();
  const [kind, setKind] = useState<PostKind>(params.kind === 'story' ? 'story' : 'post');
  const [capture, setCapture] = useState<Capture>('photo');
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [asset, setAsset] = useState<Asset | null>(() => (isPreview && params.previewShot ? { uri: sample(1), type: 'image', mimeType: 'image/jpeg' } : null));
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cam, requestCam] = useCameraPermissions();
  const [mic, requestMic] = useMicrophonePermissions();
  const camera = useRef<CameraView>(null);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  function accept(a: Asset) {
    const checked = checkMedia(a);
    if ('error' in checked) return setError(checked.error);
    setError(null);
    setAsset(a);
  }

  async function gallery() {
    const a = await pickFromGallery();
    if (a) accept(a);
  }

  async function shoot() {
    if (!camera.current) return;
    if (capture === 'photo') {
      const pic = await camera.current.takePictureAsync({ quality: 0.7 });
      if (pic?.uri) accept({ uri: pic.uri, type: 'image', mimeType: 'image/jpeg' });
      return;
    }
    if (recording) return camera.current.stopRecording();
    if (!mic?.granted && !(await requestMic()).granted) return setError('Sesli video için mikrofona izin ver.');
    setSeconds(0);
    setRecording(true);
    try {
      const v = await camera.current.recordAsync({ maxDuration: MAX_VIDEO_SECONDS });
      if (v?.uri) accept({ uri: v.uri, type: 'video', mimeType: v.uri.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4' });
    } catch {
      setError('Video kaydedilemedi. Tekrar dene.');
    } finally {
      setRecording(false);
    }
  }

  async function share() {
    if (!asset || !session) return;
    if (!profile?.username) return router.push('/auth/username');
    setBusy(true);
    setError(null);
    const r = await sharePost(session.user.id, { kind, asset, caption });
    setBusy(false);
    if (r.error) return setError(r.error);
    if (kind === 'story') return router.replace({ pathname: '/story/[user]', params: { user: session.user.id } });
    if (r.id) router.replace({ pathname: '/post/[id]', params: { id: String(r.id), held: r.held ? '1' : undefined } });
  }

  // ─────────────── Önizleme: çekilen ya da seçilen medya ───────────────
  if (asset) {
    const checked = checkMedia(asset);
    const video = 'kind' in checked && checked.kind === 'video';
    return (
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {video ? <PreviewVideo uri={asset.uri} /> : <Image source={{ uri: asset.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />}
        <LinearGradient colors={['rgba(0,0,0,0.5)', 'transparent']} style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
          <RoundButton label="Geri" icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={() => (setAsset(null), setCaption(''), setError(null))} />
          <Text style={styles.title}>{kind === 'story' ? 'Hikaye' : 'Yeni gönderi'}</Text>
          <View style={{ width: 40 }} />
        </LinearGradient>
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={[styles.bottomPanel, { paddingBottom: insets.bottom + spacing.md }]}>
          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder={tx(kind === 'story' ? 'Bir şey yaz...' : 'Açıklama ekle...')}
            placeholderTextColor="rgba(255,255,255,0.6)"
            maxLength={CAPTION_MAX}
            multiline
            style={styles.caption}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          {kind === 'story' ? (
            <PressScale onPress={share} disabled={busy} accessibilityLabel="Hikayene ekle">
              <Row gap={spacing.sm} style={styles.storyButton}>
                <Avatar name={profile?.username} path={profile?.avatar_url ?? null} size={28} />
                <Text style={styles.storyButtonText}>Hikayene ekle</Text>
                {busy && <ActivityIndicator color="#08090B" />}
              </Row>
            </PressScale>
          ) : (
            <PressScale onPress={share} disabled={busy} accessibilityLabel="Paylaş">
              <View style={[styles.shareButton, { backgroundColor: colors.accent }]}>
                {busy ? <ActivityIndicator color={WHITE} /> : <Text style={styles.shareText}>Paylaş</Text>}
              </View>
            </PressScale>
          )}
        </LinearGradient>
      </KeyboardAvoidingView>
    );
  }

  // ─────────────── Kamera ───────────────
  const camReady = !!cam?.granted && !isPreview;
  return (
    <View style={styles.root}>
      {camReady ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mode={capture === 'video' ? 'video' : 'picture'} videoQuality="720p" />
      ) : isPreview ? (
        <Image source={{ uri: sample(0) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={styles.permission}>
          <Icon name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={32} color={WHITE} />
          <Text style={styles.permissionTitle}>Kamerayı aç</Text>
          <Text style={styles.permissionBody}>Fotoğraf, video ve hikaye çekmek için kameraya izin ver. Galeriden de seçebilirsin.</Text>
          <PressScale onPress={requestCam} accessibilityLabel="İzin ver">
            <View style={[styles.shareButton, { backgroundColor: colors.accent, paddingHorizontal: spacing.xl }]}>
              <Text style={styles.shareText}>İzin ver</Text>
            </View>
          </PressScale>
        </View>
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <RoundButton label="Kapat" icon={{ ios: 'xmark', android: 'close', web: 'close' }} onPress={close} />
        {recording ? (
          <View style={styles.timer}>
            <View style={styles.recDot} />
            <Text raw style={styles.timerText}>{`0:${String(seconds).padStart(2, '0')}`}</Text>
          </View>
        ) : (
          <View />
        )}
        <RoundButton label="Kamerayı çevir" icon={{ ios: 'arrow.triangle.2.circlepath.camera', android: 'flip_camera_ios', web: 'flip_camera_ios' }} onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}>
        {error && <Text style={[styles.error, { textAlign: 'center' }]}>{error}</Text>}
        {!recording && (
          <Row gap={spacing.sm} style={{ justifyContent: 'center' }}>
            <Toggle label="Fotoğraf" active={capture === 'photo'} onPress={() => setCapture('photo')} />
            <Toggle label="Video" active={capture === 'video'} onPress={() => setCapture('video')} />
          </Row>
        )}
        <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl }}>
          <PressScale onPress={gallery} accessibilityLabel="Galeriden seç">
            <View style={styles.gallery}>
              <Icon name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={22} color={WHITE} />
            </View>
          </PressScale>
          <Pressable onPress={shoot} disabled={!camReady} accessibilityRole="button" accessibilityLabel={tx(capture === 'photo' ? 'Fotoğraf çek' : recording ? 'Kaydı durdur' : 'Video çek')}>
            <View style={[styles.shutterRing, recording && { borderColor: colors.danger }]}>
              <View style={[styles.shutter, capture === 'video' && { backgroundColor: colors.danger }, recording && styles.shutterStop]} />
            </View>
          </Pressable>
          <View style={{ width: 48 }} />
        </Row>
        {!recording && (
          <Row gap={spacing.xl} style={{ justifyContent: 'center' }}>
            <ModeTab label="GÖNDERİ" active={kind === 'post'} onPress={() => setKind('post')} />
            <ModeTab label="HİKAYE" active={kind === 'story'} onPress={() => setKind('story')} />
          </Row>
        )}
      </View>
    </View>
  );
}

function RoundButton({ label, icon, onPress }: { label: string; icon: Parameters<typeof Icon>[0]['name']; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label}>
      <View style={styles.round}>
        <Icon name={icon} size={20} color={WHITE} />
      </View>
    </PressScale>
  );
}

function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label}>
      <View style={[styles.toggle, active && styles.toggleActive]}>
        <Text style={[styles.toggleText, active && { color: '#08090B' }]}>{label}</Text>
      </View>
    </PressScale>
  );
}

function ModeTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Text style={[styles.mode, { opacity: active ? 1 : 0.55 }]}>{label}</Text>
        <View style={[styles.modeDot, { opacity: active ? 1 : 0 }]} />
      </View>
    </PressScale>
  );
}

function PreviewVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} surfaceType="textureView" />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingBottom: spacing.lg },
  title: { fontFamily: fonts.bodyBold, fontSize: 16, color: WHITE },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F87171' },
  timerText: { fontFamily: fonts.bodyBold, fontSize: 14, color: WHITE, fontVariant: ['tabular-nums'] },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: spacing.md, paddingTop: spacing.lg },
  gallery: { width: 48, height: 48, borderRadius: 12, borderWidth: 2, borderColor: WHITE, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  shutterRing: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  shutter: { width: 64, height: 64, borderRadius: 32, backgroundColor: WHITE },
  shutterStop: { width: 30, height: 30, borderRadius: 8 },
  toggle: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.35)' },
  toggleActive: { backgroundColor: WHITE },
  toggleText: { fontFamily: fonts.bodyBold, fontSize: 13, color: WHITE },
  mode: { fontFamily: fonts.bodyBold, fontSize: 14, letterSpacing: 0.6, color: WHITE },
  modeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: WHITE },
  permission: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  permissionTitle: { fontFamily: fonts.display, fontSize: 24, color: WHITE },
  permissionBody: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.75)', textAlign: 'center', maxWidth: 300, marginBottom: spacing.sm },
  bottomPanel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md, paddingTop: spacing.xl * 2, gap: spacing.md },
  caption: { fontFamily: fonts.body, fontSize: 16, color: WHITE, maxHeight: 120, paddingVertical: spacing.sm },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: '#FCA5A5' },
  storyButton: { alignSelf: 'flex-start', paddingVertical: 8, paddingLeft: 8, paddingRight: 18, borderRadius: 999, backgroundColor: WHITE },
  storyButtonText: { fontFamily: fonts.bodyBold, fontSize: 15, color: '#08090B' },
  shareButton: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  shareText: { fontFamily: fonts.bodyBold, fontSize: 16, color: WHITE },
});
