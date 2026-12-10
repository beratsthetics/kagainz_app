// Düello davet linki (kagainz://duel/KOD): kimin çağırdığını gösterir, kabul edince 7 gün başlar.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Body, Button, EmptyState, Screen, SkeletonList } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { acceptDuel, duelInvite } from '@/lib/competition';
import { locale, tx } from '@/lib/i18n';
import { makeStyles } from '@/lib/theme';

type Invite = { username: string | null; avatar_url: string | null; open: boolean; mine: boolean };

export default function DuelInviteScreen() {
  const styles = useStyles();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [invite, setInvite] = useState<Invite | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!code) return;
    duelInvite(code).then((r) => {
      if (r.error) setError(r.error);
      setInvite(r.invite ?? null);
    });
  }, [code]);

  async function accept() {
    setBusy(true);
    const err = await acceptDuel(code!);
    setBusy(false);
    if (err) return setError(err);
    router.replace('/duel');
  }

  if (invite === undefined) return <Screen edges={[]}><SkeletonList count={2} /></Screen>;
  if (!invite) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} title="Düello bulunamadı" body={error ?? 'Link yanlış ya da silinmiş olabilir.'} />
        <Button title="Düellolarım" onPress={() => router.replace('/duel')} />
      </Screen>
    );
  }

  const name = invite.username ? `@${invite.username}` : tx('Bir üye');
  return (
    <Screen edges={[]}>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md }}>
        <Avatar name={invite.username} path={invite.avatar_url} size={72} />
        <Text style={styles.title}>{tx('{0} seni düelloya çağırıyor', [name]).toLocaleUpperCase(locale())}</Text>
        <Body muted style={{ textAlign: 'center' }}>7 gün boyunca en çok lig puanı alan kazanır. Antrenman, rekor, beslenme ve tartı puan getirir.</Body>
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      {invite.mine ? (
        <Body muted style={{ textAlign: 'center' }}>Bu senin davetin. Linki bir arkadaşına gönder.</Body>
      ) : invite.open ? (
        <Button title="Kabul et" arrow loading={busy} onPress={accept} />
      ) : (
        <Body muted style={{ textAlign: 'center' }}>Bu davet artık açık değil.</Body>
      )}
      <Button title="Düellolarım" variant="ghost" onPress={() => router.replace('/duel')} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.text, textAlign: 'center' },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger, textAlign: 'center' },
}));
