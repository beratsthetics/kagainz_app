// Panel "Analiz": kaç kişi kullanıyor, ne kadar düzenli, en çok neyi kullanıyor.
// Veri sunucudaki admin_stats() RPC'sinden gelir (sadece koç; kişi bazında veri yok, toplu sayılar).
// Öne çıkan öğe: günlük aktif kullanıcıların 3B (izometrik) sütun grafiği.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Polygon, Stop, Circle, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/T';
import { Body, Button, Card, Chip, Label, Row } from '@/components/ui';
import { fonts, radius, spacing, tierColors } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import type { Tier } from '@/lib/tiers';

type Day = { day: string; users: number; new: number };
type Feature = { feature: string; users: number; total: number };
type Ret = { base: number; rate: number | null };
export type AdminStats = {
  members: number;
  new_7: number;
  new_30: number;
  dau: number;
  wau: number;
  mau: number;
  regular: number;
  tiers: Partial<Record<Tier, number>>;
  daily: Day[];
  features: Feature[];
  retention: { d1: Ret; d7: Ret; d30: Ret };
};

const FEATURE_LABELS: Record<string, string> = {
  workout: 'Antrenman bitirme',
  meal: 'Öğün ekleme',
  weight: 'Kilo girme',
  water: 'Su takibi',
  chat: 'Sohbet mesajı',
  duel: 'Düello açma',
  league: 'Lig ekranı',
  season: 'Sezon ekranı',
  ghost: 'Hayalet yarış',
  share: 'Paylaşım kartı',
  plans: 'Paket ekranı',
  purchase: 'Satın alma denemesi',
  checkin: 'Check-in',
  form_check: 'Form check',
  program: 'Program',
  library: 'Hareket kütüphanesi',
  progress: 'İlerleme ekranı',
  leaderboard: 'Sıralama ekranı',
};

const TIER_ORDER: Tier[] = ['free', 'pro', 'max', 'plus'];
const TIER_LABELS: Record<Tier, string> = { free: 'Ücretsiz', pro: 'Pro', max: 'Max', plus: 'Plus' };
const RANGES = [7, 30, 90] as const;

function fmt(n: number) {
  return n.toLocaleString('tr-TR');
}
function pct(a: number, b: number) {
  return b > 0 ? Math.round((100 * a) / b) : 0;
}
function dayLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

