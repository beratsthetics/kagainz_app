// Panel "Üyeler": kullanıcı adıyla arama ve seçilen üyenin özeti (son 5 hafta aktiflik, kullanım,
// puan, kupa, ödemeler). Paket, program ve makro hedefi için koç üye sayfasına geçilir.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { fmt, SectionTitle } from '@/components/panel/kit';
import { Text } from '@/components/T';
import { Avatar, Body, Button, Card, Input, Label, PressScale, Row, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import type { Tier } from '@/lib/tiers';

import { FEATURE_LABELS } from './AnalyticsAdmin';
import { PRODUCT_LABELS } from './RevenueAdmin';

type Row_ = { id: string; username: string | null; avatar_url: string | null; tier: Tier; role: string; created_at: string; last_day: string | null; days_30: number };
type Detail = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  tier: Tier;
  stored_tier: Tier;
  role: string;
  created_at: string;
  xp: number;
  bonus_until: string | null;
  days: string[];
  features: { feature: string; total: number }[];
  points_week: number;
  points_month: number;
  trophies: number;
  payments: { type: string; product: string | null; price: number | null; currency: string | null; at: string }[];
};

const PAY_LABELS: Record<string, string> = {
  INITIAL_PURCHASE: 'Satın alma',
  RENEWAL: 'Yenileme',
  CANCELLATION: 'İptal',
  EXPIRATION: 'Bitti',
  PRODUCT_CHANGE: 'Paket değişimi',
  BILLING_ISSUE: 'Ödeme sorunu',
  UNCANCELLATION: 'İptalden vazgeçti',
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

function lastSeen(day: string | null) {
  if (!day) return 'Hiç açmadı';
  const diff = Math.round((Date.parse(new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)) - Date.parse(day)) / 86400000);
  return diff <= 0 ? 'Bugün' : diff === 1 ? 'Dün' : `${diff} gün önce`;
}

