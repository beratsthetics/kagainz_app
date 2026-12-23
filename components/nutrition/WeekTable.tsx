// Üyenin kendi haftalık öğün tablosu. Üstte haftanın resimli görünümü (sütun gün, satır öğün), altta seçilen günün
// öğünleri. Öğüne dokununca yazılır ya da resimlerden seçilir ve istenen günlere birlikte kaydedilir. Tablo her hafta tekrar eder (lib/weekTable.ts).
import { useMemo, useState } from 'react';
import { Platform, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { FoodRow } from '@/components/AddFoodSheet';
import { MacroLine } from '@/components/bits';
import { Emoji } from '@/components/Emoji';
import { useMealText } from '@/components/nutrition/useMealText';
import { useWeekLog } from '@/components/nutrition/useWeekLog';
import { Text } from '@/components/T';
import { Body, Button, Chip, Icon, PressScale, Row, Sheet, tap, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, useDaily, type MealSlot } from '@/lib/daily';
import { foodArt, mealArt, palette } from '@/lib/foodArt';
import { locale, tx } from '@/lib/i18n';
import { parseMeal, type Macros } from '@/lib/macros';
import { label, type PlanDay } from '@/lib/mealplan';
import { WEEKDAYS } from '@/lib/program';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { completeLast, usuals } from '@/lib/usuals';
import { cellKey, copyDay, dayTotal, fillEmpty, goalGap, todayIndex, writeCells, type WeekTable as Table } from '@/lib/weekTable';

const DAYS = [0, 1, 2, 3, 4, 5, 6];
const WAND: IconName = { ios: 'wand.and.stars', android: 'auto_fix_high', web: 'auto_fix_high' };
const weekday = (d: number) => WEEKDAYS[(d + 1) % 7];
const n = (v: number) => Math.round(v).toLocaleString(locale());

// Öğünün resmi: ana yemek büyük, yanındaki küçük. Yalnız tabloya yazılan metinden çıkar.
export function MealPicture({ art, size }: { art: string[]; size: number }) {
  const [main, side] = art;
  if (!side) return <Emoji char={main} size={size * 0.78} />;
  return (
    <View style={{ width: size, height: size }}>
      <Emoji char={main} size={size * 0.7} />
      <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
        <Emoji char={side} size={size * 0.52} />
      </View>
    </View>
  );
}

export function WeekTable({ plan }: { plan: PlanDay[] }) {
  const styles = useStyles();
  const colors = useColors();
  const { goals, entries, add } = useDaily();
  const [table, setTable] = useStored<Table>('week-meals', {});
  const today = todayIndex();
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<MealSlot | null>(null);
  const [copying, setCopying] = useState(false);
  // Toplu işlemden önceki tablo: "Geri al" ile döner.
  const [undo, setUndo] = useState<{ table: Table; text: string } | null>(null);
  const narrow = useWindowDimensions().width < 350;
  const count = Object.keys(table).length;
  const art = useMemo(() => Object.fromEntries(Object.entries(table).map(([k, m]) => [k, mealArt(m.text)])), [table]);
  const total = dayTotal(table, day);
  const gap = goalGap(total.kcal, goals.kcal);

  function bulk(next: Table, text: string) {
    tap();
    setUndo({ table, text });
    setTable(next);
  }

  function save(next: Table) {
    setUndo(null);
    setTable(next);
  }

  const fill = () => bulk(fillEmpty(table, plan), tx('Boş öğünler hazır menüyle doldu.'));

  return (
    <View style={{ gap: spacing.md }}>
      {count === 0 && (
        <View style={{ gap: 12 }}>
          <Body muted>Bir gün seç, öğünlerini ekle. Tablon her hafta tekrar eder.</Body>
          <Button title="Hazır menüyle doldur" variant="outline" icon={WAND} onPress={fill} />
        </View>
      )}
      {undo && (
        <Row gap={spacing.sm} style={styles.undo}>
          <Text raw style={[styles.undoText, { flex: 1 }]}>
            {undo.text}
          </Text>
          <PressScale onPress={() => save(undo.table)} style={styles.linkBox}>
            <Text style={styles.link}>Geri al</Text>
          </PressScale>
        </Row>
      )}

      {/* Haftanın tamamı: sütun gün, satır öğün. Güne dokununca aşağıda büyük yazıyla açılır. */}
      <View style={styles.grid}>
        <View style={styles.slotCol}>
          <View style={styles.dayHead} />
          {MEAL_ORDER.map((slot) => (
            <View key={slot} style={styles.slotIcon}>
              <Icon name={MEALS[slot].icon as IconName} size={16} color={colors.textMuted} />
            </View>
          ))}
        </View>
        {DAYS.map((d) => {
          const kcal = dayTotal(table, d).kcal;
          const active = d === day;
          return (
            <PressScale
              key={d}
              flex
              onPress={() => setDay(d)}
              accessibilityLabel={[tx(weekday(d).day), kcal ? tx('{0} kcal', [n(kcal)]) : tx('boş')].join(', ')}
              style={[styles.dayCol, active && styles.dayColActive]}>
              <View style={[styles.dayHead, d === today && styles.dayToday]}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.dayName, active && { color: colors.text }, d === today && { color: colors.primaryText }]}>
                  {weekday(d).short}
                </Text>
              </View>
              {MEAL_ORDER.map((slot) => {
                const pics = art[cellKey(d, slot)];
                return (
                  <View key={slot} style={[styles.cell, !pics && styles.cellEmpty]}>
                    {pics && <MealPicture art={narrow ? pics.slice(0, 1) : pics} size={narrow ? 30 : 36} />}
                  </View>
                );
              })}
              <Text raw numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.dayKcal, narrow && { fontSize: 9, letterSpacing: -0.4 }, kcal > 0 && goalGap(kcal, goals.kcal) === 0 && { color: colors.success }]}>
                {kcal ? n(kcal) : ' '}
              </Text>
            </PressScale>
          );
        })}
      </View>

      <View style={styles.dayCard}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.dayTitle}>{weekday(day).day}</Text>
          {total.kcal > 0 && (
            <PressScale onPress={() => setCopying(true)} style={styles.linkBox}>
              <Text style={styles.link}>Günü kopyala</Text>
            </PressScale>
          )}
        </Row>
        {total.kcal > 0 && (
          <View style={{ marginBottom: 4 }}>
            <Row style={{ alignItems: 'baseline', justifyContent: 'space-between', columnGap: spacing.sm, flexWrap: 'wrap' }}>
              <Text raw style={styles.kcal}>
                {n(total.kcal)}
                <Text raw style={styles.sub}>{` ${tx('/ {0} kcal', [n(goals.kcal)])}`}</Text>
              </Text>
              <Text raw style={[styles.gap, gap === 0 && { color: colors.success }]}>
                {gap === 0 ? tx('Hedefine uygun ✓') : tx(gap < 0 ? '{0} kcal eksik' : '{0} kcal fazla', [n(Math.abs(gap))])}
              </Text>
            </Row>
            <MacroLine p={total.protein} c={total.carb} f={total.fat} />
          </View>
        )}
        {MEAL_ORDER.map((slot) => {
          const meal = table[cellKey(day, slot)];
          const pics = art[cellKey(day, slot)];
          const eaten = !!meal && entries.some((e) => e.meal === slot && e.text === meal.text);
          if (!meal || !pics)
            return (
              <PressScale key={slot} onPress={() => setEditing(slot)} accessibilityLabel={tx('{0} ekle', [tx(MEALS[slot].label)])} style={styles.meal}>
                <View style={[styles.picture, styles.pictureEmpty]}>
                  <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} color={colors.accentBright} />
                </View>
                <Text raw style={styles.mealAdd}>
                  {tx('{0} ekle', [tx(MEALS[slot].label)])}
                </Text>
              </PressScale>
            );
          return (
            <Row key={slot} style={styles.meal}>
              <PressScale flex onPress={() => setEditing(slot)} accessibilityLabel={[tx(MEALS[slot].label), meal.text].join(', ')} style={styles.mealMain}>
                <View style={[styles.picture, narrow && { width: 44, height: 44 }]}>
                  <MealPicture art={pics} size={narrow ? 36 : 44} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text raw style={styles.sub}>
                    {meal.macros.kcal > 0 ? tx('{0} · {1} kcal', [tx(MEALS[slot].label), n(meal.macros.kcal)]) : tx(MEALS[slot].label)}
                  </Text>
                  <Text raw numberOfLines={4} style={styles.mealText}>
                    {meal.text.replace(/\s*\([^)]*\)/g, '')}
                  </Text>
                </View>
              </PressScale>
              {day !== today || meal.macros.kcal === 0 ? (
                <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} color={colors.textMuted} />
              ) : eaten ? (
                <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={26} color={colors.success} />
              ) : (
                <PressScale
                  onPress={() => {
                    tap();
                    add(meal.text, meal.macros, { meal: slot, source: 'plan' });
                  }}
                  accessibilityLabel={tx('{0}, günlüğe ekle', [tx(MEALS[slot].label)])}
                  style={styles.eat}>
                  <Text style={styles.eatText}>Yedim</Text>
                </PressScale>
              )}
            </Row>
          );
        })}
      </View>

      {count > 0 && count < 28 && <Button title="Boşları hazır menüyle doldur" variant="outline" icon={WAND} onPress={fill} />}
      {count > 0 && (
        <PressScale onPress={() => bulk({}, tx('Tablo temizlendi.'))} style={[styles.linkBox, { alignSelf: 'center' }]}>
          <Text style={[styles.link, { color: colors.textMuted }]}>Tabloyu temizle</Text>
        </PressScale>
      )}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? `${tx(weekday(day).day)}, ${tx(MEALS[editing].label).toLocaleLowerCase(locale())}` : undefined}>
        {editing && <CellEditor key={cellKey(day, editing)} day={day} slot={editing} table={table} onSave={save} onClose={() => setEditing(null)} />}
      </Sheet>
      <Sheet visible={copying} onClose={() => setCopying(false)} title={tx('{0} gününü kopyala', [tx(weekday(day).day)])}>
        {copying && (
          <CopyDay
            day={day}
            onCopy={(to) => {
              bulk(copyDay(table, day, to), tx('{0} güne kopyalandı.', [to.length]));
              setCopying(false);
            }}
          />
        )}
      </Sheet>
    </View>
  );
}

