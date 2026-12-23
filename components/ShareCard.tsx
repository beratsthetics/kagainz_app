import { Image } from 'expo-image';
import { type Ref } from 'react';
import { Emoji } from '@/components/Emoji';
import { StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { BodyMap } from '@/components/BodyMap';
import { LOGO_BLUE, LogoMark } from '@/components/Logo';
import { Text } from '@/components/T';
import { fonts, palettes, readable } from '@/constants/theme';
import { locale, tx } from '@/lib/i18n';
import { DIVISION_COLORS, DIVISIONS } from '@/lib/league';
import { avatarUrl } from '@/lib/media';
import { type Macros } from '@/lib/macros';
import { type WeekSummary } from '@/lib/week';
import { type WorkoutMeta } from '@/lib/workouts';
import { plausibleMinutes } from '@/lib/duration';

// Instagram hikâyesi boyutunda (9:16) paylaşım kartı. Ekranda 360x640 çizilir,
// paylaşırken 1080x1920 olarak kaydedilir.
// Tasarım: spor afişi. Logodaki eğik çizgi kartın arkasından geçen bant olur; tek büyük
// sayı kartın odağıdır; istatistikler kutusuz, ince çizgilerle ayrılır; altta davet bileti.
export const CARD_W = 360;
export const CARD_H = 640;

// Kartın üstündeki Instagram hesabı.
export const SOCIAL_HANDLE = '@kagainzzfit';
// Kartı gören, uygulamayı bilmeyen kişi için tek satır tanıtım (uygulamada olan özellikler).
export const BRAND_LINE = 'Antrenman · Beslenme · Koç';
export const BRAND_SITE = 'kagainz.com';

// Kartın sahibi: davet biletinde fotoğraf, kullanıcı adı ve seviye.
export type CardOwner = { username: string; avatar: string | null; level: number; levelName: string; levelColor: string };

export type CardStyle = 'dark' | 'blue' | 'light';

export type CardData =
  | { kind: 'day'; date: Date; totals: Macros; goals: Macros; water: number; waterGoal: number; streak: number; username?: string | null }
  | { kind: 'workout'; date: Date; meta: WorkoutMeta; streak: number; username?: string | null }
  | { kind: 'week'; week: WeekSummary; username?: string | null }
  | { kind: 'streak'; date: Date; streak: number; best: number; days: boolean[]; next: { target: number; left: number } | null; username?: string | null }
  | { kind: 'badge'; date: Date; emoji: string; title: string; description: string; earned: number; total: number; username?: string | null }
  | { kind: 'league'; date: Date; division: number; rank: number; size: number; points: number; result: 'up' | 'down' | 'stay'; username?: string | null };

const PALETTE = {
  dark: { bg: '#000000', text: '#FFFFFF', muted: 'rgba(255,255,255,0.56)', line: 'rgba(255,255,255,0.16)', track: 'rgba(255,255,255,0.12)', logo: '#FFFFFF', band: 0.2 },
  blue: { bg: '#0047D6', text: '#FFFFFF', muted: 'rgba(255,255,255,0.72)', line: 'rgba(255,255,255,0.28)', track: 'rgba(255,255,255,0.2)', logo: '#FFFFFF', band: 0.14 },
  light: { bg: '#FFFFFF', text: '#000000', muted: 'rgba(0,0,0,0.55)', line: 'rgba(0,0,0,0.14)', track: 'rgba(0,0,0,0.08)', logo: '#000000', band: 0.14 },
};
type P = (typeof PALETTE)['dark'];
const MACRO = { protein: '#60A5FA', carb: '#4ADE80', fat: '#FBBF24' };

const num = (n: number) => Math.round(n).toLocaleString(locale());
const upper = (s: string) => s.toLocaleUpperCase(locale());

function accentOf(data: CardData, variant: CardStyle) {
  if (variant === 'blue') return '#FFFFFF';
  return data.kind === 'league' ? (DIVISION_COLORS[data.division] ?? LOGO_BLUE) : LOGO_BLUE;
}

export function ShareCard({
  data,
  variant,
  ref,
  duelCode,
  owner,
}: {
  data: CardData;
  variant: CardStyle;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ref?: Ref<any>;
  duelCode?: string | null;
  owner?: CardOwner | null;
}) {
  const p = PALETTE[variant];
  const accent = accentOf(data, variant);
  const date = data.kind === 'week' ? data.week.label : data.date.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

  return (
    <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: p.bg }]}>
      <Bands color={variant === 'blue' ? '#000000' : accent} opacity={p.band} />

      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <LogoMark height={20} color={p.logo} />
          <Text style={[styles.brand, { color: p.text }]}>KAGAINZ</Text>
        </View>
        <Text style={[styles.headerText, { color: p.muted }]}>{date}</Text>
      </View>

      <View style={{ flex: 1, justifyContent: 'center', gap: 16, paddingVertical: 8 }}>
        {data.kind === 'day' && <DayBody data={data} p={p} accent={accent} />}
        {data.kind === 'workout' && <WorkoutBody data={data} p={p} accent={accent} />}
        {data.kind === 'week' && <WeekBody data={data} p={p} accent={accent} />}
        {data.kind === 'streak' && <StreakBody data={data} p={p} accent={accent} />}
        {data.kind === 'badge' && <BadgeBody data={data} p={p} accent={accent} />}
        {data.kind === 'league' && <LeagueBody data={data} p={p} accent={accent} />}
      </View>

      {/* Davet bileti: kartı gören arkadaş kodla katılır. Kod = kullanıcı adı ya da düello kodu.
          Sahibin fotoğrafı ve seviyesi kartın kime ait olduğunu gösterir. */}
      <View style={[styles.ticket, { backgroundColor: p.text }]}>
        {owner && <OwnerAvatar owner={owner} ring={p.bg} />}
        <View style={{ flex: 1, gap: 2 }}>
          <Text raw style={[styles.ticketTitle, { color: p.bg }]} numberOfLines={1}>
            {owner ? `@${owner.username}` : duelCode ? tx('Benimle 7 gün düello') : tx('Benimle yarış')}
          </Text>
          {owner ? (
            <Text raw style={[styles.ticketSub, { color: p.bg }]} numberOfLines={1}>
              {/* Çağrı sağdaki kodun başlığında; burada kesilmeden yalnız seviye yazar. */}
              <Text raw style={{ color: readable(owner.levelColor, variant === 'light' ? palettes.dark : palettes.light), opacity: 1, fontFamily: fonts.bodyBold }}>{tx('Lv {0}', [owner.level])}</Text>
              {` · ${tx(owner.levelName)}`}
            </Text>
          ) : (
            <Text style={[styles.ticketSub, { color: p.bg }]}>{tx("Kagainz'i indir")} · {SOCIAL_HANDLE}</Text>
          )}
        </View>
        {(duelCode || data.username) && (
          <View style={[styles.code, { borderLeftColor: p.bg }]}>
            <Text style={[styles.codeLabel, { color: p.bg }]}>{duelCode ? tx('Düello kodu') : owner ? tx('Benimle yarış') : tx('Davet kodu')}</Text>
            <Text style={[styles.codeValue, { color: p.bg }]} numberOfLines={1} adjustsFontSizeToFit>
              {duelCode ? duelCode.toUpperCase() : upper(data.username ?? '')}
            </Text>
          </View>
        )}
      </View>

      {/* Marka satırı: Kagainz'i bilmeyen kişi ne olduğunu ve nereden bulacağını görür. */}
      <View style={styles.brandRow}>
        <Text style={[styles.brandLine, { color: p.muted }]}>{tx(BRAND_LINE)}</Text>
        <Text raw style={[styles.brandSite, { color: p.text }]}>
          {BRAND_SITE}
        </Text>
      </View>
    </View>
  );
}

