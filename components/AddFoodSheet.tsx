import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, ScrollView, TextInput, View } from 'react-native';

import { useWeekLog } from '@/components/nutrition/useWeekLog';
import { Text } from '@/components/T';
import { Button, Chip, Icon, PressScale, Row, Segmented, Sheet, tap } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, mealForNow, useDaily, type EntrySource, type MealSlot } from '@/lib/daily';
import { searchLocal } from '@/lib/foodsearch';
import { locale, tx } from '@/lib/i18n';
import { parseMeal, sumMacros, type Macros } from '@/lib/macros';
import { suggest } from '@/lib/suggest';
import { makeStyles, useColors } from '@/lib/theme';
import { completeLast, usuals } from '@/lib/usuals';

const MEAL_OPTIONS = MEAL_ORDER.map((m) => ({ value: m, label: MEALS[m].label }));
const n = (v: number) => Math.round(v).toLocaleString(locale());

// Bugün'deki "Yazarak ekle" düğmesinin açtığı pencere: yemek yazılır ya da o öğünde sık yenenlerden tek
// dokunuşla eklenir. Başka sayfaya geçilmez.
export function AddFoodSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Öğün ekle">
      {visible && <FoodEntry onClose={onClose} />}
    </Sheet>
  );
}

function FoodEntry({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { day, totals, goals, add, remove, favorites, recent } = useDaily();
  const week = useWeekLog(day);
  const [meal, setMeal] = useState<MealSlot>(mealForNow);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [added, setAdded] = useState<{ id: string; text: string; kcal: number } | null>(null);

  const lines = useMemo(() => parseMeal(text), [text]);
  const known = lines.filter((l) => l.food);
  const unknown = lines.filter((l) => !l.food).map((l) => l.input);
  const total = useMemo(() => sumMacros(lines), [lines]);
  const typed = text.trim().length > 0;
  const last = lines.at(-1);
  const query = (last?.input ?? '').replace(/^[\d.,/]+\s*(?:(?:g|gr|gram|kg|ml|adet|dilim|tabak|kase|avuç|ölçek|bardak)\s+)?/i, '');
  const matched = last?.food ? tx(last.food.name) : null;
  const names = useMemo(() => (query.length < 2 ? [] : searchLocal(query, 5).map((f) => tx(f.name)).filter((name) => name !== matched)), [query, matched]);
  // Yarım yazılmış son kelimenin önerisi varken "listede yok" denmez.
  const missing = last && !last.food && names.length ? unknown.slice(0, -1) : unknown;

  const left = goals.kcal - totals.kcal;
  const often = useMemo(() => usuals(week, day, meal), [week, day, meal]);
  const fits = useMemo(
    () => suggest({ kcal: left, protein: goals.protein - totals.protein, carb: goals.carb - totals.carb, fat: goals.fat - totals.fat }, meal, [...favorites, ...recent], tx),
    [left, goals, totals, meal, favorites, recent],
  );
  const shelf = often.length ? often : fits;

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(null), 6000);
    return () => clearTimeout(t);
  }, [added]);

  function log(name: string, macros: Macros, source: EntrySource) {
    tap();
    setAdded({ id: add(name, macros, { meal, source }), text: name, kcal: macros.kcal });
  }

  // Tanınanlar günlüğe gider; tanınmayanlar kutuda kalır, sessizce kaybolmaz.
  function submit() {
    if (!known.length) return;
    log(known.map((l) => l.input).join(', '), total, 'text');
    setText(unknown.join(', '));
    if (!unknown.length) Keyboard.dismiss();
  }

  function open(path: Parameters<typeof router.push>[0]) {
    onClose();
    router.push(path);
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[styles.input, focused && { borderColor: colors.accent }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={submit}
          returnKeyType="done"
          submitBehavior="submit"
          placeholder={tx('Ne yedin? ör. 2 yumurta')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={tx('Ne yedin?')}
          maxFontSizeMultiplier={1.3}
          style={[styles.field, Platform.OS === 'web' && ({ outlineStyle: 'none' } as never)]}
        />
        <PressScale accessibilityLabel="Barkod okut" onPress={() => open({ pathname: '/food/scan', params: { meal } })} style={styles.scan}>
          <Icon name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }} size={20} color={colors.text} />
        </PressScale>
      </View>

      {names.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm }}>
          {names.map((name) => (
            <Chip key={name} label={name} onPress={() => setText(completeLast(text, name))} />
          ))}
        </ScrollView>
      )}

      {typed && (
        <View style={styles.result}>
          <Segmented options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
          {known.length > 0 && (
            <View>
              <Row style={{ alignItems: 'baseline', gap: spacing.sm }}>
                <Text raw style={styles.kcal}>
                  {n(total.kcal)}
                </Text>
                <Text raw style={styles.sub}>
                  {tx('kcal · {0} g protein', [Math.round(total.protein)])}
                </Text>
              </Row>
              <Text raw numberOfLines={2} style={styles.sub}>
                {known.map((l) => `${tx(l.food!.name)} ${Math.round(l.grams)} g`).join(', ')}
              </Text>
            </View>
          )}
          {missing.length > 0 && (
            <Row gap={spacing.sm}>
              <Text raw numberOfLines={2} style={[styles.sub, { flex: 1 }]}>
                {tx('“{0}” listede yok.', [missing.join(', ')])}
              </Text>
              <PressScale onPress={() => open({ pathname: '/food/search', params: { q: missing[0], meal } })} style={styles.linkBox}>
                <Text style={styles.link}>Ara →</Text>
              </PressScale>
            </Row>
          )}
          <Button title="Günlüğe ekle" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={submit} disabled={!known.length} />
        </View>
      )}

      {added && !typed && (
        <Row gap={spacing.sm} style={styles.added}>
          <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={18} color={colors.success} />
          <Text raw numberOfLines={1} style={[styles.name, { flex: 1 }]}>
            {tx('Eklendi: {0}', [added.text])}
          </Text>
          <PressScale
            onPress={() => {
              remove(added.id);
              setAdded(null);
            }}
            style={styles.linkBox}>
            <Text style={styles.link}>Geri al</Text>
          </PressScale>
        </Row>
      )}

      {!typed && (
        <View>
          <Row style={{ justifyContent: 'space-between', gap: spacing.sm, minHeight: 28 }}>
            <Text raw numberOfLines={1} style={[styles.sub, { flexShrink: 1 }]}>
              {shelf.length ? tx(often.length ? '{0} için sık yediklerin' : '{0} için uygun', [tx(MEALS[meal].label)]) : ''}
            </Text>
            <Text raw style={styles.left}>
              {left < 0 ? tx('{0} kcal fazla', [n(-left)]) : tx('{0} kcal kaldı', [n(left)])}
            </Text>
          </Row>
          {shelf.map((s) => (
            <PressScale key={s.text} accessibilityLabel={tx('{0}, ekle', [s.text])} onPress={() => log(s.text, s.macros, 'favorite')} style={styles.food}>
              <View style={{ flex: 1 }}>
                <Text raw numberOfLines={1} style={styles.name}>
                  {s.text}
                </Text>
                <Text raw style={styles.sub}>
                  {tx('{0} kcal · {1} g protein', [n(s.macros.kcal), Math.round(s.macros.protein)])}
                </Text>
              </View>
              <View style={styles.plus}>
                <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.text} />
              </View>
            </PressScale>
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingLeft: spacing.md,
    paddingRight: 6,
    borderRadius: radius.md + 4,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
  },
  field: { flex: 1, minWidth: 0, minHeight: 52, padding: 0, fontFamily: fonts.body, fontSize: 16, color: colors.text },
  scan: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  result: { gap: spacing.md },
  kcal: { fontFamily: fonts.display, fontSize: 30, lineHeight: 42, color: colors.text },
  added: { minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: `${colors.success}1F` },
  food: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
  plus: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  left: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.accentBright },
  linkBox: { minHeight: 44, justifyContent: 'center' },
}));
