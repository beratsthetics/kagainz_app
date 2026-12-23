// Bildirim kutusu: düello daveti, lig ve sezon sonucu, koç yorumu, yanıt ve tebrikler tek listede.
import { useFocusEffect, router, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { DuelInvites } from '@/components/DuelInvites';
import { Text } from '@/components/T';
import { Card, EmptyState, ErrorState, Icon, PressScale, Row, Screen, SkeletonList, type IconName } from '@/components/ui';
import { fonts, readable, spacing } from '@/constants/theme';
import { previewTime } from '@/lib/channels';
import { useDuels } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { markInboxRead, refreshInbox, useInbox } from '@/lib/inbox';
import { inboxKind, withoutOpenInvites, type InboxItem, type InboxKind } from '@/lib/inboxView';
import { legacyRoute } from '@/lib/routes';
import { supabase } from '@/lib/supabase';
import { makeStyles, useColors } from '@/lib/theme';

const LOOK: Record<InboxKind, { icon: IconName; tint: string }> = {
  duel: { icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' }, tint: '#60A5FA' },
  league: { icon: { ios: 'trophy.fill', android: 'trophy', web: 'trophy' }, tint: '#5CC8F2' },
  season: { icon: { ios: 'medal.fill', android: 'workspace_premium', web: 'workspace_premium' }, tint: '#FBBF24' },
  coach: { icon: { ios: 'person.fill.checkmark', android: 'how_to_reg', web: 'how_to_reg' }, tint: '#4ADE80' },
  chat: { icon: { ios: 'bubble.left.fill', android: 'chat', web: 'chat' }, tint: '#22D3EE' },
  social: { icon: { ios: 'person.2.fill', android: 'group', web: 'group' }, tint: '#FB923C' },
  news: { icon: { ios: 'megaphone.fill', android: 'campaign', web: 'campaign' }, tint: '#FBBF24' },
};

export default function InboxScreen() {
  const { items, error } = useInbox();
  const { duels } = useDuels();
  // Kutu açıldığında yeni olanlar, okundu işaretlenince de bu ziyarette vurgulu kalır.
  const [fresh, setFresh] = useState<Set<number>>(new Set());

  useFocusEffect(
    useCallback(() => {
      refreshInbox();
      return () => setFresh(new Set());
    }, []),
  );
  useEffect(() => {
    const unread = items?.filter((i) => !i.read_at).map((i) => i.id) ?? [];
    if (!unread.length) return;
    setFresh((prev) => new Set([...prev, ...unread]));
    markInboxRead();
  }, [items]);

  const incoming = duels?.filter((d) => d.incoming) ?? [];
  const list = items && withoutOpenInvites(items, incoming.map((d) => d.code));

  function open(n: InboxItem) {
    if (n.data?.kind === 'broadcast' && typeof n.data.b === 'number') {
      supabase.rpc('open_broadcast', { p_b: n.data.b }).then(() => undefined, () => undefined);
    }
    const route = n.data?.route;
    if (typeof route === 'string' && route.startsWith('/')) router.push(legacyRoute(route) as Href);
  }

  return (
    <Screen edges={[]}>
      <DuelInvites duels={duels} />
      {list == null ? (
        error ? (
          <ErrorState title="Bildirimler yüklenemedi" body="Bağlantını kontrol edip tekrar dene." onRetry={refreshInbox} />
        ) : (
          <SkeletonList count={6} />
        )
      ) : list.length === 0 ? (
        incoming.length === 0 && (
          <EmptyState
            icon={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
            title="Henüz bildirimin yok"
            body="Düello davetleri, lig sonuçların ve koç yorumları burada görünür."
          />
        )
      ) : (
        <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
          {list.map((n, i) => (
            <InboxRow key={n.id} n={n} fresh={fresh.has(n.id)} first={i === 0} onPress={() => open(n)} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function InboxRow({ n, fresh, first, onPress }: { n: InboxItem; fresh: boolean; first: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const look = LOOK[inboxKind(n)];
  return (
    <PressScale onPress={onPress} accessibilityRole="button">
      <Row gap={spacing.md} style={[styles.row, !first && styles.divider]}>
        <View style={[styles.icon, { backgroundColor: `${look.tint}24` }]}>
          <Icon name={look.icon} size={18} color={readable(look.tint, colors)} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Row gap={spacing.sm}>
            <Text numberOfLines={1} style={styles.title}>{n.title}</Text>
            <Text style={styles.time}>{previewTime(n.created_at)}</Text>
            {fresh && <View style={[styles.dot, { backgroundColor: colors.accent }]} accessibilityLabel={tx('Yeni')} />}
          </Row>
          <Text raw numberOfLines={3} style={[styles.body, fresh && { color: colors.text }]}>{n.body}</Text>
        </View>
      </Row>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { alignItems: 'flex-start', paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  body: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  dot: { width: 8, height: 8, borderRadius: 4 },
}));
