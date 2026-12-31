// Panel > Şikayetler: şikayet edilen, şikayetle gizlenen ve fotoğraf taramasında emin olunamayan gönderiler.
// Kararı yönetim verir: Kaldır (gönderi ve dosyası silinir) ya da Yayında tut (gizliyse geri açılır). Sunucu: 0070.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, Card, EmptyState, ErrorState, Icon, Row, SkeletonList, Tag } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { shortAgo } from '@/lib/friendship';
import { tx } from '@/lib/i18n';
import { useSignedUrl } from '@/lib/media';
import { REPORT_REASONS } from '@/lib/moderation';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { userError } from '@/lib/userError';

import { SectionTitle } from './kit';

type Item = {
  id: number;
  user_id: string;
  username: string;
  kind: 'post' | 'story';
  media_path: string;
  media_type: 'image' | 'video';
  caption: string | null;
  created_at: string;
  hidden: boolean;
  scan: string | null;
  reports: number;
  reasons: string[];
};

const reasonLabel = (key: string) => REPORT_REASONS.find(([k]) => k === key)?.[1] ?? key;

export function ModerationAdmin({ wide }: { wide: boolean }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return setItems([]);
    const { data, error: err } = await supabase.rpc('moderation_queue');
    setError(err ? userError(err.message) : null);
    setItems(((data ?? []) as Item[]).map((r) => ({ ...r, reports: Number(r.reports) })));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function decide(item: Item, action: 'remove' | 'keep') {
    const { error: err } = await supabase.rpc('moderate_post', { p_id: item.id, p_action: action });
    if (err) return setError(userError(err.message));
    if (action === 'remove') await supabase.storage.from('social').remove([item.media_path]);
    setItems((prev) => (prev ?? []).filter((x) => x.id !== item.id));
  }

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle title="Şikayetler" sub="Şikayet edilen ve kontrol bekleyen gönderiler. 3 şikayet alan gönderi siz bakana kadar gizli kalır." />
      {error && <ErrorState body={error} onRetry={load} />}
      {items == null ? (
        <SkeletonList count={3} />
      ) : items.length === 0 ? (
        <EmptyState icon={{ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' }} title="Bekleyen şikayet yok" body="Şikayet edilen ya da kontrol bekleyen gönderi olunca burada görünür." />
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: spacing.md }}>
          {items.map((it) => (
            <View key={it.id} style={{ width: wide ? 360 : '100%' }}>
              <ModerationCard item={it} onDecide={decide} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function ModerationCard({ item, onDecide }: { item: Item; onDecide: (i: Item, a: 'remove' | 'keep') => Promise<void> }) {
  const colors = useColors();
  const url = useSignedUrl('social', item.media_type === 'image' ? item.media_path : null);
  const [busy, setBusy] = useState<'remove' | 'keep' | null>(null);
  const status = item.scan === 'review' ? 'Tarama emin olamadı' : item.hidden ? 'Gizlendi' : 'Yayında';
  const run = async (a: 'remove' | 'keep') => {
    setBusy(a);
    await onDecide(item, a);
    setBusy(null);
  };
  return (
    <Card>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <View style={{ width: 88, height: 110, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' }}>
          {item.media_type === 'image' ? (
            url && <Image source={{ uri: url }} style={{ width: 88, height: 110 }} contentFit="cover" />
          ) : (
            <Icon name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }} size={22} color={colors.textMuted} />
          )}
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }} onPress={() => router.push({ pathname: '/u/[username]', params: { username: item.username } })}>
            @{item.username}
          </Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
            {tx(item.kind === 'story' ? 'Hikaye' : item.media_type === 'video' ? 'Video' : 'Fotoğraf')} · {shortAgo(item.created_at)}
          </Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Tag color={item.hidden ? colors.danger : colors.text} bg={item.hidden ? colors.dangerSoft : colors.surfaceAlt}>
              {status}
            </Tag>
            {item.reports > 0 && (
              <Tag color={colors.text} bg={colors.surfaceAlt}>
                {tx('{0} şikayet', [item.reports])}
              </Tag>
            )}
          </Row>
          {item.reasons.length > 0 && (
            <Body muted style={{ fontSize: 13 }}>
              {item.reasons.map((r) => tx(reasonLabel(r))).join(', ')}
            </Body>
          )}
          {!!item.caption && (
            <Body raw numberOfLines={3} style={{ fontSize: 13 }}>
              {item.caption}
            </Body>
          )}
        </View>
      </Row>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title="Kaldır" variant="outline" loading={busy === 'remove'} disabled={!!busy} onPress={() => run('remove')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title={item.hidden ? 'Geri aç' : 'Yayında tut'} loading={busy === 'keep'} disabled={!!busy} onPress={() => run('keep')} />
        </View>
      </Row>
    </Card>
  );
}
