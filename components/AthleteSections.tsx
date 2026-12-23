// Sporcu profilinin rekor ve hacim bölümleri (0039 athlete_stats). Hem herkese açık profilde
// hem kendi profilinde kullanılır.

import { View } from 'react-native';

import { Text } from '@/components/T';
import { BarChart } from '@/components/Charts';
import { Body, Card, Icon, Label, Mono, Reveal, Row, SectionHeader, Skeleton } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { pickBests, volumeTrend, type AthleteStats } from '@/lib/athlete';
import { exerciseById } from '@/lib/exercises';
import { locale, tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

const DAY_MS = 86_400_000;

// Kişisel rekorlar ve 12 haftalık hacim (0039). Sunucuda veri yoksa ya da kişi sıralamada
// görünmeyi kapattıysa yerine kısa bir not çıkar.
export function AthleteSections({ stats, error, self }: { stats: AthleteStats | null | undefined; error: string | null; self: boolean }) {
  const colors = useColors();
  if (stats === undefined) {
    return (
      <Reveal index={3}>
        <Skeleton height={96} radius={radius.lg} />
        <Skeleton height={160} radius={radius.lg} />
      </Reveal>
    );
  }
  if (error || !stats) {
    return error ? <Body muted style={{ fontSize: 13, textAlign: 'center' }}>{error}</Body> : null;
  }
  if (!stats.visible) {
    return (
      <Reveal index={3}>
        <Card style={{ alignItems: 'center' }}>
          <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={18} color={colors.textMuted} />
          <Body muted style={{ fontSize: 13, textAlign: 'center' }}>Rekorlar ve antrenman özeti, kullanıcı sıralamada görünmeyi açtıysa gösterilir.</Body>
        </Card>
      </Reveal>
    );
  }
  const bests = pickBests(stats.bests);
  const volume = stats.volume ?? [];
  const trend = volumeTrend(volume);
  const now = Date.now();
  return (
    <>
      <Reveal index={3} style={{ gap: spacing.sm }}>
        <View style={{ gap: 2 }}>
          <SectionHeader title="Kişisel rekorlar" />
          {bests.length > 0 && <Body muted style={{ fontSize: 12 }}>Tek tekrarda kaldırılabilecek tahmini kilo (1RM)</Body>}
        </View>
        {bests.length ? (
          <Row gap={spacing.sm}>
            {bests.map((b) => {
              const fresh = now - new Date(b.updated_at).getTime() < 30 * DAY_MS;
              return (
                <Card key={b.exercise_id} style={{ flex: 1, gap: 4, padding: spacing.md }}>
                  {/* İki satır: "Barbell bench press" ile "Barbell back squat" kesilince ayırt edilemiyordu. Yükseklik sabit, kartlar eşit kalır. */}
                  <Text numberOfLines={2} style={{ fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 17, minHeight: 34, color: colors.textMuted }}>
                    {exerciseById(b.exercise_id)?.trName ?? b.exercise_id}
                  </Text>
                  <Row gap={4} style={{ alignItems: 'baseline' }}>
                    <Text raw style={{ fontFamily: fonts.display, fontSize: 24, color: colors.text }}>
                      {Number(b.e1rm).toLocaleString(locale(), { maximumFractionDigits: 1 })}
                    </Text>
                    <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted }}>kg</Text>
                  </Row>
                  <Text raw style={{ fontFamily: fonts.body, fontSize: 11, color: fresh ? colors.success : colors.textDim }}>
                    {fresh ? tx('Bu ay yenilendi') : new Date(b.updated_at).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}
                  </Text>
                </Card>
              );
            })}
            {/* 1-2 rekor varsa kartlar tüm satıra yayılmasın; üç sütun eşit kalır. */}
            {Array.from({ length: 3 - bests.length }, (_, i) => (
              <View key={`pad-${i}`} style={{ flex: 1 }} />
            ))}
          </Row>
        ) : (
          <Body muted style={{ fontSize: 13 }}>{self ? 'Ağırlıklı bir antrenman kaydettiğinde rekorların burada görünür.' : 'Henüz rekor yok.'}</Body>
        )}
      </Reveal>

      {volume.length > 0 && (
        <Reveal index={4}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>12 haftalık hacim</Label>
              <Row gap={6}>
                <Mono>{tx('{0} t', [(trend.last / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })])}</Mono>
                {trend.change != null && (
                  <Mono style={{ color: trend.change >= 0 ? colors.success : colors.danger }}>{`${trend.change >= 0 ? '+' : '−'}%${Math.abs(trend.change)}`}</Mono>
                )}
              </Row>
            </Row>
            <Body muted style={{ fontSize: 12 }}>Son 4 hafta, önceki 4 haftaya göre</Body>
            <BarChart
              values={volume.map((w) => (Number(w.volume) || 0) / 1000)}
              labels={volume.map((w, i) => (i % 3 === 2 || i === volume.length - 1 ? new Date(`${w.week}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : ''))}
              color={colors.accentBright}
              height={140}
              unit=" t"
              format={(v) => v.toLocaleString(locale(), { maximumFractionDigits: 1 })}
            />
          </Card>
        </Reveal>
      )}
    </>
  );
}