export function AnalyticsAdmin({ wide }: { wide: boolean }) {
  const colors = useColors();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_stats', { p_days: days });
    if (err) setError(err.message.includes('koç') ? 'Bu veriler sadece koç hesabına açık.' : 'Veriler alınamadı. Bağlantını kontrol edip yenile.');
    else setStats(data as AdminStats);
    setLoading(false);
  }, [days]);

  // Açıkken dakikada bir sessizce yenilenir.
  useEffect(() => {
    load();
    const t = setInterval(() => supabase.rpc('admin_stats', { p_days: days }).then(({ data }) => data && setStats(data as AdminStats)), 60_000);
    return () => clearInterval(t);
  }, [load, days]);

  if (!stats) {
    return (
      <Card>
        {error ? (
          <>
            <Body>{error}</Body>
            <Button title="Yenile" onPress={load} />
          </>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </Card>
    );
  }

  const paid = TIER_ORDER.filter((t) => t !== 'free').reduce((a, t) => a + (stats.tiers[t] ?? 0), 0);
  const kpis: [string, string, string][] = [
    ['Bugün aktif', fmt(stats.dau), 'Bugün uygulamayı açan'],
    ['Bu hafta', fmt(stats.wau), 'Son 7 günde açan'],
    ['Bu ay', fmt(stats.mau), 'Son 30 günde açan'],
    ['Düzenli', fmt(stats.regular), 'Son 7 günün en az 3’ünde'],
    ['Toplam üye', fmt(stats.members), `Son 7 günde +${fmt(stats.new_7)}`],
    ['Ücretli', `%${pct(paid, stats.members)}`, `${fmt(paid)} üye`],
  ];

  return (
    <View style={{ gap: spacing.md }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}>
        <View>
          <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.text }}>Kullanım analizi</Text>
          <Body muted style={{ fontSize: 13 }}>Türkiye saatine göre günlük. Koç hesapları sayılmaz.</Body>
        </View>
        <Row style={{ gap: spacing.xs, alignItems: 'center' }}>
          {RANGES.map((r) => (
            <Chip key={r} label={`${r} gün`} active={days === r} onPress={() => setDays(r)} />
          ))}
          {loading && <ActivityIndicator color={colors.accent} style={{ marginLeft: 6 }} />}
        </Row>
      </Row>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          overflow: 'hidden',
        }}>
        {kpis.map(([label, value, sub], i) => (
          <View
            key={label}
            style={{
              flexGrow: 1,
              flexBasis: wide ? '16%' : '33%',
              minWidth: 110,
              padding: spacing.md,
              borderLeftWidth: i % (wide ? 6 : 3) === 0 ? 0 : 1,
              borderTopWidth: !wide && i >= 3 ? 1 : 0,
              borderColor: colors.border,
              gap: 2,
            }}>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{label}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.text }}>{value}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim }}>{sub}</Text>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md, alignItems: 'stretch' }}>
        <Card style={{ flex: wide ? 2.2 : undefined }}>
          <Label>Günlük aktif kullanıcı</Label>
          <IsoBars data={stats.daily} height={wide ? 360 : 260} />
        </Card>
        <View style={{ flex: wide ? 1 : undefined, gap: spacing.md }}>
          <Card style={{ flex: wide ? 1 : undefined }}>
            <Label>Geri gelme oranı</Label>
            <Body muted style={{ fontSize: 12 }}>Kayıttan 1, 7 ve 30 gün sonra uygulamayı tekrar açanlar (son 90 günün kayıtları).</Body>
            <Retention r={stats.retention} />
          </Card>
          <Card>
            <Label>Paket dağılımı</Label>
            <Tiers tiers={stats.tiers} total={stats.members} />
          </Card>
        </View>
      </View>

      <Card>
        <Label>En çok kullanılanlar</Label>
        <Body muted style={{ fontSize: 12 }}>Son {days} gün. Çubuk: kullanan kişi sayısı, sağda toplam kullanım.</Body>
        <FeatureBars features={stats.features} members={Math.max(stats.mau, 1)} columns={wide ? 3 : 1} />
      </Card>
    </View>
  );
}

