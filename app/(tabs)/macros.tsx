import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { Text } from '@/components/T';
import { ProfileButton } from '@/components/ProfileButton';

import { MacroLine, WaterTracker } from '@/components/bits';
import { DayStrip } from '@/components/nutrition/DayStrip';
import { EntrySheet } from '@/components/nutrition/EntrySheet';
import { GuestNutrition } from '@/components/nutrition/GuestNutrition';
import { MealsCard } from '@/components/nutrition/MealsCard';
import { WeekNutrition } from '@/components/WeekNutrition';
import { Summary } from '@/components/nutrition/Summary';
import { useWeekLog } from '@/components/nutrition/useWeekLog';
import { FoodSheet } from '@/components/FoodSheet';
import {
  Body,
  Button,
  Card,
  Chip,
  Heading,
  Icon,
  IconBox,
  Input,
  Label,
  Mono,
  PressScale,
  Reveal,
  Ring,
  Row,
  Screen,
  ScreenHeader,
  Segmented,
  Sheet,
} from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { MEAL_ORDER, MEALS, mealForNow, totalOf, useDaily, type EntrySource, type LogEntry, type MealSlot } from '@/lib/daily';
import { searchLocal, type FoodResult } from '@/lib/foodsearch';
import { parseMeal, sumMacros, type Macros } from '@/lib/macros';
import { suggest } from '@/lib/suggest';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { locale, tx } from '@/lib/i18n';
import { useAdaptiveTarget, type Proposal } from '@/lib/adaptive';

const QUICK = ['2 yumurta', '100g yulaf', '150g tavuk göğsü', '200g pilav', '1 muz', '1 ölçek whey', '1 kase mercimek çorbası', '1 lahmacun'];

// Makro hesaplama ücretsiz ama hesap gerektiriyor.
export default function MacrosScreen() {
  const { session, loading } = useAuth();
  if (loading) return <Screen>{null}</Screen>;
  return session ? <MacroCalculator /> : <GuestNutrition />;
}

const MEAL_OPTIONS = MEAL_ORDER.map((m) => ({ value: m, label: MEALS[m].label }));

