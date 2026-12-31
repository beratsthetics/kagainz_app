import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, Card, Chip, EmptyState, Icon, Input, Label, PressScale, Reveal, Row, Screen, Segmented } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useExercises } from '@/lib/exerciseCatalog';
import { searchExercises } from '@/lib/exerciseSearch';
import { exerciseById } from '@/lib/exercises';
import { CAPTION_MAX, checkMedia, MAX_VIDEO_SECONDS } from '@/lib/friendship';
import { pickMedia, sharePost, type ComposeKind, type Draft } from '@/lib/posts';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

type Asset = Draft['asset'];

const KINDS: { value: ComposeKind; label: string }[] = [
  { value: 'post', label: 'Gönderi' },
  { value: 'move', label: 'Hareket' },
  { value: 'story', label: 'Hikaye' },
];

const HINT: Record<ComposeKind, string> = {
  post: 'Fotoğraf ya da en fazla 60 saniyelik video. Profilindeki ızgarada görünür.',
  move: 'Bir hareketi nasıl yaptığını çek. Video profilinde Hareketler bölümünde, hareketin adıyla görünür.',
  story: '24 saat görünür. Seni ekleyen arkadaşların hikaye şeridinde görür.',
};

export default function NewPost() {
  const colors = useColors();
  const params = useLocalSearchParams<{ kind?: string }>();
  const { session, profile } = useAuth();
  const [kind, setKind] = useState<ComposeKind>(params.kind === 'move' || params.kind === 'story' ? params.kind : 'post');
  const [asset, setAsset] = useState<Asset | null>(null);
  const [caption, setCaption] = useState('');
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exercises = useExercises();
  const found = useMemo(() => (q.trim().length < 2 ? [] : searchExercises(exercises, { q }).slice(0, 6)), [exercises, q]);

  if (!session || !profile?.username) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} title="Paylaşmak için kullanıcı adı seç" body="Gönderilerin profilinde kullanıcı adınla görünür." />
        <Button title={session ? 'Kullanıcı adı seç' : 'Giriş yap'} arrow onPress={() => router.push(session ? '/auth/username' : '/auth')} />
      </Screen>
    );
  }

  async function choose(camera: boolean) {
    setError(null);
    const a = await pickMedia(kind, camera);
    if (!a) return;
    const checked = checkMedia(a);
    if ('error' in checked) return setError(checked.error);
    if (kind === 'move' && checked.kind !== 'video') return setError('Hareket için video seç.');
    setAsset(a);
  }

  function switchKind(k: ComposeKind) {
    setKind(k);
    setError(null);
    // Hareket bölümü yalnız video alır; seçili fotoğraf varsa bırakılır.
    if (k === 'move' && asset) {
      const c = checkMedia(asset);
      if (!('kind' in c) || c.kind !== 'video') setAsset(null);
    }
  }

  async function share() {
    if (!asset || !session) return;
    setBusy(true);
    setError(null);
    const r = await sharePost(session.user.id, { kind, asset, caption, exerciseId });
    setBusy(false);
    if (r.error) return setError(r.error);
    if (kind === 'story') return router.replace({ pathname: '/story/[user]', params: { user: session.user.id } });
    if (r.id) router.replace({ pathname: '/post/[id]', params: { id: String(r.id), held: r.held ? '1' : undefined } });
  }

  const picked = asset ? checkMedia(asset) : null;
  const isVideo = !!picked && 'kind' in picked && picked.kind === 'video';
  const exercise = exerciseId ? exerciseById(exerciseId) : null;
  const ready = !!asset && (kind !== 'move' || !!exerciseId) && caption.length <= CAPTION_MAX;

  return (
    <Screen
      edges={[]}
      footer={<Button title={kind === 'story' ? 'Hikayene ekle' : 'Paylaş'} loading={busy} disabled={!ready} onPress={share} />}>
      <Stack.Screen options={{ title: tx(kind === 'story' ? 'HİKAYE' : kind === 'move' ? 'HAREKET VİDEOSU' : 'YENİ GÖNDERİ') }} />
      <Reveal index={0} style={{ gap: spacing.sm }}>
        <Segmented options={KINDS} value={kind} onChange={switchKind} />
        <Body muted style={{ fontSize: 13 }}>
          {HINT[kind]}
        </Body>
      </Reveal>

      <Reveal index={1}>
        {asset ? (
          <View style={{ gap: spacing.sm }}>
            <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceHigh, aspectRatio: kind === 'story' ? 9 / 16 : 4 / 5, maxHeight: 520, alignSelf: 'center', width: '100%' }}>
              {isVideo ? <PreviewVideo uri={asset.uri} /> : <Image source={{ uri: asset.uri }} style={{ flex: 1 }} contentFit="cover" />}
            </View>
            <Row gap={spacing.sm}>
              <View style={{ flex: 1 }}>
                <Button title="Değiştir" variant="outline" onPress={() => choose(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Kaldır" variant="ghost" onPress={() => setAsset(null)} />
              </View>
            </Row>
          </View>
        ) : (
          <Row gap={spacing.sm}>
            <PickTile flex icon={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} title="Galeriden seç" body={kind === 'move' ? tx('Video, en fazla {0} sn', [MAX_VIDEO_SECONDS]) : 'Fotoğraf ya da video'} onPress={() => choose(false)} />
            <PickTile flex icon={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} title="Kamerayla çek" body={kind === 'move' ? 'Telefonu sabitle, tüm vücut görünsün' : 'Şimdi çek'} onPress={() => choose(true)} />
          </Row>
        )}
      </Reveal>

      {kind === 'move' && (
        <Reveal index={2}>
          <Card>
            <Label>Hangi hareket?</Label>
            {exercise ? (
              <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
                <Chip label={exercise.trName} active icon={{ ios: 'checkmark', android: 'check', web: 'check' }} onPress={() => setExerciseId(null)} />
                <Body muted style={{ fontSize: 12 }}>
                  Değiştirmek için dokun
                </Body>
              </Row>
            ) : (
              <>
                <Input value={q} onChangeText={setQ} placeholder="Hareket ara: squat, bench, row" autoCorrect={false} />
                <View style={{ gap: spacing.xs }}>
                  {found.map((e) => (
                    <PressScale key={e.id} onPress={() => (setExerciseId(e.id), setQ(''))}>
                      <View style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}>
                        <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
                          {e.trName}
                        </Text>
                        <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
                          {e.name}
                        </Text>
                      </View>
                    </PressScale>
                  ))}
                </View>
              </>
            )}
          </Card>
        </Reveal>
      )}

      <Reveal index={3}>
        <Card>
          <Label>{kind === 'story' ? 'Kısa not' : 'Açıklama'}</Label>
          <Input
            value={caption}
            onChangeText={setCaption}
            placeholder={kind === 'move' ? 'Ör. 100 kg, 3x5. Dizlerime dikkat ediyorum.' : 'Bugünkü antrenman nasıldı?'}
            multiline
            maxLength={CAPTION_MAX}
          />
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, textAlign: 'right' }}>{`${caption.length}/${CAPTION_MAX}`}</Text>
        </Card>
      </Reveal>

      {error && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger, textAlign: 'center' }}>{error}</Text>}
      <Body muted style={{ fontSize: 12, textAlign: 'center' }}>
        Paylaştığın her şey topluluk kurallarına uymalı. Uygunsuz içerik kaldırılır, hesap kapatılabilir.
      </Body>
    </Screen>
  );
}

function PickTile({ icon, title, body, onPress, flex }: { icon: Parameters<typeof Icon>[0]['name']; title: string; body: string; onPress: () => void; flex?: boolean }) {
  const colors = useColors();
  return (
    <PressScale flex={flex} onPress={onPress} accessibilityLabel={title}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surface }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={colors.accentBright} />
        </View>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, textAlign: 'center' }}>{title}</Text>
        <Text numberOfLines={2} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16, minHeight: 32, color: colors.textMuted, textAlign: 'center' }}>
          {body}
        </Text>
      </View>
    </PressScale>
  );
}

function PreviewVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} surfaceType="textureView" />;
}