// ───────────── 3B sütun grafiği ─────────────
// Her gün bir küp-sütun: ön yüz, sağ yan yüz ve üst yüz. Açılışta tabandan yükselir.
// Sütuna dokununca/üzerine gelince o günün sayıları başlıkta görünür. Altın noktalar yeni kayıtlar.
function IsoBars({ data, height }: { data: Day[]; height: number }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [t, setT] = useState(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) return setT(1);
    setT(0);
    let raf = 0;
    const start = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - start) / 900);
      setT(p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [data, reduced]);

  const H = height;
  const n = data.length;
  const max = Math.max(1, ...data.map((d) => Math.max(d.users, d.new)));
  const depth = Math.min(18, Math.max(6, (w - 60) / n / 2.2));
  const dx = depth * 0.9;
  const dy = depth * 0.55;
  const left = 34;
  const right = dx + 8;
  const top = 18 + dy;
  const bottom = 26;
  const slot = n ? (w - left - right) / n : 0;
  const bw = Math.max(3, slot * 0.62);
  const base = H - bottom;
  const plot = base - top;
  const y = (v: number) => base - (v / max) * plot;
  const ticks = useMemo(() => {
    const stepV = Math.max(1, Math.ceil(max / 4));
    return [0, 1, 2, 3, 4].map((i) => i * stepV).filter((v) => v <= max);
  }, [max]);

  // Seçili gün yoksa bugün.
  const cur = sel ?? n - 1;
  const d = data[cur];
  const prev = data[cur - 7];
  const delta = d && prev ? d.users - prev.users : null;

  // Basamaklı yükselme: soldan sağa her sütun biraz gecikmeli başlar.
  const grow = (i: number) => {
    const s = (i / Math.max(1, n)) * 0.45;
    const p = Math.min(1, Math.max(0, (t - s) / 0.55));
    return 1 - Math.pow(1 - p, 3);
  };

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: spacing.sm }}>
      <Row style={{ alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap', minHeight: 40 }}>
        {d && (
          <>
            <Text style={{ fontFamily: fonts.display, fontSize: 34, color: colors.text }}>{fmt(d.users)}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted }}>
              aktif, {dayLabel(d.day)}
              {sel == null ? ' (bugün)' : ''}
            </Text>
            {delta != null && (
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: delta >= 0 ? colors.success : colors.danger }}>
                {delta >= 0 ? '+' : ''}
                {fmt(delta)} geçen haftanın aynı gününe göre
              </Text>
            )}
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.gold }}>{fmt(d.new)} yeni kayıt</Text>
          </>
        )}
      </Row>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="front" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.accentBright} />
              <Stop offset="1" stopColor={colors.accent} />
            </LinearGradient>
            <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={0.14} />
              <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {/* Zemin: arka kenara doğru eğik düzlem */}
          <Polygon points={`${left},${base} ${w - right},${base} ${w - right + dx},${base - dy} ${left + dx},${base - dy}`} fill="url(#floor)" />
          {ticks.map((v) => (
            <Line key={v} x1={left + dx} x2={w - right + dx} y1={y(v) - dy} y2={y(v) - dy} stroke={colors.border} strokeDasharray="3 5" />
          ))}
          {ticks.map((v) => (
            <SvgText key={`l${v}`} x={left - 6} y={y(v) + 4} fontSize={10} fill={colors.textDim} textAnchor="end" fontFamily={fonts.mono}>
              {v}
            </SvgText>
          ))}
          {data.map((row, i) => {
            const x0 = left + i * slot + (slot - bw) / 2;
            const yt = base - (row.users / max) * plot * grow(i);
            const on = i === cur;
            const fade = sel == null || on ? 1 : 0.45;
            return (
              <Path
                key={row.day}
                opacity={fade}
                d={
                  // ön yüz
                  `M${x0},${base} L${x0},${yt} L${x0 + bw},${yt} L${x0 + bw},${base} Z`
                }
                fill={on ? colors.accentBright : 'url(#front)'}
              />
            );
          })}
          {data.map((row, i) => {
            const x0 = left + i * slot + (slot - bw) / 2;
            const yt = base - (row.users / max) * plot * grow(i);
            const on = i === cur;
            const fade = sel == null || on ? 1 : 0.45;
            return (
              <Path
                key={`s${row.day}`}
                opacity={fade}
                d={
                  // sağ yan yüz (gölgede)
                  `M${x0 + bw},${base} L${x0 + bw},${yt} L${x0 + bw + dx},${yt - dy} L${x0 + bw + dx},${base - dy} Z`
                }
                fill={colors.accent}
                fillOpacity={on ? 0.75 : 0.5}
              />
            );
          })}
          {data.map((row, i) => {
            const x0 = left + i * slot + (slot - bw) / 2;
            const yt = base - (row.users / max) * plot * grow(i);
            const on = i === cur;
            const fade = sel == null || on ? 1 : 0.45;
            return (
              <Path
                key={`t${row.day}`}
                opacity={fade}
                d={
                  // üst yüz (ışık alan)
                  `M${x0},${yt} L${x0 + dx},${yt - dy} L${x0 + bw + dx},${yt - dy} L${x0 + bw},${yt} Z`
                }
                fill={on ? '#FFFFFF' : colors.accentBright}
                fillOpacity={on ? 0.9 : 0.85}
              />
            );
          })}
          {data.map((row, i) =>
            row.new > 0 ? (
              <Circle
                key={`n${row.day}`}
                cx={left + i * slot + slot / 2 + dx / 2}
                cy={base - (row.new / max) * plot * grow(i) - dy / 2}
                r={Math.min(4, bw / 2.5)}
                fill={colors.gold}
                stroke={colors.surface}
                strokeWidth={1.5}
              />
            ) : null,
          )}
          {data.map((row, i) =>
            (i % Math.ceil(n / 8) === 0 && n - 1 - i >= Math.ceil(n / 8) / 2) || i === n - 1 ? (
              <SvgText key={`d${row.day}`} x={left + i * slot + slot / 2} y={H - 8} fontSize={10} fill={colors.textDim} textAnchor="middle" fontFamily={fonts.body}>
                {dayLabel(row.day)}
              </SvgText>
            ) : null,
          )}
        </Svg>
      )}
      {/* Dokunma/üzerine gelme alanları: grafiğin üstünde görünmez sütunlar */}
      {w > 0 && (
        <View style={{ position: 'absolute', left, right, bottom: 0, height: H, flexDirection: 'row' }}>
          {data.map((row, i) => (
            <Pressable
              key={row.day}
              accessibilityLabel={`${dayLabel(row.day)}: ${row.users} aktif, ${row.new} yeni kayıt`}
              onPress={() => setSel(sel === i ? null : i)}
              onHoverIn={() => setSel(i)}
              onHoverOut={() => setSel(null)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      )}
      <Row style={{ gap: spacing.md }}>
        <Legend color={colors.accent} label="Aktif kullanıcı" />
        <Legend color={colors.gold} label="Yeni kayıt" dot />
      </Row>
    </View>
  );
}

function Legend({ color, label, dot }: { color: string; label: string; dot?: boolean }) {
  const colors = useColors();
  return (
    <Row style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ width: dot ? 8 : 12, height: dot ? 8 : 12, borderRadius: dot ? 4 : 3, backgroundColor: color }} />
      <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{label}</Text>
    </Row>
  );
}

