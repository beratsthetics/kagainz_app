// Sana gelen açık düello davetleri: kabul et ya da reddet. Düello ekranında ve bildirim kutusunda.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Button, Card, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { acceptDuel, declineDuel, type Duel } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { makeStyles } from '@/lib/theme';

export function DuelInvites({ duels }: { duels: Duel[] | null }) {
  const styles = useStyles();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const incoming = duels?.filter((d) => d.incoming) ?? [];

  async function answer(d: Duel, yes: boolean) {
    setBusy(`${d.id}-${yes}`);
    setError(null);
    const err = yes ? await acceptDuel(d.code) : await declineDuel(d.id);
    setBusy(null);
    if (err) return setError(err);
    if (yes) router.navigate('/duel');
  }

  if (!incoming.length && !error) return null;
  return (
    <View style={{ gap: spacing.xs }}>
      {incoming.map((d) => (
        <Card key={d.id} style={styles.card}>
          <Row gap={spacing.sm}>
            <Avatar name={d.them_username} path={d.them_avatar} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text raw numberOfLines={1} style={styles.name}>{d.them_username ? `@${d.them_username}` : tx('Üye')}</Text>
              <Text style={styles.sub}>Seni 7 günlük düelloya çağırıyor</Text>
            </View>
          </Row>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button title="Reddet" variant="outline" loading={busy === `${d.id}-false`} disabled={busy != null} onPress={() => answer(d, false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Kabul et" loading={busy === `${d.id}-true`} disabled={busy != null} onPress={() => answer(d, true)} />
            </View>
          </Row>
        </Card>
      ))}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { borderColor: colors.accent },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
}));
