// Üyenin kendi haftalık öğün tablosu: satırlar gün, sütunlar öğün. Hücreye dokununca o öğün yazılır ve istenen
// günlere birlikte kaydedilir. Tablo her hafta tekrar eder (lib/weekTable.ts).
import { useMemo, useState } from 'react';
import { Platform, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { FoodRow } from '@/components/AddFoodSheet';
import { useMealText } from '@/components/nutrition/useMealText';
import { useWeekLog } from '@/components/nutrition/useWeekLog';
import { Text } from '@/components/T';
import { Body, Button, Chip, Icon, PressScale, Row, Sheet, tap } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, useDaily, type MealSlot } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { parseMeal, type Macros } from '@/lib/macros';
import type { PlanDay } from '@/lib/mealplan';
import { WEEKDAYS } from '@/lib/program';
import { useStored } from '@/lib/store';
import { makeStyles, useColors } from '@/lib/theme';
import { completeLast, usuals } from '@/lib/usuals';
import { cellKey, dayKcal, fillEmpty, todayIndex, writeCells, type WeekTable as Table } from '@/lib/weekTable';

const DAYS = [0, 1, 2, 3, 4, 5, 6];
const weekday = (d: number) => WEEKDAYS[(d + 1) % 7];
const n = (v: number) => Math.round(v).toLocaleString(locale());

// Hücrede yalnız yiyecek adları durur; miktarlar pencerede görünür. "2 yumurta, 1 dilim ekmek" = "Yumurta, Ekmek".
const shortText = (text: string) =>
  parseMeal(text)
    .map((l) => (l.food ? tx(l.food.name).replace(/\s*\(.*\)/, '') : l.input))
    .join(', ');

export function WeekTable({ plan }: { plan: PlanDay[] }) {
  const styles = useStyles();
  const colors = useColors();
  const { goals, entries } = useDaily();
  const [table, setTable] = useStored<Table>('week-meals', {});
  const [open, setOpen] = useState<{ day: number; slot: MealSlot } | null>(null);
  // Toplu işlemden önceki tablo: "Geri al" ile döner.
  const [undo, setUndo] = useState<{ table: Table; text: string } | null>(null);
  const narrow = useWindowDimensions().width < 350;
  const today = todayIndex();
  const count = Object.keys(table).length;
  const short = useMemo(() => Object.fromEntries(Object.entries(table).map(([k, m]) => [k, shortText(m.text)])), [table]);

  function bulk(next: Table, text: string) {
    tap();
    setUndo({ table, text });
    setTable(next);
  }

  const fill = () => bulk(fillEmpty(table, plan), tx('Boş öğünler hazır menüyle doldu.'));

  return (
    <View style={{ gap: spacing.md }}>
      {count === 0 ? (
        <View style={{ gap: 12 }}>
          <Body muted>Kutuya dokun, o öğünde ne yiyeceğini yaz. Tablon her hafta tekrar eder.</Body>
          <Button title="Hazır menüyle doldur" variant="outline" icon={{ ios: 'wand.and.stars', android: 'auto_fix_high', web: 'auto_fix_high' }} onPress={fill} />
        </View>
      ) : null}
      {undo && (
        <Row gap={spacing.sm} style={styles.undo}>
          <Text raw style={[styles.undoText, { flex: 1 }]}>
            {undo.text}
          </Text>
          <PressScale
            onPress={() => {
              setTable(undo.table);
              setUndo(null);
            }}
            style={styles.linkBox}>
            <Text style={styles.link}>Geri al</Text>
          </PressScale>
        </Row>
      )}

      <View style={{ gap: 6 }}>
        <Row gap={6}>
          <View style={styles.dayCol} />
          {MEAL_ORDER.map((slot) => (
            <Text key={slot} numberOfLines={1} style={styles.head}>
              {MEALS[slot].label}
            </Text>
          ))}
        </Row>
        {DAYS.map((d) => {
          const kcal = dayKcal(table, d);
          return (
            <Row key={d} gap={6} style={{ alignItems: 'stretch' }}>
              <View style={[styles.dayCol, d === today && styles.dayToday]}>
                <Text maxFontSizeMultiplier={1.1} style={[styles.day, d === today && { color: colors.primaryText }]}>{weekday(d).short}</Text>
                {kcal > 0 && (
                  <Text raw maxFontSizeMultiplier={1} style={[styles.dayKcal, d === today && { color: colors.primaryText }]}>
                    {n(kcal)}
                  </Text>
                )}
              </View>
              {MEAL_ORDER.map((slot) => {
                const key = cellKey(d, slot);
                const meal = table[key];
                const eaten = d === today && !!meal && entries.some((e) => e.meal === slot && e.text === meal.text);
                return (
                  <PressScale
                    key={slot}
                    flex
                    onPress={() => {
                      setUndo(null);
                      setOpen({ day: d, slot });
                    }}
                    accessibilityLabel={[tx(weekday(d).day), tx(MEALS[slot].label), meal ? meal.text : tx('boş')].join(', ')}
                    style={[styles.cell, meal ? styles.cellFull : styles.cellEmpty, narrow && { padding: 4 }]}>
                    {meal ? (
                      <>
                        <Text raw numberOfLines={3} maxFontSizeMultiplier={1.1} style={[styles.cellText, narrow && { fontSize: 10, letterSpacing: -0.2 }]}>
                          {short[key]}
                        </Text>
                        <Row gap={3}>
                          <Text raw numberOfLines={1} maxFontSizeMultiplier={1} style={styles.cellKcal}>
                            {meal.macros.kcal > 0 ? n(meal.macros.kcal) : ''}
                          </Text>
                          {eaten && <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={12} color={colors.success} />}
                        </Row>
                      </>
                    ) : (
                      <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.textDim} />
                    )}
                  </PressScale>
                );
              })}
            </Row>
          );
        })}
      </View>

      <Text raw style={styles.note}>
        {tx('Gün altındaki sayı o günün toplam kalorisidir. Hedefin {0} kcal.', [n(goals.kcal)])}
      </Text>
      {count > 0 && (
        <Row gap={spacing.lg} style={{ flexWrap: 'wrap' }}>
          {count < 28 && (
            <PressScale onPress={fill} style={styles.linkBox}>
              <Text style={styles.link}>Boşları hazır menüyle doldur</Text>
            </PressScale>
          )}
          <PressScale onPress={() => bulk({}, tx('Tablo temizlendi.'))} style={styles.linkBox}>
            <Text style={[styles.link, { color: colors.textMuted }]}>Tabloyu temizle</Text>
          </PressScale>
        </Row>
      )}

      <Sheet
        visible={!!open}
        onClose={() => setOpen(null)}
        title={open ? `${tx(weekday(open.day).day)}, ${tx(MEALS[open.slot].label).toLocaleLowerCase(locale())}` : undefined}>
        {open && <CellEditor key={cellKey(open.day, open.slot)} {...open} table={table} onSave={setTable} onClose={() => setOpen(null)} />}
      </Sheet>
    </View>
  );
}

