// Profili düzenle: fotoğraf ve kullanıcı adı. Fotoğraf seçilince hemen yüklenir, ad "Kaydet" ile değişir.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AvatarRing } from '@/components/BadgeMedal';
import { Text } from '@/components/T';
import { Avatar, Body, Button, Input, Label, PressScale, Row, Sheet } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { shownXp } from '@/lib/levels';
import { pickImage, removeAvatar, uploadAvatar } from '@/lib/media';
import { makeStyles, useColors } from '@/lib/theme';
import { cleanUsername, USERNAME_RULES, validUsername } from '@/lib/username';

export function EditProfile({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Profili düzenle">
      {visible && <EditBody onClose={onClose} />}
    </Sheet>
  );
}

function EditBody({ onClose }: { onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { session, profile, tier, refreshProfile, setUsername } = useAuth();
  const [name, setName] = useState(profile?.username ?? '');
  const [busy, setBusy] = useState<'photo' | 'name' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const userId = session?.user.id;
  const changed = name !== (profile?.username ?? '');
  const broken = name.length > 0 ? USERNAME_RULES.find((r) => !r.test(name)) : undefined;

  async function photo(run: () => Promise<string | null>) {
    setBusy('photo');
    setError(null);
    const err = await run();
    if (!err) await refreshProfile();
    setBusy(null);
    setError(err);
  }

  async function choose() {
    if (!userId || busy) return;
    const asset = await pickImage(false, true);
    if (!asset?.base64) return;
    await photo(() => uploadAvatar(userId, asset.base64!, asset.mimeType, profile?.avatar_url));
  }

  async function save() {
    if (!changed || !validUsername(name) || busy) return;
    setBusy('name');
    const err = await setUsername(name);
    setBusy(null);
    if (err) return setError(err);
    onClose();
  }

  return (
    <View style={{ gap: spacing.md }}>
      <Row gap={spacing.md}>
        <AvatarRing tier={tier} xp={shownXp(profile?.xp, profile?.role)} size={84}>
          <Avatar name={profile?.username} path={profile?.avatar_url} size={84} />
        </AvatarRing>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Button title={profile?.avatar_url ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'} variant="outline" loading={busy === 'photo'} onPress={choose} />
          {profile?.avatar_url && busy !== 'photo' && (
            <PressScale onPress={() => userId && photo(() => removeAvatar(userId, profile.avatar_url))} style={styles.link}>
              <Text style={styles.remove}>Fotoğrafı kaldır</Text>
            </PressScale>
          )}
        </View>
      </Row>

      <View style={{ gap: spacing.sm }}>
        <Label>Kullanıcı adı</Label>
        <Input
          value={name}
          onChangeText={(t) => {
            setName(cleanUsername(t));
            setError(null);
          }}
          placeholder="mert.lifts"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
          returnKeyType="done"
          onSubmitEditing={save}
          prefix="@"
        />
        <Body muted style={[{ fontSize: 13 }, (error || broken) && { color: colors.danger }]}>
          {error ?? broken?.text ?? 'Davet kodun da bu adla aynıdır, değiştirirsen o da değişir.'}
        </Body>
      </View>

      <Button title="Kaydet" loading={busy === 'name'} disabled={!changed || !validUsername(name)} onPress={save} />
      {profile?.username && (
        <PressScale
          onPress={() => {
            onClose();
            router.push({ pathname: '/u/[username]', params: { username: profile.username! } });
          }}
          style={[styles.link, { alignSelf: 'center' }]}>
          <Text style={styles.linkText}>Başkaları profilini nasıl görüyor?</Text>
        </PressScale>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  link: { minHeight: 44, justifyContent: 'center' },
  remove: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  linkText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentBright },
}));
