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
import { Body, Button, Card, EmptyState, Icon, Label, PressScale, ProgressBar, Reveal, Row, Screen, ScreenHeader, Segmented, type IconName } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { loadHistory, useDaily, type DaySummary } from '@/lib/daily';
import { exerciseById, GROUPS, MUSCLES, type Muscle, type MuscleGroup } from '@/lib/exercises';
import { locale, tx } from '@/lib/i18n';
import { BADGES, useProgress } from '@/lib/progress';
import { activityGrid, goalProgress, paceInsight, proteinInsight, recentRecords, strengthInsight, weeklyCounts, weekSummary } from '@/lib/progressSummary';
import { setText } from '@/lib/setFormat';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { weeklyRate, weightTrend } from '@/lib/weight';
import { bestSets } from '@/lib/workoutMath';
import { sessionVolume, useWorkouts } from '@/lib/workouts';

const DAY_LETTERS = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];
const WEEK_LETTERS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

export default function ProgressScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { session, tier } = useAuth();
  const { goals, body, entries } = useDaily();
  const { stats, unlocked, freezesLeft, activity } = useProgress();
  const { history, weeklySets, records } = useWorkouts();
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

  const n0 = (v: number) => Math.round(v).toLocaleString(locale());
  const n1 = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
  const shortDate = (d: Date) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });

  // Beslenme grafiği: seçili aralık. Ortalama sadece kayıt girilen günlerden.
  const labels = days.map((d) => (n === 7 ? DAY_LETTERS[d.date.getDay()] : String(d.date.getDate())));
  const titles = days.map((d) => d.date.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'short' }));
  const logged = days.filter((d) => d.count > 0);
  const avg = (f: (d: DaySummary) => number, list: DaySummary[]) => (list.length ? Math.round(list.reduce((a, d) => a + f(d), 0) / list.length) : 0);
  const avgKcal = avg((d) => d.totals.kcal, logged);
  const avgProtein = avg((d) => d.totals.protein, logged);
  const last7 = days.slice(-7).filter((d) => d.count > 0);

  // Kilo: trend (7 günlük ortalama), haftalık hız ve hedefe ilerleme.
  const shownWeights = weights.slice(-(full ? 30 : 7));
  const rate = weeklyRate(weights);
  const trend = weightTrend(weights);
  const current = trend[trend.length - 1];
  const lastWeight = weights[weights.length - 1];
  const target = body?.targetKg;
  const startKg = weights[0]?.kg ?? body?.weightKg;
  const goal = target != null && current != null && startKg != null ? goalProgress(startKg, current, target, rate) : null;
  const towardGoal = rate != null && target != null && current != null && Math.sign(rate) === Math.sign(target - current);

  const week = useMemo(() => weekSummary(history.map((s) => ({ startedAt: s.startedAt, volume: s.volume ?? sessionVolume(s) }))), [history]);
  const grid = useMemo(() => activityGrid(activity), [activity]);
  const prs = useMemo(() => recentRecords(records, 3), [records]);

  // Son 8 haftanın antrenman sayısı.
  const weekly = useMemo(
    () =>
      weeklyCounts(history.map((s) => s.startedAt), 8).map((count, i) => {
        const back = 7 - i;
        return { label: back === 0 ? tx('Bu') : `-${back}`, title: back === 0 ? tx('Bu hafta') : tx('{0} hafta önce', [back]), count };
      }),
    [history],
  );

  const volume = useMemo(() => weeklySets(), [weeklySets]);
  const byGroup = GROUPS.map((g) => ({
    g,
    sets: (Object.entries(volume) as [Muscle, number][]).filter(([m]) => MUSCLES[m].group === g).reduce((a, [, v]) => a + v, 0),
  }));
  const lowGroup = byGroup.reduce((a, b) => (b.sets < a.sets ? b : a));

  // Özet: grafiklerin ne söylediği, en fazla üç cümle.
  const pace = useMemo(() => paceInsight(history.map((s) => s.startedAt)), [history]);
  const strength = useMemo(
    () =>
      strengthInsight(
        history.flatMap((s) => s.exercises.map((e) => ({ exerciseId: e.exerciseId, at: s.startedAt, e1rm: bestSets(e.sets)?.bestE ?? 0 }))),
      ),
    [history],
  );
  const protein = proteinInsight(days.slice(-7).map((d) => d.totals.protein), goals.protein);
  const insights: { icon: IconName; color: string; text: string }[] = [];
  if (strength)
    insights.push({
      icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
      color: colors.gold,
      text: tx('{0} güçleniyor: tahmini 1RM {1} haftada {2} kg → {3} kg.', [exerciseById(strength.exerciseId)?.trName ?? '', strength.weeks, n0(strength.from), n0(strength.to)]),
    });
  if (pace)
    insights.push({
      icon: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
      color: colors.accentBright,
      text:
        pace.before == null
          ? tx('Son 4 haftada ortalama haftada {0} antrenman yaptın.', [n1(pace.perWeek)])
          : pace.perWeek > pace.before
            ? tx('Tempon artıyor: haftada {0} antrenman, önceki 4 haftada {1} idi.', [n1(pace.perWeek), n1(pace.before)])
            : pace.perWeek < pace.before
              ? tx('Haftada {0} antrenman yapıyorsun, önceki 4 haftada {1} idi.', [n1(pace.perWeek), n1(pace.before)])
              : tx('Tempon sabit: haftada {0} antrenman.', [n1(pace.perWeek)]),
    });
  if (protein)
    insights.push({
      icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
      color: colors.protein,
      text:
        protein.hit === protein.logged
          ? tx('Protein hedefini kayıtlı {0} günün hepsinde tuttun.', [protein.logged])
          : protein.gap > 0
            ? tx('Protein hedefi {0} günün {1} gününde tuttu, ortalama {2} g eksik kalıyor.', [protein.logged, protein.hit, protein.gap])
            : tx('Protein hedefi {0} günün {1} gününde tuttu.', [protein.logged, protein.hit]),
    });

  const maxGroup = Math.max(10, ...byGroup.map((x) => x.sets));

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

  const goalLine = !goal
    ? null
    : goal.done
      ? tx('Hedef kilona ulaştın.')
      : goal.weeks != null
        ? tx('{0} kg kaldı · bu hızla yaklaşık {1} hafta ({2})', [
            n1(goal.leftKg),
            goal.weeks,
            new Date(Date.now() + goal.weeks * 7 * 86400000).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }),
          ])
        : rate != null && !towardGoal
          ? tx('{0} kg kaldı · son 3 haftada kilon hedefin tersine gidiyor', [n1(goal.leftKg)])
          : tx('{0} kg kaldı · tahmin için 1 haftada en az 3 tartı gerekiyor', [n1(goal.leftKg)]);

  return (
    <Screen>
      {header}

      {insights.length > 0 && (
        <Reveal index={1}>
          <Card>
            <Label>Kısaca</Label>
            {insights.map((x) => (
              <Row key={x.text} gap={spacing.sm} style={{ alignItems: 'flex-start' }}>
                <Icon name={x.icon} size={17} color={x.color} />
                <Text raw style={styles.insight}>{x.text}</Text>
              </Row>
            ))}
          </Card>
        </Reveal>
      )}

      {/* Kilo ve hedef: büyük sayı 7 günlük ortalama; hedef varsa başlangıç → şimdi → hedef. */}
      <Reveal index={1}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Kilo</Label>
            {rate != null && (
              <View style={[styles.chip, { backgroundColor: (towardGoal || target == null ? colors.success : colors.textMuted) + '1F' }]}>
                <Text raw style={[styles.chipText, { color: towardGoal || target == null ? colors.success : colors.textMuted }]}>
                  {Math.abs(rate) < 0.1 ? tx('Sabit') : tx('Haftada {0} kg', [`${rate < 0 ? '−' : '+'}${n1(Math.abs(rate))}`])}
                </Text>
              </View>
            )}
          </Row>
          {current != null ? (
            <View style={{ gap: 2 }}>
              <Text raw style={styles.big}>{`${n1(current)} kg`}</Text>
              <Body muted raw style={{ fontSize: 13 }}>
                {tx('7 günlük ortalama · son tartı {0} kg, {1}', [n1(lastWeight.kg), shortDate(new Date(`${lastWeight.day}T12:00:00`))])}
              </Body>
            </View>
          ) : (
            <Body muted style={{ fontSize: 14 }}>Henüz tartı yok. İlk kilonu gir, değişimini buradan izle.</Body>
          )}

          {goal && target != null && startKg != null && (
            <View style={styles.goal}>
              <Row style={{ justifyContent: 'space-between' }}>
                <GoalPoint label="Başlangıç" value={`${n1(startKg)} kg`} />
                <GoalPoint label="Şimdi" value={`${n1(current!)} kg`} align="center" />
                <GoalPoint label="Hedef" value={`${n1(target)} kg`} align="flex-end" />
              </Row>
              <ProgressBar value={goal.pct} color={goal.done ? colors.success : colors.accent} height={8} />
              <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
                <Body raw style={{ flex: 1, fontSize: 13 }}>{goalLine}</Body>
                <Text raw style={[styles.pct, { color: goal.done ? colors.success : colors.accentBright }]}>{tx('%{0}', [Math.round(goal.pct * 100)])}</Text>
              </Row>
            </View>
          )}

          {shownWeights.length >= 3 ? (
            <LineChart
              values={shownWeights.map((w) => w.kg)}
              trend={trend.slice(-shownWeights.length)}
              labels={shownWeights.map((w) => shortDate(new Date(`${w.day}T12:00:00`)))}
              unit="kg"
            />
          ) : (
            weights.length > 0 && (
              <Body muted raw style={{ fontSize: 13 }}>
                {tx('Grafik en az 3 tartıdan sonra çıkar ({0}/3). Her sabah aynı saatte tartılmak en doğru sonucu verir.', [weights.length])}
              </Body>
            )
          )}
          <Row gap={spacing.sm}>
            <View style={{ flex: 1 }}>
              <Button title="Kilo gir" onPress={() => setWeightOpen(true)} />
            </View>
            {target == null && (
              <View style={{ flex: 1 }}>
                <Button title="Hedef kilo" variant="outline" onPress={() => router.push('/goals')} />
              </View>
            )}
          </Row>
        </Card>
      </Reveal>

      {/* Bu hafta: Pazartesiden bugüne antrenman, hacim ve beslenme ortalaması. */}
      <Reveal index={2}>
        <Card>
          <Label>Bu hafta</Label>
          <Row gap={spacing.sm}>
            <MiniStat label="Antrenman" value={String(week.workouts)} note={tx('geçen hafta {0}', [week.lastWorkouts])} />
            <MiniStat
              label="Hacim"
              value={week.volume ? tx('{0} t', [n1(week.volume / 1000)]) : '0'}
              note={week.lastVolume ? tx('geçen hafta {0} t', [n1(week.lastVolume / 1000)]) : tx('kg × tekrar toplamı')}
            />
          </Row>
          <Row gap={spacing.sm}>
            <MiniStat
              label="Kalori ort."
              value={last7.length ? `${n0(avg((d) => d.totals.kcal, last7))}` : '—'}
              note={tx('hedef {0} kcal', [n0(goals.kcal)])}
              tint={colors.accentBright}
            />
            <MiniStat
              label="Protein ort."
              value={last7.length ? `${n0(avg((d) => d.totals.protein, last7))} g` : '—'}
              note={tx('hedef {0} g', [n0(goals.protein)])}
              tint={colors.protein}
            />
          </Row>
          {last7.length > 0 && (
            <Body muted raw style={{ fontSize: 12 }}>
              {tx('Beslenme ortalaması son 7 günde kayıt girdiğin {0} günden.', [last7.length])}
            </Body>
          )}
        </Card>
      </Reveal>

      {/* Seri takvimi: son 5 hafta, satır = hafta. */}
      <Reveal index={3}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Seri</Label>
            <Body muted raw style={{ fontSize: 13 }}>{tx('En iyi {0} gün', [stats.bestStreak])}</Body>
          </Row>
          <Row gap={spacing.sm} style={{ alignItems: 'baseline' }}>
            <Text raw style={styles.big}>{tx('{0} gün', [stats.streak])}</Text>
            <Body muted style={{ fontSize: 13 }}>{stats.streak > 0 ? 'üst üste kayıt' : 'Bugün bir kayıt gir, seri başlasın'}</Body>
          </Row>
          <View style={{ gap: 6 }}>
            <Row gap={6}>
              {WEEK_LETTERS.map((l) => (
                <Text key={l} style={styles.calHead}>{l}</Text>
              ))}
            </Row>
            {grid.map((row, i) => (
              <Row key={i} gap={6}>
                {row.map((c) => (
                  <View
                    key={c.day}
                    style={[
                      styles.cell,
                      { backgroundColor: c.future ? 'transparent' : c.level === 2 ? colors.accent : c.level === 1 ? colors.accent + '55' : colors.surfaceHigh },
                      c.future && { borderWidth: 1, borderColor: colors.border },
                    ]}
                  />
                ))}
              </Row>
            ))}
            <Row gap={spacing.md}>
              <Legend color={colors.accent} label="Antrenman" />
              <Legend color={colors.accent + '55'} label="Öğün girildi" />
              <Legend color={colors.surfaceHigh} label="Kayıt yok" />
            </Row>
          </View>
          <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
            <PressScale onPress={() => (freezesLeft == null ? router.push('/plans') : undefined)} style={{ flex: 1 }}>
              <Body muted raw style={{ fontSize: 12 }}>
                {freezesLeft == null ? tx('Seri dondurma Pro\'da: kayıt girmediğin gün serin bozulmaz.') : tx('Bu ay {0} seri dondurma hakkın var.', [freezesLeft])}
              </Body>
            </PressScale>
            {stats.streak > 0 && (
              <PressScale onPress={() => router.push({ pathname: '/share', params: { kind: 'streak' } })}>
                <Text style={styles.link}>Paylaş</Text>
              </PressScale>
            )}
          </Row>
        </Card>
      </Reveal>

      {/* Beslenme: kalori ve protein tek kartta, üstten seçilir. */}
      <Reveal index={4}>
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
          <Row gap={spacing.sm}>
            <MiniStat
              label="Ortalama"
              value={logged.length ? (metric === 'kcal' ? `${n0(avgKcal)} kcal` : `${n0(avgProtein)} g`) : '—'}
              note={tx('{0}/{1} gün kayıtlı', [logged.length, days.length || n])}
            />
            <MiniStat label="Hedef" value={metric === 'kcal' ? `${n0(goals.kcal)} kcal` : `${n0(goals.protein)} g`} note={tx('kesikli çizgi')} />
          </Row>
          {metric === 'kcal' ? (
            <BarChart values={days.map((d) => d.totals.kcal)} labels={labels} titles={titles} emptyLabel="Kayıt yok" goal={goals.kcal} unit="kcal" />
          ) : (
            <BarChart values={days.map((d) => d.totals.protein)} labels={labels} titles={titles} emptyLabel="Kayıt yok" goal={goals.protein} unit="g" color={colors.protein} />
          )}
          {!full && <Body muted style={{ fontSize: 12 }}>30 günlük geçmiş Pro ile açılır.</Body>}
        </Card>
      </Reveal>

      {/* Son rekorlar: her hareketin en iyi seti, en yenisi üstte. */}
      <Reveal index={5}>
        <Card>
          <Label>Son rekorlar</Label>
          {prs.length ? (
            prs.map((r, i) => {
              const ex = exerciseById(r.exerciseId);
              return (
                <PressScale
                  key={r.exerciseId}
                  onPress={() => ex && router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}
                  style={[styles.prRow, i > 0 && styles.prLine]}>
                  <View style={[styles.prIcon, { backgroundColor: colors.gold + '1F' }]}>
                    <Icon name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} size={15} color={colors.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.prName}>{ex ? ex.trName : r.exerciseId}</Text>
                    <Body muted raw style={{ fontSize: 12 }}>{shortDate(new Date(r.at))}</Body>
                  </View>
                  <Text raw style={styles.prValue}>{setText(r.exerciseId, r.kg, r.reps)}</Text>
                </PressScale>
              );
            })
          ) : (
            <Body muted style={{ fontSize: 13 }}>Bir harekette en iyi setini geçtiğinde rekorun burada görünür.</Body>
          )}
        </Card>
      </Reveal>

      {/* Antrenman: haftalık sayı ya da kas grubu başına set. */}
      <Reveal index={6}>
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
            <BarChart
              values={weekly.map((w) => w.count)}
              labels={weekly.map((w) => w.label)}
              titles={weekly.map((w) => w.title)}
              unit="antrenman"
              color={colors.accentBright}
              height={120}
            />
          ) : (
            <>
              <BodyMap heat={volume} height={200} />
              {byGroup.map(({ g, sets }) => (
                <GroupRow key={g} g={g} sets={sets} max={maxGroup} />
              ))}
              {lowGroup.sets < 10 && history.length > 0 && (
                <Body raw style={{ fontSize: 14 }}>
                  {tx('En az çalışan bölgen {0}: son 7 günde {1} set.', [tx(lowGroup.g), Math.round(lowGroup.sets)])}
                </Body>
              )}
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
          <LinkRow icon={{ ios: 'ruler', android: 'straighten', web: 'straighten' }} label="Check-in ve ölçüler" locked={!hasFeature(tier, 'checkin')} href="/checkin" />
          <LinkRow icon={{ ios: 'photo.on.rectangle', android: 'compare', web: 'compare' }} label="Önce / sonra" locked={!hasFeature(tier, 'before_after')} href="/compare" last />
        </Group>
      </Reveal>

      <WeightSheet visible={weightOpen} onClose={() => setWeightOpen(false)} />
    </Screen>
  );
}

