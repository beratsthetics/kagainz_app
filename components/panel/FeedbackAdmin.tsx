// Panel > Geri bildirimler: üyelerin ve web önizlemesini deneyenlerin öneri, hata ve şikayetleri.
// Yeni gelenler üstte; okundu ya da çözüldü diye işaretlenir, gerekirse silinir. Sunucu: 0071.
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import {
  Body,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  Row,
  SkeletonList,
  Tag,
  type IconName,
} from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { kindLabel, type FeedbackKind, type FeedbackStatus } from '@/lib/feedback';
import { shortAgo } from '@/lib/friendship';
import { tx } from '@/lib/i18n';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { userError } from '@/lib/userError';

import { KpiStrip, SectionTitle, fmt } from './kit';

type Item = {
  id: number;
  user_id: string | null;
  kind: FeedbackKind;
  message: string;
  contact: string | null;
  screen: string | null;
  source: 'app' | 'web_onizleme';
  platform: string | null;
  app_version: string | null;
  status: FeedbackStatus;
  created_at: string;
  profiles: { username: string | null } | null;
};

type Filter = 'yeni' | 'hepsi' | FeedbackKind | 'cozuldu';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'yeni', label: 'Yeni' },
  { id: 'hepsi', label: 'Hepsi' },
  { id: 'oneri', label: 'Öneri' },
  { id: 'hata', label: 'Hata' },
  { id: 'sikayet', label: 'Şikayet' },
  { id: 'cozuldu', label: 'Çözüldü' },
];