function OwnerAvatar({ owner, ring }: { owner: CardOwner; ring: string }) {
  const uri = avatarUrl(owner.avatar);
  const box = { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: owner.levelColor, marginRight: 10 } as const;
  if (uri) return <Image source={{ uri }} style={[box, { backgroundColor: ring }]} contentFit="cover" />;
  return (
    <View style={[box, { backgroundColor: ring, alignItems: 'center', justifyContent: 'center' }]}>
      <Text raw style={{ fontFamily: fonts.display, fontSize: 17, lineHeight: 22, color: owner.levelColor }}>
        {upper(owner.username.charAt(0))}
      </Text>
    </View>
  );
}

// Logodaki iki eğik parça: kartın sağ üstünden sol altına geçen bant.
function Bands({ color, opacity }: { color: string; opacity: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={CARD_W} height={CARD_H}>
        <Polygon points={`${CARD_W * 0.62},0 ${CARD_W * 1.05},0 ${CARD_W * 0.18},${CARD_H} ${-CARD_W * 0.25},${CARD_H}`} fill={color} opacity={opacity} />
        <Polygon points={`${CARD_W * 1.12},0 ${CARD_W * 1.2},0 ${CARD_W * 0.37},${CARD_H} ${CARD_W * 0.29},${CARD_H}`} fill={color} opacity={opacity * 1.6} />
      </Svg>
    </View>
  );
}