function GoalPoint({ label, value, align = 'flex-start' }: { label: string; value: string; align?: 'flex-start' | 'center' | 'flex-end' }) {
  const styles = useStyles();
  return (
    <View style={{ alignItems: align, gap: 2 }}>
      <Text style={styles.smallLabel}>{label}</Text>
      <Text raw style={styles.goalValue}>{value}</Text>
    </View>
  );
}

function MiniStat({ label, value, note, tint }: { label: string; value: string; note?: string; tint?: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.mini}>
      <Row gap={6}>
        {tint && <View style={[styles.dot, { backgroundColor: tint }]} />}
        <Text style={styles.smallLabel}>{label}</Text>
      </Row>
      <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.miniValue}>{value}</Text>
      {note && (
        <Text raw numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textDim }}>
          {note}
        </Text>
      )}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const styles = useStyles();
  return (
    <Row gap={6}>
      <View style={[styles.legendBox, { backgroundColor: color }]} />
      <Text style={styles.smallLabel}>{label}</Text>
    </Row>
  );
}

function GroupRow({ g, sets, max }: { g: MuscleGroup; sets: number; max: number }) {
  const colors = useColors();
  const good = sets >= 10 && sets <= 20;
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.text }}>{g}</Text>
        <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted }}>{tx('{0} set', [Math.round(sets)])}</Text>
      </Row>
      <ProgressBar value={sets / max} color={good ? colors.success : colors.accent} height={5} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  big: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.text },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  goal: { gap: 10, padding: spacing.md, borderRadius: 14, backgroundColor: colors.sheen, borderWidth: 1, borderColor: colors.border },
  goalValue: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  pct: { fontFamily: fonts.bodyBold, fontSize: 15 },
  insight: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.text },
  smallLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  mini: { flex: 1, gap: 4, padding: spacing.sm + 2, borderRadius: 14, backgroundColor: colors.sheen, borderWidth: 1, borderColor: colors.border },
  miniValue: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  dot: { width: 6, height: 6, borderRadius: 3 },
  calHead: { flex: 1, textAlign: 'center', fontFamily: fonts.body, fontSize: 11, color: colors.textDim },
  cell: { flex: 1, aspectRatio: 1, maxHeight: 30, borderRadius: 6 },
  legendBox: { width: 10, height: 10, borderRadius: 3 },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 8 },
  prLine: { borderTopWidth: 1, borderTopColor: colors.border },
  prIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  prName: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  prValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
}));