const KIND_ICON: Record<FeedbackKind, IconName> = {
  oneri: { ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' },
  hata: { ios: 'ladybug.fill', android: 'bug_report', web: 'bug_report' },
  sikayet: { ios: 'exclamationmark.bubble.fill', android: 'feedback', web: 'feedback' },
};

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

// Tablo henüz kurulmadıysa (SQL 0071 çalıştırılmadı) anlaşılır bir not göster.
const missingTable = (msg: string) => /feedback|relation|does not exist|schema cache/i.test(msg);

export function FeedbackAdmin({ wide }: { wide: boolean }) {
  const colors = useColors();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [filter, setFilter] = useState<Filter>('yeni');

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return setItems([]);
    const { data, error: err } = await supabase
      .from('feedback')
      .select(
        'id, user_id, kind, message, contact, screen, source, platform, app_version, status, created_at, profiles(username)',
      )
      .order('created_at', { ascending: false })
      .limit(500);
    if (err && missingTable(err.message)) {
      setNotReady(true);
      return setItems([]);
    }
    setError(err ? userError(err.message) : null);
    setItems((data ?? []) as unknown as Item[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(item: Item, status: FeedbackStatus) {
    setItems((prev) => (prev ?? []).map((x) => (x.id === item.id ? { ...x, status } : x)));
    const { error: err } = await supabase.from('feedback').update({ status }).eq('id', item.id);
    if (err) {
      setError(userError(err.message));
      load();
    }
  }

  async function remove(item: Item) {
    setItems((prev) => (prev ?? []).filter((x) => x.id !== item.id));
    const { error: err } = await supabase.from('feedback').delete().eq('id', item.id);
    if (err) {
      setError(userError(err.message));
      load();
    }
  }

  const all = useMemo(() => items ?? [], [items]);
  const shown = useMemo(
    () =>
      all.filter((x) =>
        filter === 'hepsi'
          ? true
          : filter === 'yeni'
            ? x.status === 'yeni'
            : filter === 'cozuldu'
              ? x.status === 'cozuldu'
              : x.kind === filter && x.status !== 'cozuldu',
      ),
    [all, filter],
  );
  const count = (f: (x: Item) => boolean) => all.filter(f).length;
  const weekAgo = Date.now() - 7 * 86400000;

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle
        title="Geri bildirimler"
        sub="Kullanıcıların ne istediği, neyi düzeltmemizi istediği ve nelerden şikayetçi olduğu. Uygulamada Ayarlar > Geri bildirim gönder'den, web önizlemesinden hesapsız yazılır."
      />
      {notReady ? (
        <Card>
          <Row gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
            <Icon
              name={{ ios: 'wrench.and.screwdriver.fill', android: 'build', web: 'build' }}
              size={20}
              color={colors.textMuted}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>Kurulum bekliyor</Text>
              <Body muted style={{ fontSize: 13 }}>
                Geri bildirimlerin kaydedilmesi için Supabase'de SQL 0071'i (0071_feedback.sql) bir kez çalıştır. Sonra
                burada görünmeye başlar.
              </Body>
            </View>
          </Row>
        </Card>
      ) : (
        <>
          <KpiStrip
            wide={wide}
            items={[
              [tx('Yeni'), fmt(count((x) => x.status === 'yeni')), tx('okunmadı')],
              [tx('Son 7 gün'), fmt(count((x) => new Date(x.created_at).getTime() >= weekAgo)), tx('gelen')],
              [tx('Öneri'), fmt(count((x) => x.kind === 'oneri')), tx('toplam')],
              [tx('Hata'), fmt(count((x) => x.kind === 'hata')), tx('toplam')],
              [tx('Şikayet'), fmt(count((x) => x.kind === 'sikayet')), tx('toplam')],
              [tx('Çözüldü'), fmt(count((x) => x.status === 'cozuldu')), tx('toplam')],
            ]}
          />
          <Row gap={spacing.xs} style={{ flexWrap: 'wrap' }}>
            {FILTERS.map((f) => (
              <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
            ))}
          </Row>
        </>
      )}
      {error && <ErrorState body={error} onRetry={load} />}
      {items == null ? (
        <SkeletonList count={3} />
      ) : notReady ? null : shown.length === 0 ? (
        <EmptyState
          icon={{ ios: 'tray.fill', android: 'inbox', web: 'inbox' }}
          title={filter === 'yeni' ? 'Yeni geri bildirim yok' : 'Burada bir şey yok'}
          body="Kullanıcılar yazdıkça burada görünür."
        />
      ) : (
        <View
          style={{
            flexDirection: wide ? 'row' : 'column',
            flexWrap: 'wrap',
            gap: spacing.md,
            justifyContent: 'space-between',
          }}>
          {shown.map((it) => (
            <View key={it.id} style={{ width: wide ? '48.5%' : '100%' }}>
              <FeedbackCard item={it} onStatus={setStatus} onRemove={remove} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function FeedbackCard({
  item,
  onStatus,
  onRemove,
}: {
  item: Item;
  onStatus: (i: Item, s: FeedbackStatus) => void;
  onRemove: (i: Item) => void;
}) {
  const colors = useColors();
  const [confirm, setConfirm] = useState(false);
  const tone = item.kind === 'hata' ? colors.danger : item.kind === 'sikayet' ? colors.protein : colors.accentBright;
  const who = item.profiles?.username;
  const meta = [
    item.source === 'web_onizleme' ? tx('Web önizlemesi') : (PLATFORM[item.platform ?? ''] ?? item.platform),
    item.app_version ? `v${item.app_version}` : null,
    shortAgo(item.created_at),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card style={{ gap: spacing.sm, opacity: item.status === 'cozuldu' ? 0.7 : 1 }}>
      <Row gap={spacing.sm} style={{ alignItems: 'center' }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceHigh,
          }}>
          <Icon name={KIND_ICON[item.kind]} size={17} color={tone} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{kindLabel(item.kind)}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{meta}</Text>
        </View>
        {item.status === 'yeni' ? (
          <Tag color={colors.primaryText} bg={colors.accent}>
            Yeni
          </Tag>
        ) : item.status === 'cozuldu' ? (
          <Tag color={colors.text} bg={colors.surfaceAlt}>
            Çözüldü
          </Tag>
        ) : null}
      </Row>

      <Body raw style={{ fontSize: 15, lineHeight: 22 }}>
        {item.message}
      </Body>

      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {!!item.screen && (
          <Tag color={colors.text} bg={colors.surfaceAlt}>
            {item.screen}
          </Tag>
        )}
        {who ? (
          <Tag color={colors.text} bg={colors.surfaceAlt}>
            <Text
              raw
              style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.text }}
              onPress={() => router.push({ pathname: '/u/[username]', params: { username: who } })}>
              @{who}
            </Text>
          </Tag>
        ) : (
          <Tag color={colors.textMuted} bg={colors.surfaceAlt}>
            Hesapsız
          </Tag>
        )}
        {!!item.contact && (
          <Tag color={colors.text} bg={colors.surfaceAlt}>
            {item.contact}
          </Tag>
        )}
      </Row>

      <Row gap={spacing.sm}>
        {item.status !== 'cozuldu' ? (
          <>
            {item.status === 'yeni' && (
              <View style={{ flex: 1 }}>
                <Button title="Okundu" variant="outline" onPress={() => onStatus(item, 'okundu')} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Button title="Çözüldü" onPress={() => onStatus(item, 'cozuldu')} />
            </View>
          </>
        ) : (
          <View style={{ flex: 1 }}>
            <Button title="Tekrar aç" variant="outline" onPress={() => onStatus(item, 'okundu')} />
          </View>
        )}
        <View style={{ flex: confirm ? 1 : undefined }}>
          <Button
            title={confirm ? 'Evet, sil' : 'Sil'}
            variant="ghost"
            onPress={() => (confirm ? onRemove(item) : setConfirm(true))}
          />
        </View>
      </Row>
    </Card>
  );
}