function MacroCalculator() {
  const colors = useColors();
  const styles = useStyles();
  const { tier } = useAuth();
  const [text, setText] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  // Ana sayfadaki "Sıradaki" kartı hangi öğün için açtıysa o seçili gelir.
  const params = useLocalSearchParams<{ meal?: MealSlot }>();
  const [meal, setMeal] = useState<MealSlot>(params.meal ?? mealForNow());
  // Seçili gün; null = bugün (gece yarısı geçince de bugünde kalır).
  const [picked_day, setPickedDay] = useState<string | null>(null);
  useEffect(() => {
    if (!params.meal) return;
    setMeal(params.meal);
    setPickedDay(null);
  }, [params.meal]);
  const [shelf, setShelf] = useState<'ideas' | 'recent' | 'favorites' | 'meals'>('ideas');
  const [saving, setSaving] = useState<MealSlot | null>(null);
  const [picked, setPicked] = useState<FoodResult | null>(null);
  const { day: today, entries, goals, add, remove, update, restore, favorites, recent, isFavorite, toggleFavorite, myMeals, saveMeal, removeMeal } = useDaily();
  const week = useWeekLog(today);
  const past = picked_day != null && picked_day !== today;
  const day = past ? picked_day : today;
  const dayEntries = past ? (week.find((d) => d.day === day)?.entries ?? []) : entries;
  const dayTotals = useMemo(() => totalOf(dayEntries), [dayEntries]);
  const previous = week[week.findIndex((d) => d.day === day) - 1]?.entries ?? [];
  const target = past ? day : undefined;
  const [editing, setEditing] = useState<LogEntry | null>(null);
  const [deleted, setDeleted] = useState<{ entry: LogEntry; day?: string } | null>(null);
  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => setDeleted(null), 6000);
    return () => clearTimeout(t);
  }, [deleted]);
  const adaptive = useAdaptiveTarget();
  const lines = useMemo(() => parseMeal(text), [text]);
  const total = useMemo(() => sumMacros(lines), [lines]);
  const known = lines.filter((l) => l.food);
  // Yazılan son parça için veritabanından öneriler: dokununca gramıyla eklenir.
  const fragment = text.split(/\n|,(?!\d)|\+|\bve\b/i).pop()?.trim() ?? '';
  const query = fragment.replace(/^[\d.,]+\s*(g|gr|gram|ml|kg|adet)?\s*/i, '');
  const suggestions = useMemo(() => (query.length >= 2 ? searchLocal(query, 4) : []), [query]);
  const ideas = useMemo(
    () => suggest({ kcal: goals.kcal - dayTotals.kcal, protein: goals.protein - dayTotals.protein, carb: goals.carb - dayTotals.carb, fat: goals.fat - dayTotals.fat }, meal, [...favorites, ...recent], tx),
    [goals, dayTotals, meal, favorites, recent],
  );
  const tab = shelf === 'ideas' && (ideas.length === 0 || past) ? 'recent' : shelf;
  const shelfItems = tab === 'ideas' ? ideas : tab === 'recent' ? recent : tab === 'favorites' ? favorites : [];
  const [kcalOpen, setKcalOpen] = useState(false);

  const log = (t: string, macros: Macros, slot: MealSlot, source: EntrySource) => add(t, macros, { meal: slot, source, day: target });

  // Tanınanlar günlüğe gider; tanınmayanlar kutuda kalır, sessizce kaybolmaz.
  function submit() {
    const unknown = lines.filter((l) => !l.food).map((l) => l.input);
    log(lines.filter((l) => l.food).map((l) => l.input).join(', '), total, meal, 'text');
    setText(unknown.join(', '));
  }

  // Önceki günün tamamı, aynı öğünlere; kopyalandıktan sonra düğme kaybolur.
  const [copied, setCopied] = useState<string | null>(null);
  function copyPrevious() {
    previous.forEach((e) => add(e.text, e.macros, { meal: e.meal, source: e.source, day: target }));
    setCopied(day);
  }

  function addQuick(q: string) {
    setText((t) => (t.trim() ? `${t.trim().replace(/,$/, '')}, ${q}` : q));
  }

  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader
          title="Beslenme"
          right={
            <Row gap={spacing.sm}>
              <PressScale onPress={() => router.push('/goals')} style={styles.goalBtn}>
                <Icon name={{ ios: 'target', android: 'my_location', web: 'my_location' }} size={16} color={colors.accentBright} />
                <Text style={styles.goalBtnText}>Hedef</Text>
              </PressScale>
              <ProfileButton />
            </Row>
          }
        />
      </Reveal>

      <DayStrip days={week} selected={day} goal={goals.kcal} onSelect={(d) => setPickedDay(d === today ? null : d)} />
      {past && (
        <PressScale onPress={() => setPickedDay(null)} style={styles.pastBar}>
          <Text style={styles.pastText}>
            {tx('{0} günlüğüne ekliyorsun', [new Date(`${day}T12:00:00`).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })])}
          </Text>
          <Text style={styles.link}>Bugüne dön</Text>
        </PressScale>
      )}

      {adaptive.proposal && !past && <TargetUpdate {...adaptive} proposal={adaptive.proposal} />}

      <Reveal index={1}>
        <Summary totals={dayTotals} goals={goals} past={past} />
      </Reveal>

      {/* Tek giriş kutusu: yazınca hem hesaplar hem veritabanında arar; yanında barkod */}
      <Reveal index={2}>
        <View style={[styles.composer, composerFocused && styles.composerFocused]}>
          <Row gap={spacing.sm}>
            <IconBox name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} color={colors.accentBright} bg={colors.accentSoft} size={30} />
            <Text style={styles.composerTitle}>Ne yedin?</Text>
          </Row>
          <Segmented options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={tx('ör. 3 yumurta, 1 dilim ekmek')}
            placeholderTextColor={colors.textDim}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            style={styles.composerInput}
          />
          <Row style={styles.composerFoot}>
            <Text style={styles.composerHint} numberOfLines={2}>
              200 g, 2 dilim, 1 tabak, 1 avuç yazabilirsin
            </Text>
            <PressScale accessibilityLabel="Barkod okut" onPress={() => router.push({ pathname: '/food/scan', params: { meal, day: target } })} style={styles.scanBtn}>
              <Icon name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }} size={16} color={colors.text} />
              <Text style={styles.scanText}>Barkod</Text>
            </PressScale>
          </Row>
        </View>
      </Reveal>

      {text.trim().length === 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {previous.length > 0 && copied !== day && (
            <Chip label={tx(past ? 'Önceki günü kopyala ({0})' : 'Dünü kopyala ({0})', [previous.length])} onPress={copyPrevious} />
          )}
          {QUICK.map((q) => (
            <Chip key={q} label={`+ ${tx(q)}`} onPress={() => addQuick(tx(q))} />
          ))}
        </ScrollView>
      )}

      {text.trim().length > 0 && (
        <View style={{ gap: spacing.xs }}>
          {suggestions.map((f) => (
            <PressScale key={f.id} onPress={() => setPicked(f)} style={styles.suggestion}>
              <Icon name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={15} color={colors.textMuted} />
              <Text style={styles.suggestionName} numberOfLines={1}>
                {f.name}
              </Text>
              <Mono style={{ fontSize: 12, color: colors.textMuted }}>{tx('{0} kcal/100g', [f.per100g.kcal])}</Mono>
              <Icon name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }} size={20} color={colors.accentBright} />
            </PressScale>
          ))}
          {query.length >= 3 && (
            <PressScale onPress={() => router.push({ pathname: '/food/search', params: { q: query, meal, day: target } })}>
              <Text style={[styles.link, { paddingVertical: 4 }]}>{tx('Paketli ürünlerde "{0}" ara →', [query])}</Text>
            </PressScale>
          )}
        </View>
      )}

      {text.trim().length > 0 && (
        <Reveal index={0}>
          <Card>
            <Row gap={spacing.lg}>
              <Ring value={total.kcal / goals.kcal} size={92} stroke={9}>
                <Text style={styles.ringKcal}>{total.kcal}</Text>
                <Label>kcal</Label>
              </Ring>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <Heading style={{ fontSize: 20 }}>{tx('{0} için', [tx(MEALS[meal].label)])}</Heading>
                <Body muted style={{ fontSize: 13 }}>
                  {known.length
                    ? tx('{0} yiyecek · günlük hedefin %{1}\'i', [known.length, Math.round((total.kcal / goals.kcal) * 100)])
                    : 'Tanıdığım bir yiyecek yaz ya da Ara ile seç'}
                </Body>
                <View style={styles.split}>
                  <View style={{ flex: total.protein * 4 || 0.001, backgroundColor: colors.protein }} />
                  <View style={{ flex: total.carb * 4 || 0.001, backgroundColor: colors.carb }} />
                  <View style={{ flex: total.fat * 9 || 0.001, backgroundColor: colors.fat }} />
                </View>
              </View>
            </Row>
            {lines.map((l, i) => (
              <Row key={`${l.input}-${i}`} style={styles.line}>
                {l.food ? (
                  <>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineName}>{l.food.name}</Text>
                      <MacroLine p={l.macros.protein} c={l.macros.carb} f={l.macros.fat} />
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Mono>{tx('{0} kcal', [l.macros.kcal])}</Mono>
                      <Mono style={{ color: colors.textDim, fontSize: 12 }}>
                        {l.unitName ? tx('{0} {1} · {2} g', [(l.grams / l.unitGrams!).toLocaleString(locale()), tx(l.unitName), Math.round(l.grams)]) : `${Math.round(l.grams)} g`}
                      </Mono>
                    </View>
                  </>
                ) : (
                  <>
                    <Icon name={{ ios: 'questionmark.circle', android: 'help', web: 'help' }} size={16} color={colors.danger} />
                    <Body style={{ flex: 1 }}>{l.input}</Body>
                    <PressScale onPress={() => router.push({ pathname: '/food/search', params: { q: l.input, meal, day: target } })}>
                      <Text style={[styles.link, { color: colors.danger }]}>Ara →</Text>
                    </PressScale>
                  </>
                )}
              </Row>
            ))}
            <Button title="Günlüğe ekle" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={submit} disabled={!known.length} />
          </Card>
        </Reveal>
      )}

      {/* Tek dokunuşla ekleme: kalana uyanlar, son yenenler, favoriler, kayıtlı öğünler */}
      {text.trim().length === 0 && (
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {ideas.length > 0 && !past && <Chip label="Sana uyar" active={tab === 'ideas'} onPress={() => setShelf('ideas')} />}
            <Chip label="Son yenenler" active={tab === 'recent'} onPress={() => setShelf('recent')} />
            <Chip label={tx('Favoriler{0}', [favorites.length ? ` · ${favorites.length}` : ''])} active={tab === 'favorites'} onPress={() => setShelf('favorites')} />
            <Chip label="Öğünlerim" active={tab === 'meals'} onPress={() => setShelf('meals')} />
            <Chip label="Sadece kalori" onPress={() => setKcalOpen(true)} />
          </ScrollView>
          {tab === 'meals'
            ? myMeals.slice(0, 8).map((m) => {
                const t = totalOf(m.items);
                return (
                  <ShelfRow key={m.id} name={m.name} macros={t} onAdd={() => m.items.forEach((i) => log(i.text, i.macros, meal, 'favorite'))} onRemove={() => removeMeal(m.id)} />
                );
              })
            : shelfItems.slice(0, tab === 'ideas' ? 3 : 5).map((s) => <ShelfRow key={s.text} name={s.text} macros={s.macros} onAdd={() => log(s.text, s.macros, meal, 'favorite')} />)}
          {tab === 'meals' && myMeals.length === 0 && (
            <Body muted style={{ fontSize: 13 }}>
              Günlükte iki ya da daha fazla yiyeceği olan bir öğünün altındaki "Öğünü kaydet"e dokun, burada tek dokunuşla eklensin.
            </Body>
          )}
          {tab !== 'meals' && shelfItems.length === 0 && (
            <Body muted style={{ fontSize: 13 }}>
              {tab === 'favorites' ? 'Günlükteki bir kayda dokunup favorilere ekle, burada dursun.' : 'Eklediklerin burada birikir, sonra tek dokunuşla tekrar eklersin.'}
            </Body>
          )}
        </Card>
      )}

      {deleted && (
        <PressScale
          onPress={() => {
            restore(deleted.entry, deleted.day);
            setDeleted(null);
          }}
          style={styles.pastBar}>
          <Text style={styles.pastText}>Kayıt silindi</Text>
          <Text style={styles.link}>Geri al</Text>
        </PressScale>
      )}
      <MealsCard
        entries={dayEntries}
        previous={previous}
        onAdd={(slot) => {
          setMeal(slot);
          router.push({ pathname: '/food/search', params: { meal: slot, day: target } });
        }}
        onRepeat={(items) => items.forEach((e) => add(e.text, e.macros, { meal: e.meal, source: e.source, day: target }))}
        onOpen={setEditing}
        onSave={setSaving}
      />
      <WeekNutrition />
      <EntrySheet
        entry={editing}
        favorite={!!editing && isFavorite(editing.text)}
        onClose={() => setEditing(null)}
        onFavorite={() => editing && toggleFavorite(editing.text, editing.macros)}
        onSave={(patch) => {
          if (editing) update(editing.id, patch, target);
          setEditing(null);
        }}
        onDelete={() => {
          if (!editing) return;
          remove(editing.id, target);
          setDeleted({ entry: editing, day: target });
          setEditing(null);
        }}
      />
      <SaveMealSheet
        slot={saving}
        onClose={() => setSaving(null)}
        onSave={(name) => {
          if (!saving) return;
          saveMeal(
            name,
            dayEntries.filter((e) => (e.meal ?? 'snack') === saving).map((e) => ({ id: e.id, text: e.text, macros: e.macros })),
          );
          setSaving(null);
          setShelf('meals');
        }}
      />

      {!past && (
        <Card>
          <WaterTracker />
        </Card>
      )}

      <Reveal index={3}>
        <PressScale onPress={() => router.push('/meal-plan')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <IconBox name={{ ios: 'list.bullet.rectangle.fill', android: 'menu_book', web: 'menu_book' }} color={colors.accentBright} bg={colors.accentSoft} />
            <View style={{ flex: 1 }}>
              <Heading style={{ fontSize: 18 }}>Haftalık yemek planı</Heading>
              <Body muted style={{ fontSize: 13 }}>
                Hedefine göre menü ve alışveriş listesi.
              </Body>
            </View>
            {hasFeature(tier, 'meal_plans') ? (
              <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} color={colors.textMuted} />
            ) : (
              <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={colors.textMuted} />
            )}
          </Card>
        </PressScale>
      </Reveal>
      <FoodSheet food={picked} meal={meal} source="search" day={target} onClose={() => setPicked(null)} onAdded={() => setText('')} />
      <KcalSheet visible={kcalOpen} onClose={() => setKcalOpen(false)} onAdd={(kcal, name) => log(name || tx('{0} kcal', [kcal]), { kcal, protein: 0, carb: 0, fat: 0 }, meal, 'text')} />
    </Screen>
  );
}