function CellEditor({ day, slot, table, onSave, onClose }: { day: number; slot: MealSlot; table: Table; onSave: (t: Table) => void; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { day: date, entries, favorites, recent, myMeals, add } = useDaily();
  const week = useWeekLog(date);
  const saved = table[cellKey(day, slot)];
  const [text, setText] = useState(saved?.text ?? '');
  const [focused, setFocused] = useState(false);
  const [days, setDays] = useState<number[]>([day]);
  // Listeden seçilen öğünün kendi makrosu vardır (ör. barkodlu ürün); yazı değişmedikçe o kullanılır.
  const [picked, setPicked] = useState<{ text: string; macros: Macros } | null>(saved ?? null);
  const { missing, total, names } = useMealText(text);
  const typed = text.trim().length > 0;
  const macros = picked?.text === text ? picked.macros : total;
  const same = saved?.text === text.trim() && days.length === 1 && days[0] === day;
  const eaten = !!saved && entries.some((e) => e.meal === slot && e.text === saved.text);

  const shelf = useMemo(() => {
    const meals = myMeals.map((m) => ({ text: m.items.map((i) => i.text).join(', '), macros: sum(m.items.map((i) => i.macros)) }));
    const all = [...usuals(week, date, slot, 4), ...meals, ...favorites, ...recent];
    return all.filter((s, i) => all.findIndex((o) => o.text === s.text) === i).slice(0, 4);
  }, [week, date, slot, myMeals, favorites, recent]);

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
          <View style={{ gap: spacing.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.label}>Hangi günler?</Text>
              <PressScale onPress={() => setDays(days.length === 7 ? [day] : DAYS)} style={styles.linkBox}>
                <Text style={styles.link}>{days.length === 7 ? 'Yalnız bu gün' : 'Her gün'}</Text>
              </PressScale>
            </Row>
            <Row gap={6}>
              {DAYS.map((d) => (
                <Chip
                  key={d}
                  fill
                  label={weekday(d).short}
                  active={days.includes(d)}
                  onPress={() => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))}
                />
              ))}
            </Row>
          </View>
          {!same && <Button title={days.length > 1 ? tx('{0} güne kaydet', [days.length]) : 'Kaydet'} disabled={!days.length} onPress={save} />}
          {same && day === todayIndex() && macros.kcal > 0 && !eaten && (
            <Button
              title="Günlüğe ekle"
              icon={{ ios: 'plus', android: 'add', web: 'add' }}
              onPress={() => {
                tap();
                add(saved.text, saved.macros, { meal: slot, source: 'plan' });
              }}
            />
          )}
          {same && eaten && day === todayIndex() && <Text style={[styles.label, { color: colors.success, textAlign: 'center' }]}>Günlüğe eklendi ✓</Text>}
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
  head: { flex: 1, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  dayCol: { width: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', gap: 1 },
  dayToday: { backgroundColor: colors.primary },
  day: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  dayKcal: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  cell: { minHeight: 70, padding: 6, borderRadius: radius.sm, borderWidth: 1 },
  cellFull: { flexGrow: 1, justifyContent: 'space-between', gap: 2, borderColor: colors.border, backgroundColor: colors.surface },
  cellEmpty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: colors.borderStrong },
  cellText: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 15, color: colors.text },
  cellKcal: { flex: 1, fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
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