function Headline({ children, p }: { children: string; p: P }) {
  return <Text style={[styles.headline, { color: p.text }]}>{upper(children)}</Text>;
}

function Kicker({ children, color }: { children: string; color: string }) {
  return <Text style={[styles.kicker, { color }]}>{children}</Text>;
}

function Big({ value, unit, p, color }: { value: string; unit?: string; p: P; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <Text style={[styles.big, { color: color ?? p.text }]}>{value}</Text>
      {unit ? <Text style={[styles.unit, { color: p.muted }]}>{unit}</Text> : null}
    </View>
  );
}

// Kutusuz istatistik satırı: aralarında ince dikey çizgi.
function Stats({ items, p }: { items: { label: string; value: string }[]; p: P }) {
  return (
    <View style={[styles.stats, { borderTopColor: p.line, borderBottomColor: p.line }]}>
      {items.map((it, i) => (
        <View key={it.label} style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderLeftColor: p.line }]}>
          <Text style={[styles.statValue, { color: p.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {it.value}
          </Text>
          <Text style={[styles.statLabel, { color: p.muted }]}>{tx(it.label)}</Text>
        </View>
      ))}
    </View>
  );
}

function Bar({ label, value, goal, color, p }: { label: string; value: number; goal: number; color: string; p: P }) {
  const pct = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[styles.barLabel, { color: p.text }]}>{tx(label)}</Text>
        <Text style={[styles.barValue, { color: p.muted }]}>
          {num(value)} / {num(goal)} g
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: p.track }]}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

type BodyProps<K extends CardData['kind']> = { data: Extract<CardData, { kind: K }>; p: P; accent: string };

function DayBody({ data, p }: BodyProps<'day'>) {
  return (
    <>
      {/* Lig puanındaki beslenme günüyle aynı eşik: hedefin en az %80'i. */}
      <Headline p={p}>{data.totals.kcal >= data.goals.kcal * 0.8 ? tx('Günümü kapattım') : tx('Bugünüm')}</Headline>
      <Big value={num(data.totals.kcal)} unit={tx('/ {0} kcal', [num(data.goals.kcal)])} p={p} />
      <View style={{ gap: 12 }}>
        <Bar label="Protein" value={data.totals.protein} goal={data.goals.protein} color={MACRO.protein} p={p} />
        <Bar label="Karbonhidrat" value={data.totals.carb} goal={data.goals.carb} color={MACRO.carb} p={p} />
        <Bar label="Yağ" value={data.totals.fat} goal={data.goals.fat} color={MACRO.fat} p={p} />
      </View>
      <Stats
        p={p}
        items={[
          { label: 'Su', value: tx('{0}/{1}', [data.water, data.waterGoal]) },
          { label: 'Seri', value: tx('{0} gün', [data.streak]) },
        ]}
      />
    </>
  );
}