function CopyDay({ day, onCopy }: { day: number; onCopy: (to: number[]) => void }) {
  const others = DAYS.filter((d) => d !== day);
  const [to, setTo] = useState<number[]>([]);
  return (
    <View style={{ gap: spacing.md }}>
      <Body muted>Seçtiğin günlerin öğünleri bu günle aynı olur.</Body>
      <DayPicker days={others} value={to} onChange={setTo} />
      <Button title={to.length ? tx('{0} güne kopyala', [to.length]) : 'Gün seç'} disabled={!to.length} onPress={() => onCopy(to)} />
    </View>
  );
}

function DayPicker({ days, value, onChange }: { days: number[]; value: number[]; onChange: (v: number[]) => void }) {
  const styles = useStyles();
  const all = value.length === days.length;
  // Dar ekranda yedi gün tek satıra sığmaz, iki satıra geçer.
  const narrow = useWindowDimensions().width < 350;
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.label}>Hangi günler?</Text>
        <PressScale onPress={() => onChange(all ? [] : days)} style={styles.linkBox}>
          <Text style={styles.link}>{all ? 'Seçimi kaldır' : 'Hepsini seç'}</Text>
        </PressScale>
      </Row>
      <Row gap={6} style={narrow && { flexWrap: 'wrap' }}>
        {days.map((d) => (
          <Chip key={d} fill={!narrow} label={weekday(d).short} active={value.includes(d)} onPress={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])} />
        ))}
      </Row>
    </View>
  );
}