// Tek dokunuşla eklenen satır: ad, kalori ve protein; uzun makro dökümü yok.
function ShelfRow({ name, macros, onAdd, onRemove }: { name: string; macros: Macros; onAdd: () => void; onRemove?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Row gap={spacing.sm} style={{ minHeight: 40 }}>
      {onRemove && (
        <PressScale accessibilityLabel="Sil" onPress={onRemove} style={{ padding: 4 }}>
          <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={14} color={colors.textDim} />
        </PressScale>
      )}
      <View style={{ flex: 1 }}>
        <Text raw numberOfLines={1} style={styles.itemName}>
          {name}
        </Text>
        <Text style={styles.itemSub}>{tx('{0} kcal · {1} g protein', [Math.round(macros.kcal), Math.round(macros.protein)])}</Text>
      </View>
      <PressScale accessibilityLabel="Ekle" onPress={onAdd} style={styles.addBtn}>
        <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.primaryText} />
      </PressScale>
    </Row>
  );
}

const MEAL_NAME: Record<MealSlot, string> = { breakfast: 'Kahvaltım', lunch: 'Öğle yemeğim', dinner: 'Akşam yemeğim', snack: 'Ara öğünüm' };

function SaveMealSheet({ slot, onClose, onSave }: { slot: MealSlot | null; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (slot) setName(tx(MEAL_NAME[slot]));
  }, [slot]);
  return (
    <Sheet visible={slot != null} onClose={onClose} title="Öğünü kaydet">
      <Body muted style={{ fontSize: 14 }}>
        Bu öğündeki yiyecekler tek isim altında kaydedilir. Sonra tek dokunuşla hepsini eklersin.
      </Body>
      <Input value={name} onChangeText={setName} placeholder="ör. Antrenman sonrası" maxLength={40} />
      <Button title="Kaydet" disabled={!name.trim()} onPress={() => onSave(name.trim())} />
    </Sheet>
  );
}