function WorkoutBody({ data, p }: BodyProps<'workout'>) {
  const m = data.meta;
  return (
    <>
      <Text style={[styles.headline, m.title.length > 12 && styles.headlineSmall, { color: p.text }]} numberOfLines={2}>
        {upper(m.title)}
      </Text>
      <Big value={num(m.volume)} unit={tx('kg kaldırdım')} p={p} />
      <Stats
        p={p}
        items={[
          { label: 'Süre', value: plausibleMinutes(m.minutes) ? tx('{0} dk', [m.minutes]) : '–' },
          { label: 'Set', value: `${m.sets}` },
          { label: 'Rekor', value: m.prs.length ? `${m.prs.length}` : '0' },
        ]}
      />
      {Object.keys(m.heat).length > 0 && <BodyMap heat={m.heat} height={88} labels={false} base={p.track} stroke={p.bg} />}
      <View style={{ gap: 6 }}>
        {m.exercises.slice(0, 2).map((e, i) => (
          <View key={i} style={styles.listRow}>
            <Text style={[styles.listName, { color: p.text }]} numberOfLines={1}>
              {e.name}
            </Text>
            <Text style={[styles.listValue, { color: p.muted }]}>{e.best}</Text>
          </View>
        ))}
        {m.exercises.length > 2 && <Text style={[styles.listValue, { color: p.muted }]}>{tx('+{0} hareket daha', [m.exercises.length - 2])}</Text>}
      </View>
    </>
  );
}

// Pazartesiden başlayan dar gün adları (1 Ocak 2024 pazartesi).
const weekday = (i: number) => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: 'narrow' });

function WeekBody({ data, p, accent }: BodyProps<'week'>) {
  const w = data.week;
  const delta = w.weightStart != null && w.weightEnd != null ? Math.round((w.weightEnd - w.weightStart) * 10) / 10 : null;
  return (
    <>
      <Kicker color={accent}>{tx('Haftalık özet')}</Kicker>
      {/* Geçen haftanın kartı da paylaşılabiliyor (offset=-1); başlık haftaya göre. */}
      <Headline p={p}>{Date.now() >= w.start.getTime() + 7 * 86400000 ? tx('Geçen hafta') : tx('Bu hafta')}</Headline>
      <Big value={`${w.workouts}`} unit={tx('antrenman')} p={p} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {w.days.map((d, i) => (
          <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
            <View
              style={[
                styles.dayBar,
                { backgroundColor: d.workouts > 0 ? accent : d.active ? p.line : p.track },
              ]}
            />
            <Text style={[styles.statLabel, { color: p.muted }]}>{weekday(i)}</Text>
          </View>
        ))}
      </View>
      <Stats
        p={p}
        items={[
          { label: 'Ort. kalori', value: w.avgKcal ? num(w.avgKcal) : '–' },
          { label: 'Hacim', value: w.volume ? (w.volume >= 10000 ? tx('{0} t', [(Math.round(w.volume / 100) / 10).toLocaleString(locale())]) : tx('{0} kg', [num(w.volume)])) : '–' },
          { label: 'Kilo', value: delta == null ? '–' : tx('{0}{1} kg', [delta > 0 ? '+' : delta < 0 ? '−' : '', Math.abs(delta).toLocaleString(locale())]) },
        ]}
      />
    </>
  );
}

