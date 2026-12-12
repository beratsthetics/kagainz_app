// Panel "Gelir ve dönüşüm": RevenueCat olaylarından gelir/abonelik sayıları ve kayıttan satın almaya huni.
// Veri admin_revenue ve admin_funnel RPC'lerinden (sadece koç). Mağaza test (sandbox) satışları sayılmaz.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { Bar, fmt, KpiStrip, money, pct, RangeChips, SectionTitle } from '@/components/panel/kit';
import { Text } from '@/components/T';
import { Body, Card, Label, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

type Revenue = {
  by_currency: Record<string, number>;
  usd: number;
  new_subs: number;
  trials: number;
  trial_conversions: number;
  renewals: number;
  cancellations: number;
  refunds: number;
  expirations: number;
  daily: { day: string; usd: number; try: number }[];
  products: { product: string; count: number; usd: number }[];
};
type Step = { step: string; n: number };

const STEP_LABELS: Record<string, [string, string]> = {
  signup: ['Kayıt oldu', 'Hesap açtı'],
  onboarding: ['Başlangıcı bitirdi', 'Boy, kilo, hedef girdi'],
  first_log: ['İlk kaydı yaptı', 'Antrenman ya da öğün girdi'],
  returned: ['Ertesi gün(ler) geri geldi', 'Kayıt gününden sonra tekrar açtı'],
  plans: ['Paketleri gördü', 'Paket ekranını açtı'],
  purchase: ['Satın almaya bastı', 'Bir pakete dokundu'],
  paid: ['Ücretli üye oldu', 'Şu an ücretli ya da satın aldı'],
};
export const PRODUCT_LABELS: Record<string, string> = {
  pro_month: 'Pro aylık',
  pro_year: 'Pro yıllık',
  max_month: 'Max aylık',
  max_year: 'Max yıllık',
  plus_month: 'Plus aylık',
  plus_year: 'Plus yıllık',
};
const RANGES = [7, 30, 90, 365] as const;

export function RevenueAdmin({ wide }: { wide: boolean }) {
  const colors = useColors();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [rev, setRev] = useState<Revenue | null>(null);
  const [funnel, setFunnel] = useState<Step[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [r, f] = await Promise.all([supabase.rpc('admin_revenue', { p_days: days }), supabase.rpc('admin_funnel', { p_days: days })]);
    setError(!!(r.error || f.error));
    if (r.data) setRev(r.data as Revenue);
    if (f.data) setFunnel(f.data as Step[]);
    setLoading(false);
  }, [days]);
  useEffect(() => {
    load();
  }, [load]);

  const tl = rev?.by_currency.TRY ?? 0;
  const others = Object.entries(rev?.by_currency ?? {}).filter(([c]) => c !== 'TRY' && c !== '?');
  const kpis: [string, string, string][] = rev
    ? [
        ['Gelir', money(tl), others.length ? others.map(([c, v]) => money(v, c)).join(', ') : `≈ ${money(rev.usd, 'USD')} (mağaza payı öncesi)`],
        ['Yeni abonelik', fmt(rev.new_subs), 'Ücretli ilk satın alma'],
        ['Deneme başlatan', fmt(rev.trials), `${fmt(rev.trial_conversions)} tanesi ücretliye geçti`],
        ['Yenileme', fmt(rev.renewals), 'Aboneliğini sürdüren'],
        ['İptal', fmt(rev.cancellations), `${fmt(rev.expirations)} abonelik bitti`],
        ['İade', fmt(rev.refunds), 'Mağazadan geri ödeme'],
      ]
    : [];

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle
        title="Gelir ve dönüşüm"
        sub="Mağaza satışları RevenueCat'ten gelir. Test satışları sayılmaz. Tutarlar Apple/Google payı düşülmeden."
        right={<RangeChips ranges={RANGES} value={days} onChange={setDays} loading={loading} />}
      />
      {error && <Body style={{ color: colors.danger }}>Veriler alınamadı. Sayfayı yenile.</Body>}
      {rev && <KpiStrip items={kpis} wide={wide} />}

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, alignItems: 'stretch' }}>
        <Card style={{ flex: wide ? 1.6 : undefined }}>
          <Label>Günlük gelir (TL)</Label>
          {rev && rev.daily.some((d) => d.try > 0) ? (
            <DailyBars data={rev.daily.map((d) => ({ day: d.day, v: d.try }))} />
          ) : (
            <Body muted>
              Henüz satış yok. Mağazada satış başladığında ve RevenueCat webhook'u bağlandığında burada her günün geliri görünür.
            </Body>
          )}
          {rev && rev.products.length > 0 && (
            <View style={{ gap: 10, marginTop: spacing.sm }}>
              <Label>Pakete göre</Label>
              {rev.products.map((p) => (
                <Row key={p.product} style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{PRODUCT_LABELS[p.product] ?? p.product}</Text>
                  <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
                    {fmt(p.count)} satış, {money(p.usd, 'USD')}
                  </Text>
                </Row>
              ))}
            </View>
          )}
        </Card>

        <Card style={{ flex: wide ? 1 : undefined }}>
          <Label>Kayıttan satın almaya</Label>
          <Body muted style={{ fontSize: 12 }}>Son {days} günde kaydolanların her adıma ulaşma oranı. En büyük düşüş, en çok kaybettiğin yer.</Body>
          {funnel && <Funnel steps={funnel} />}
        </Card>
      </View>
    </View>
  );
}

function Funnel({ steps }: { steps: Step[] }) {
  const colors = useColors();
  const top = steps[0]?.n ?? 0;
  // En büyük kayıp: bir önceki adıma göre en çok düşen adım.
  let worst = -1;
  let worstDrop = 0;
  steps.forEach((s, i) => {
    if (i === 0) return;
    const drop = steps[i - 1].n - s.n;
    if (drop > worstDrop) [worst, worstDrop] = [i, drop];
  });
  if (!top) return <Body muted>Bu aralıkta kayıt yok.</Body>;
  return (
    <View style={{ gap: 12 }}>
      {steps.map((s, i) => {
        const [label, sub] = STEP_LABELS[s.step] ?? [s.step, ''];
        const prev = i > 0 ? steps[i - 1].n : null;
        return (
          <View key={s.step} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm }}>
              <View style={{ flexShrink: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{label}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim }}>{sub}</Text>
              </View>
              <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text }}>
                {fmt(s.n)} <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>%{pct(s.n, top)}</Text>
              </Text>
            </Row>
            <Bar value={s.n} max={top} color={i === worst ? colors.danger : colors.accent} height={10} />
            {i === worst && prev != null && (
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.danger }}>
                En büyük kayıp: önceki adımdakilerin %{100 - pct(s.n, prev)}'i burada bırakıyor
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function DailyBars({ data }: { data: { day: string; v: number }[] }) {
  const colors = useColors();
  const [w, setW] = useState(0);
  const H = 180;
  const max = Math.max(1, ...data.map((d) => d.v));
  const slot = w / Math.max(1, data.length);
  const total = data.reduce((a, d) => a + d.v, 0);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: spacing.xs }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.text }}>{money(total)}</Text>
      {w > 0 && (
        <Svg width={w} height={H}>
          {data.map((d, i) => {
            const h = (d.v / max) * (H - 4);
            return <Rect key={d.day} x={i * slot + slot * 0.15} y={H - h} width={Math.max(1, slot * 0.7)} height={h} rx={2} fill={colors.success} />;
          })}
        </Svg>
      )}
    </View>
  );
}