export function MembersAdmin({ wide }: { wide: boolean }) {
  const colors = useColors();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row_[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);

  // Yazmayı bitirince ara (her harfte istek atma).
  useEffect(() => {
    const t = setTimeout(() => {
      // Hata olursa (ör. SQL kurulmamış) liste sonsuza kadar dönmesin: boş sonuç gösterilir.
      supabase.rpc('admin_members', { p_q: q, p_limit: 50 }).then(({ data }) => setRows((data ?? []) as Row_[]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const [detailError, setDetailError] = useState<string | null>(null);
  useEffect(() => {
    setDetail(null);
    setDetailError(null);
    if (!sel) return;
    let live = true;
    supabase.rpc('admin_member', { p_user: sel }).then(({ data, error }) => {
      if (!live) return;
      if (data) setDetail(data as Detail);
      else setDetailError(error?.message ?? 'Üye bulunamadı');
    });
    return () => {
      live = false;
    };
  }, [sel]);

  const list = (
    <Card style={{ flex: wide ? 1 : undefined, gap: 0 }}>
      <Input value={q} onChangeText={setQ} placeholder="Kullanıcı adı ara" autoCapitalize="none" autoCorrect={false} />
      <Body muted style={{ fontSize: 12, marginVertical: spacing.sm }}>Son açanlar üstte. En fazla 50 sonuç.</Body>
      {!rows ? (
        <ActivityIndicator color={colors.accent} />
      ) : !rows.length ? (
        <Body muted>Sonuç yok.</Body>
      ) : (
        rows.map((r) => (
          <PressScale key={r.id} onPress={() => setSel(r.id)} accessibilityLabel={r.username ?? 'Üye'}>
            <Row
              style={{
                gap: spacing.sm,
                alignItems: 'center',
                paddingVertical: 8,
                paddingHorizontal: 8,
                borderRadius: radius.md,
                backgroundColor: sel === r.id ? colors.accentSoft : 'transparent',
              }}>
              <Avatar name={r.username} path={r.avatar_url} size={32} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }} numberOfLines={1}>
                  {r.username ? `@${r.username}` : 'İsimsiz'}
                  {r.role === 'coach' ? '  (koç)' : ''}
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
                  {lastSeen(r.last_day)}, son 30 günde {r.days_30} gün
                </Text>
              </View>
              <TierBadge tier={r.tier} />
            </Row>
          </PressScale>
        ))
      )}
    </Card>
  );

  const info = !sel ? (
    <Card style={{ flex: wide ? 1.4 : undefined }}>
      <Body muted>Ayrıntılarını görmek için listeden bir üye seç.</Body>
    </Card>
  ) : !detail ? (
    <Card style={{ flex: wide ? 1.4 : undefined }}>
      {detailError ? <Body muted>{detailError}</Body> : <ActivityIndicator color={colors.accent} />}
    </Card>
  ) : (
    <Card style={{ flex: wide ? 1.4 : undefined }}>
      <Row style={{ gap: spacing.md, alignItems: 'center' }}>
        <Avatar name={detail.username} path={detail.avatar_url} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.text }}>{detail.username ? `@${detail.username}` : 'İsimsiz'}</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
            Katıldı: {shortDate(detail.created_at)}
            {detail.bonus_until && Date.parse(detail.bonus_until) > Date.now() ? `, hediye Pro ${shortDate(detail.bonus_until)} tarihine kadar` : ''}
          </Text>
        </View>
        <TierBadge tier={detail.tier} />
      </Row>

      <Row style={{ gap: spacing.lg, flexWrap: 'wrap' }}>
        {(
          [
            ['Bu hafta puan', fmt(detail.points_week)],
            ['Bu ay puan', fmt(detail.points_month)],
            ['Sezon kupası', fmt(detail.trophies)],
            ['Seviye puanı', fmt(detail.xp)],
          ] as const
        ).map(([l, v]) => (
          <View key={l}>
            <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.text }}>{v}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{l}</Text>
          </View>
        ))}
      </Row>

      <Label>Son 5 hafta</Label>
      <ActivityGrid days={detail.days} />

      <Label>Son 30 günde ne kullandı</Label>
      {detail.features.length ? (
        <Row style={{ flexWrap: 'wrap', gap: spacing.xs }}>
          {detail.features.map((f) => (
            <View key={f.feature} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: colors.surfaceHigh }}>
              <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.text }}>
                {FEATURE_LABELS[f.feature] ?? f.feature}: {fmt(f.total)}
              </Text>
            </View>
          ))}
        </Row>
      ) : (
        <Body muted style={{ fontSize: 13 }}>Kayıt yok.</Body>
      )}

      <Label>Ödemeler</Label>
      {detail.payments.length ? (
        detail.payments.map((p, i) => (
          <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.text }}>
              {PAY_LABELS[p.type] ?? p.type}
              {p.product ? `, ${PRODUCT_LABELS[p.product] ?? p.product}` : ''}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
              {p.price != null && p.currency ? `${p.price.toLocaleString('tr-TR')} ${p.currency}, ` : ''}
              {shortDate(p.at)}
            </Text>
          </Row>
        ))
      ) : (
        <Body muted style={{ fontSize: 13 }}>Mağaza ödemesi yok.</Body>
      )}

      <Button title="Üye sayfası: paket, program, makro" variant="outline" onPress={() => router.push(`/coach/member/${detail.id}`)} />
    </Card>
  );

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle title="Üyeler" sub="Bir üyeyi bul; ne kadar düzenli, neyi kullanıyor, ne ödedi." />
      {/* Telefonda (sütun) kartlar tam genişlikte dursun; 'flex-start' onları içerik kadar daraltıyordu. */}
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, alignItems: wide ? 'flex-start' : 'stretch' }}>
        {list}
        {info}
      </View>
    </View>
  );
}

// Son 35 gün, haftalara bölünmüş kareler (eski solda). Açılan gün dolu.
function ActivityGrid({ days }: { days: string[] }) {
  const colors = useColors();
  const set = new Set(days);
  const cells = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(Date.now() + 3 * 3600_000 - (34 - i) * 86400000).toISOString().slice(0, 10);
    return { d, on: set.has(d) };
  });
  return (
    <View style={{ gap: 4 }}>
      {[0, 1, 2, 3, 4].map((w) => (
        <Row key={w} style={{ gap: 4 }}>
          {cells.slice(w * 7, w * 7 + 7).map((c) => (
            <View key={c.d} accessibilityLabel={`${c.d}${c.on ? ' açtı' : ''}`} style={{ width: 18, height: 18, borderRadius: 4, backgroundColor: c.on ? colors.success : colors.surfaceHigh }} />
          ))}
        </Row>
      ))}
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
        {set.size} gün açtı (son 35 günde)
      </Text>
    </View>
  );
}
