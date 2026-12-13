import { useTrack } from '@/lib/analytics';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { BodyMap } from '@/components/BodyMap';
import { BarChart, LineChart } from '@/components/Charts';
import { Group, LinkRow } from '@/components/LinkList';
import { ProfileButton } from '@/components/ProfileButton';
import { useWeights, WeightSheet } from '@/components/WeightSheet';
import { Body, Button, Card, EmptyState, Label, Mono, PressScale, ProgressBar, Reveal, Row, Screen, ScreenHeader, Segmented, Stat } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { loadHistory, useDaily, type DaySummary } from '@/lib/daily';
import { GROUPS, MUSCLES, type Muscle, type MuscleGroup } from '@/lib/exercises';
import { toGoal, weeklyRate, weightTrend } from '@/lib/weight';
import { BADGES, useProgress } from '@/lib/progress';
import { daysAgo } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { useWorkouts } from '@/lib/workouts';
import { locale, tx } from '@/lib/i18n';

const DAY_LETTERS = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];

export default function ProgressScreen() {
  const colors = useColors();
  const { session, tier } = useAuth();
  const { goals, body, entries } = useDaily();
  const { stats, unlocked, freezesLeft } = useProgress();
  const { history, weeklySets } = useWorkouts();
  useTrack('progress');
  const full = hasFeature(tier, 'full_history');
  const [range, setRange] = useState<'7' | '30'>('7');
  const [metric, setMetric] = useState<'kcal' | 'protein'>('kcal');
  const [trainView, setTrainView] = useState<'weeks' | 'muscles'>('weeks');
  const [days, setDays] = useState<DaySummary[]>([]);
  const { weights } = useWeights();
  const [weightOpen, setWeightOpen] = useState(false);
  const n = range === '30' && full ? 30 : 7;

  useEffect(() => {
    loadHistory(n).then(setDays);
  }, [n, entries.length]);

  const labels = days.map((d) => (n === 7 ? DAY_LETTERS[d.date.getDay()] : String(d.date.getDate())));
  const logged = days.filter((d) => d.count > 0);
  const avgKcal = logged.length ? Math.round(logged.reduce((a, d) => a + d.totals.kcal, 0) / logged.length) : 0;
  const avgProtein = logged.length ? Math.round(logged.reduce((a, d) => a + d.totals.protein, 0) / logged.length) : 0;

  const weekly = useMemo(() => {
    // Son 8 haftanın antrenman sayısı.
    return Array.from({ length: 8 }, (_, i) => {
      const end = daysAgo(i * 7);
      const start = daysAgo(i * 7 + 7);
      const count = history.filter((s) => {
        const t = new Date(s.startedAt);
        return t > start && t <= end;
      }).length;
      return { label: i === 0 ? 'Bu' : `-${i}`, count };
    }).reverse();
  }, [history]);

  const volume = useMemo(() => weeklySets(), [weeklySets]);
  const byGroup = GROUPS.map((g) => ({
    g,
    sets: (Object.entries(volume) as [Muscle, number][]).filter(([m]) => MUSCLES[m].group === g).reduce((a, [, v]) => a + v, 0),
  }));
  const maxGroup = Math.max(10, ...byGroup.map((x) => x.sets));
  const shownWeights = weights.slice(-(full ? 30 : 7));
  const rate = weeklyRate(weights);
  const trend = weightTrend(weights);
  const current = trend[trend.length - 1];
  const goal = body?.targetKg && current != null ? toGoal(current, body.targetKg) : null;
  const n1 = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });

  const header = (
    <Reveal index={0}>
      <ScreenHeader title="İlerleme" right={<ProfileButton />} />
    </Reveal>
  );

  if (!session) {
    return (
      <Screen>
        {header}
        <Card>
          <EmptyState
            icon={{ ios: 'chart.xyaxis.line', android: 'monitoring', web: 'monitoring' }}
            title="İlerlemeni görmek için giriş yap"
            body="Kilo grafiğin, kalori ortalaman ve antrenman geçmişin hesabında saklanır."
          />
          <Button title="Giriş yap / Kayıt ol" arrow onPress={() => router.push('/auth?reason=account')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}

      {/* Kilo: soluk günlük noktalar + kalın 7 günlük ortalama, haftalık hız, hedefe kalan. */}
      <Reveal index={1}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Kilo</Label>
            {current != null && <Mono style={{ color: colors.textMuted }}>{tx('7 günlük ort. {0} kg', [n1(current)])}</Mono>}
          </Row>
          {rate != null && (
            <Text raw style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 36, color: colors.text }}>
              {Math.abs(rate) < 0.1 ? tx('Sabit') : tx('Haftada {0} kg', [`${rate < 0 ? '−' : '+'}${n1(Math.abs(rate))}`])}
            </Text>
          )}
          {goal && (
            <Body muted raw style={{ fontSize: 14 }}>
              {goal.direction === 'done'
                ? tx('Hedef kilona ulaştın: {0} kg.', [n1(body!.targetKg!)])
                : tx('Hedef {0} kg · {1} kg kaldı', [n1(body!.targetKg!), n1(goal.kg)])}
            </Body>
          )}
          {shownWeights.length > 1 ? (
            <LineChart
              values={shownWeights.map((w) => w.kg)}
              trend={trend.slice(-shownWeights.length)}
              labels={shownWeights.map((w) => new Date(`${w.day}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }))}
              unit="kg"
            />
          ) : (
            <Body muted style={{ fontSize: 13 }}>
              En az iki gün kilo girince değişim çizgisi çıkar.
            </Body>
          )}
          <Body muted style={{ fontSize: 13 }}>
            Tartı günden güne 1-2 kg oynayabilir; su, tuz ve sindirim yüzünden. Kalın çizgi 7 günün ortalaması, asıl yönü o gösterir.
          </Body>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button title="Kilo gir" onPress={() => setWeightOpen(true)} />
            </View>
            {!body?.targetKg && (
              <View style={{ flex: 1 }}>
                <Button title="Hedef kilo belirle" variant="outline" onPress={() => router.push('/goals')} />
              </View>
            )}
          </Row>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Row gap={spacing.sm}>
          <Stat label="Seri" value={tx('{0} gün', [stats.streak])} />
          <Stat label="En iyi seri" value={tx('{0} gün', [stats.bestStreak])} />
          <Stat label="Antrenman" value={`${stats.workouts}`} color={colors.accentBright} />
        </Row>
        {stats.streak > 0 && (
          <PressScale onPress={() => router.push({ pathname: '/share', params: { kind: 'streak' } })} style={{ marginTop: spacing.sm }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentBright, textAlign: 'center' }}>
              {tx('🔥 {0} günlük serini paylaş', [stats.streak])}
            </Text>
          </PressScale>
        )}
        <PressScale onPress={() => (freezesLeft == null ? router.push('/plans') : undefined)} style={{ marginTop: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {freezesLeft == null
              ? tx('🧊 Seri dondurma Pro\'da: kayıt girmediğin gün serin bozulmaz')
              : tx('🧊 Bu ay {0} seri dondurma hakkın var', [freezesLeft])}
          </Text>
        </PressScale>
      </Reveal>

      {/* Beslenme: kalori ve protein tek kartta, üstten seçilir. */}
      <Reveal index={3}>
        <Card>
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Segmented
                options={[
                  { value: 'kcal', label: 'Kalori' },
                  { value: 'protein', label: 'Protein' },
                ]}
                value={metric}
                onChange={setMetric}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Segmented
                options={[
                  { value: '7', label: '7 gün' },
                  { value: '30', label: '30 gün' },
                ]}
                value={range}
                onChange={(v) => (v === '30' && !full ? router.push('/plans') : setRange(v))}
              />
            </View>
          </Row>
          <Mono style={{ color: colors.textMuted }}>
            {metric === 'kcal'
              ? tx('Ort. {0} · hedef {1}', [avgKcal, goals.kcal])
              : tx('Ort. {0} g · hedef {1} g', [avgProtein, goals.protein])}
            {!full ? tx(' · 30 gün Pro ile') : ''}
          </Mono>
          {metric === 'kcal' ? (
            <BarChart values={days.map((d) => d.totals.kcal)} labels={labels} goal={goals.kcal} unit="kcal" />
          ) : (
            <BarChart values={days.map((d) => d.totals.protein)} labels={labels} goal={goals.protein} unit="g" color={colors.protein} />
          )}
        </Card>
      </Reveal>

      {/* Antrenman: haftalık sayı ya da kas grubu başına set. */}
      <Reveal index={4}>
        <Card>
          <Segmented
            options={[
              { value: 'weeks', label: 'Son 8 hafta' },
              { value: 'muscles', label: 'Kas başına set' },
            ]}
            value={trainView}
            onChange={setTrainView}
          />
          {trainView === 'weeks' ? (
            <BarChart values={weekly.map((w) => w.count)} labels={weekly.map((w) => w.label)} unit="antrenman" color={colors.accentBright} height={120} />
          ) : (
            <>
              <BodyMap heat={volume} height={200} />
              {byGroup.map(({ g, sets }) => (
                <GroupRow key={g} g={g} sets={sets} max={maxGroup} />
              ))}
              <Body muted style={{ fontSize: 12 }}>
                Son 7 gün. Kas grubu başına haftada 10-20 set çoğu kişi için iyi bir aralık.
              </Body>
            </>
          )}
        </Card>
      </Reveal>

      <Reveal index={7}>
        <Group title="Daha fazla">
          <LinkRow icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} label="Haftalık özet" href="/week" />
          <LinkRow icon={{ ios: 'rosette', android: 'military_tech', web: 'military_tech' }} label="Rozetler" sub={`${Object.keys(unlocked).length}/${BADGES.length}`} href="/badges" />
          <LinkRow icon={{ ios: 'photo.on.rectangle', android: 'compare', web: 'compare' }} label="Önce / sonra" locked={!hasFeature(tier, 'before_after')} href="/compare" last />
        </Group>
      </Reveal>

      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
    </Screen>
  );
}

function GroupRow({ g, sets, max }: { g: MuscleGroup; sets: number; max: number }) {
  const colors = useColors();
  const good = sets >= 10 && sets <= 20;
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.text }}>{g}</Text>
        <Mono style={{ fontSize: 12 }}>{tx('{0} set', [Math.round(sets)])}</Mono>
      </Row>
      <ProgressBar value={sets / max} color={good ? colors.success : colors.accent} height={5} />
    </View>
  );
}