function StreakBody({ data, p, accent }: BodyProps<'streak'>) {
  return (
    <>
      <Kicker color={accent}>{tx('Seri')}</Kicker>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Emoji char="🔥" size={72} />
        <Text style={[styles.big, { color: p.text }]}>{num(data.streak)}</Text>
      </View>
      <Headline p={p}>{tx('Gün seri')}</Headline>
      {/* Son 14 gün: kayıt olan günler dolu. */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {data.days.map((on, i) => (
            <View key={i} style={[styles.streakDay, { backgroundColor: on ? accent : p.track }]} />
          ))}
        </View>
        <Text style={[styles.statLabel, { color: p.muted }]}>{tx('Son {0} gün', [data.days.length])}</Text>
      </View>
      <Stats
        p={p}
        items={[
          { label: 'En iyi seri', value: tx('{0} gün', [data.best]) },
          { label: 'Sonraki hedef', value: data.next ? tx('{0} gün', [data.next.target]) : '–' },
        ]}
      />
      <Text style={[styles.dare, { color: p.text }]}>
        {data.next ? tx('{0} gün sonra {1}. gün. Sen de başla.', [data.next.left, data.next.target]) : tx('Bu seriyi geçebilir misin?')}
      </Text>
    </>
  );
}

function BadgeBody({ data, p, accent }: BodyProps<'badge'>) {
  return (
    <View style={{ gap: 20 }}>
      <Kicker color={accent}>{tx('Yeni rozet')}</Kicker>
      <View style={[styles.badgeRing, { borderColor: accent }]}>
        <Emoji char={data.emoji} size={104} />
      </View>
      <Text style={[styles.headline, { color: p.text }]} numberOfLines={2}>
        {upper(data.title)}
      </Text>
      <Text style={[styles.body, { color: p.muted }]}>{data.description}</Text>
      <Stats p={p} items={[{ label: 'Koleksiyon', value: `${data.earned}/${data.total}` }]} />
    </View>
  );
}

function LeagueBody({ data, p, accent }: BodyProps<'league'>) {
  const head = data.result === 'up' ? tx('Yükseldim') : data.result === 'down' ? tx('Geri döneceğim') : tx('Ligde kaldım');
  return (
    <>
      <Kicker color={accent}>{tx('{0} ligi', [tx(DIVISIONS[data.division] ?? DIVISIONS[0])])}</Kicker>
      <Headline p={p}>{head}</Headline>
      <Big value={`#${data.rank}`} unit={tx('{0} kişi arasında', [data.size])} p={p} color={accent} />
      {/* Lig merdiveni: geçilen ligler dolu, şimdiki vurgulu. */}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {DIVISIONS.map((d, i) => (
          <View key={d} style={{ flex: 1, gap: 6 }}>
            <View style={[styles.ladder, { backgroundColor: i <= data.division ? DIVISION_COLORS[i] : p.track, opacity: i < data.division ? 0.45 : 1 }]} />
            <Text style={[styles.statLabel, { color: i === data.division ? p.text : p.muted }]}>{tx(d)}</Text>
          </View>
        ))}
      </View>
      <Stats
        p={p}
        items={[
          { label: 'Puan', value: num(data.points) },
          { label: 'Sıra', value: `${data.rank}/${data.size}` },
        ]}
      />
      <Text style={[styles.dare, { color: p.text }]}>{tx('Bu hafta beni geçebilir misin?')}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, paddingHorizontal: 28, paddingTop: 28, paddingBottom: 16, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: fonts.display, fontSize: 17, lineHeight: 24, letterSpacing: 2 },
  headerText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 14 },
  headline: { fontFamily: fonts.display, fontSize: 50, lineHeight: 64, letterSpacing: 0.3 },
  headlineSmall: { fontSize: 34, lineHeight: 46 },
  big: { fontFamily: fonts.display, fontSize: 88, lineHeight: 112 },
  unit: { fontFamily: fonts.bodyBold, fontSize: 14, marginBottom: 22 },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1 },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 12, gap: 2 },
  statValue: { fontFamily: fonts.display, fontSize: 22, lineHeight: 30 },
  statLabel: { fontFamily: fonts.bodyBold, fontSize: 11 },
  barLabel: { fontFamily: fonts.bodyBold, fontSize: 13 },
  barValue: { fontFamily: fonts.body, fontSize: 13 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2 },
  dayBar: { width: '100%', height: 36, borderRadius: 4 },
  ladder: { height: 8, borderRadius: 2 },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  listName: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13 },
  listValue: { fontFamily: fonts.body, fontSize: 13 },
  badgeRing: { width: 156, height: 156, borderRadius: 78, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  dare: { fontFamily: fonts.bodyBold, fontSize: 16 },
  ticket: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingVertical: 12, paddingLeft: 12, paddingRight: 4 },
  brandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  brandLine: { fontFamily: fonts.bodyBold, fontSize: 11 },
  brandSite: { fontFamily: fonts.display, fontSize: 13, lineHeight: 18, letterSpacing: 1 },
  streakDay: { flex: 1, height: 22, borderRadius: 4 },
  ticketTitle: { fontFamily: fonts.bodyBold, fontSize: 15 },
  ticketSub: { fontFamily: fonts.body, fontSize: 11, opacity: 0.7, marginTop: 2 },
  code: { borderLeftWidth: 1, borderStyle: 'dashed', paddingHorizontal: 12, alignItems: 'center', maxWidth: 130 },
  codeLabel: { fontFamily: fonts.body, fontSize: 10, opacity: 0.7 },
  codeValue: { fontFamily: fonts.display, fontSize: 20, lineHeight: 28 },
});