// Haftalık hedef güncellemesi: son 2 haftanın kalorisi ve kilo trendinden yeni hedef önerisi.
function TargetUpdate({ proposal, apply, skip }: { proposal: Proposal; apply: () => void; skip: () => void }) {
  const colors = useColors();
  const n = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
  const change =
    Math.abs(proposal.rate) < 0.1
      ? tx('kilon sabit kaldı')
      : tx(proposal.rate < 0 ? 'haftada {0} kg verdin' : 'haftada {0} kg aldın', [n(Math.abs(proposal.rate))]);
  return (
    <Card style={{ borderColor: colors.accent }}>
      <Row gap={spacing.sm}>
        <Icon name={{ ios: 'arrow.triangle.2.circlepath', android: 'autorenew', web: 'autorenew' }} size={18} color={colors.accentBright} />
        <Heading style={{ fontSize: 18, flex: 1 }}>Haftalık hedef güncellemesi</Heading>
      </Row>
      <Body muted style={{ fontSize: 14 }}>
        {tx('Son 2 haftada günde ortalama {0} kcal yedin ve {1}.', [n(proposal.avgKcal), change])}
      </Body>
      <Text raw style={{ fontFamily: fonts.mono, fontSize: 20, color: colors.text }}>
        {`${n(proposal.from)} → ${n(proposal.to)} kcal`}
      </Text>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title="Güncelle" onPress={apply} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Bu hafta değil" variant="outline" onPress={skip} />
        </View>
      </Row>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  pastBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  pastText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  itemSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  ringKcal: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  goalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
  },
  goalBtnText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  split: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 4, marginTop: spacing.xs },
  line: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  lineName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, marginBottom: 4 },
  itemName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composer: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  composerFocused: { borderColor: colors.accent },
  composerTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  composerInput: {
    minHeight: 56,
    paddingVertical: spacing.xs,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
  },
  composerFoot: {
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerHint: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scanText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionName: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
}));

// Sadece kalori girerek hızlı ekleme: makrosu bilinmeyen bir yemek için (ör. dışarıda yenen bir tabak).
function KcalSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (kcal: number, name: string) => void }) {
  const [kcal, setKcal] = useState('');
  const [name, setName] = useState('');
  const value = Math.round(Number(kcal.replace(',', '.')));
  const valid = value > 0 && value <= 5000;
  return (
    <Sheet visible={visible} onClose={onClose} title="Sadece kalori ekle">
      <Input value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="Kalori, ör. 450" accessibilityLabel={tx('Kalori')} />
      <Input value={name} onChangeText={setName} placeholder="Ne yedin? (isteğe bağlı)" />
      <Button
        title="Ekle"
        disabled={!valid}
        onPress={() => {
          onAdd(value, name.trim());
          setKcal('');
          setName('');
          onClose();
        }}
      />
    </Sheet>
  );
}