function CellEditor({ day, slot, table, onSave, onClose }: { day: number; slot: MealSlot; table: Table; onSave: (t: Table) => void; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { day: date, favorites, recent, myMeals } = useDaily();
  const week = useWeekLog(date);
  const saved = table[cellKey(day, slot)];
  const [text, setText] = useState(saved?.text ?? '');
  const [focused, setFocused] = useState(false);
  const [days, setDays] = useState<number[]>([day]);
  // Listeden seçilen öğünün kendi makrosu vardır (ör. barkodlu ürün); yazı değişmedikçe o kullanılır.
  const [picked, setPicked] = useState<{ text: string; macros: Macros } | null>(saved ?? null);
  const { known, missing, total, names } = useMealText(text);
  const typed = text.trim().length > 0;
  const macros = picked?.text === text ? picked.macros : total;
  const same = saved?.text === text.trim() && days.length === 1 && days[0] === day;

  const shelf = useMemo(() => {
    const meals = myMeals.map((m) => ({ text: m.items.map((i) => i.text).join(', '), macros: sum(m.items.map((i) => i.macros)) }));
    const all = [...usuals(week, date, slot, 4), ...meals, ...favorites, ...recent];
    return all.filter((s, i) => all.findIndex((o) => o.text === s.text) === i).slice(0, 4);
  }, [week, date, slot, myMeals, favorites, recent]);

  function toggle(key: string, portion: string) {
    tap();
    const lines = parseMeal(text);
    const rest = lines.filter((l) => l.food?.key !== key).map((l) => l.input);
    setText((rest.length < lines.length ? rest : [...rest, portion]).join(', '));
  }

  function save() {
    if (!typed || !days.length) return;
    tap();
    onSave(writeCells(table, days, slot, { text: text.trim(), macros }));
    onClose();
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View style={[styles.input, focused && { borderColor: colors.accent }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          placeholder={tx('ör. 150 g tavuk, 1 tabak pilav')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={tx('Bu öğünde ne yiyeceksin?')}
          maxFontSizeMultiplier={1.3}
          style={[styles.field, Platform.OS === 'web' && ({ outlineStyle: 'none' } as never)]}
        />
        {typed && (
          <PressScale accessibilityLabel={tx('Yazıyı sil')} onPress={() => setText('')} style={styles.clear}>
            <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={20} color={colors.textMuted} />
          </PressScale>
        )}
      </View>

      {names.length > 0 && picked?.text !== text && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm }}>
          {names.map((name) => (
            <Chip key={name} label={name} onPress={() => setText(completeLast(text, name))} />
          ))}
        </ScrollView>
      )}

      {/* Resme dokununca bir porsiyon eklenir, bir daha dokununca çıkar. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm }}>
        {palette(slot).map(({ food, grams }) => {
          const on = known.some((l) => l.food!.key === food.key);
          const name = tx(food.name).replace(/\s*\(.*\)/, '');
          return (
            <PressScale key={food.key} accessibilityLabel={on ? tx('{0}, çıkar', [name]) : tx('{0}, ekle', [name])} onPress={() => toggle(food.key, label(food, grams))} style={[styles.food, on && styles.foodOn]}>
              <Emoji char={foodArt(food.key)} size={34} />
              <Text raw numberOfLines={2} maxFontSizeMultiplier={1.1} style={styles.foodName}>
                {name}
              </Text>
            </PressScale>
          );
        })}
      </ScrollView>

      {typed ? (
        <>
          <View>
            <Row style={{ alignItems: 'baseline', gap: spacing.sm }}>
              <Text raw style={styles.kcal}>
                {n(macros.kcal)}
              </Text>
              <Text raw style={styles.sub}>
                {tx('kcal · {0} g protein', [Math.round(macros.protein)])}
              </Text>
            </Row>
            {missing.length > 0 && picked?.text !== text && (
              <Text raw style={styles.sub}>
                {tx('“{0}” listede yok, kalorisi sayılmadı.', [missing.join(', ')])}
              </Text>
            )}
          </View>
          <DayPicker days={DAYS} value={days} onChange={setDays} />
          {!same && <Button title={days.length > 1 ? tx('{0} güne kaydet', [days.length]) : 'Kaydet'} disabled={!days.length} onPress={save} />}
        </>
      ) : (
        shelf.length > 0 && (
          <View>
            <Text style={styles.sub}>Sık yediklerinden seç</Text>
            {shelf.map((s) => (
              <FoodRow
                key={s.text}
                text={s.text}
                macros={s.macros}
                onPress={() => {
                  setPicked(s);
                  setText(s.text);
                }}
              />
            ))}
          </View>
        )
      )}

      {saved && (
        <PressScale
          onPress={() => {
            onSave(writeCells(table, [day], slot, null));
            onClose();
          }}
          style={[styles.linkBox, { alignSelf: 'center' }]}>
          <Text style={[styles.link, { color: colors.textMuted }]}>Bu öğünü tablodan sil</Text>
        </PressScale>
      )}
    </View>
  );
}

const sum = (list: Macros[]): Macros =>
  list.reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carb: a.carb + m.carb, fat: a.fat + m.fat }), { kcal: 0, protein: 0, carb: 0, fat: 0 });

const useStyles = makeStyles((colors) => ({
  grid: { flexDirection: 'row', gap: 2, padding: 8, paddingLeft: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  slotCol: { width: 24, paddingVertical: 4, gap: 4 },
  slotIcon: { height: 44, alignItems: 'center', justifyContent: 'center' },
  dayCol: { flexGrow: 1, alignItems: 'stretch', paddingVertical: 4, paddingHorizontal: 2, gap: 4, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  dayColActive: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  dayHead: { height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayToday: { backgroundColor: colors.primary },
  dayName: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  cell: { height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  cellEmpty: { backgroundColor: colors.sheen },
  dayKcal: { textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: -0.2, color: colors.textMuted },
  dayCard: { paddingHorizontal: spacing.md, paddingVertical: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  dayTitle: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 44, color: colors.text },
  gap: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  meal: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
  mealMain: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  picture: { width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheen },
  pictureEmpty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: 'transparent' },
  mealText: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.text },
  mealAdd: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.accentBright },
  eat: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt },
  eatText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  food: { width: 76, minHeight: 84, paddingVertical: 8, paddingHorizontal: 4, gap: 4, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt },
  foodOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  foodName: { textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 14, color: colors.text },
  undo: { minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  undoText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingLeft: spacing.md,
    borderRadius: radius.md + 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
  },
  field: { flex: 1, minWidth: 0, minHeight: 48, maxHeight: 110, paddingVertical: 14, fontFamily: fonts.body, fontSize: 16, color: colors.text },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  kcal: { fontFamily: fonts.display, fontSize: 30, lineHeight: 42, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  label: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentBright },
  linkBox: { minHeight: 44, justifyContent: 'center' },
}));