function FeatureBars({ features, members, columns }: { features: Feature[]; members: number; columns: number }) {
  const colors = useColors();
  if (!features.length) return <Body muted>Henüz kullanım verisi yok. Üyeler uygulamayı kullandıkça burada görünür.</Body>;
  const top = Math.max(1, ...features.map((f) => f.users));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: spacing.lg }}>
      {features.map((f) => (
        <View key={f.feature} style={{ gap: 4, flexBasis: columns > 1 ? `${100 / columns - 3}%` : '100%', flexGrow: 1 }}>
          <Row style={{ justifyContent: 'space-between', gap: spacing.sm }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{FEATURE_LABELS[f.feature] ?? f.feature}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>
              {fmt(f.users)} kişi (%{pct(f.users, members)}), {fmt(f.total)} kez
            </Text>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(2, (100 * f.users) / top)}%`, height: '100%', borderRadius: 4, backgroundColor: colors.accent }} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Retention({ r }: { r: AdminStats['retention'] }) {
  const colors = useColors();
  const rows: [string, Ret][] = [
    ['Ertesi gün', r.d1],
    ['1 hafta sonra', r.d7],
    ['1 ay sonra', r.d30],
  ];
  return (
    <View style={{ gap: 12 }}>
      {rows.map(([label, v]) => (
        <View key={label} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{label}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text }}>{v.rate == null ? '–' : `%${v.rate}`}</Text>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceHigh, overflow: 'hidden' }}>
            <View style={{ width: `${v.rate ?? 0}%`, height: '100%', backgroundColor: colors.success, borderRadius: 4 }} />
          </View>
          <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.textDim }}>{fmt(v.base)} kayıt üzerinden</Text>
        </View>
      ))}
    </View>
  );
}

function Tiers({ tiers, total }: { tiers: AdminStats['tiers']; total: number }) {
  const colors = useColors();
  const sum = Math.max(1, total);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}>
        {TIER_ORDER.map((t) => (tiers[t] ? <View key={t} style={{ flex: tiers[t], backgroundColor: tierColors[t][1] }} /> : null))}
      </View>
      {TIER_ORDER.map((t) => (
        <Row key={t} style={{ justifyContent: 'space-between' }}>
          <Legend color={tierColors[t][1]} label={TIER_LABELS[t]} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text }}>
            {fmt(tiers[t] ?? 0)} <Text style={{ color: colors.textDim, fontFamily: fonts.body }}>(%{pct(tiers[t] ?? 0, sum)})</Text>
          </Text>
        </Row>
      ))}
    </View>
  );
}
