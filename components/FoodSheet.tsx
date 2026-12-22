import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Body, Button, Chip, Icon, Input, Label, PressScale, Row, Segmented, Sheet, Tag } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, useDaily, type EntrySource, type MealSlot } from '@/lib/daily';
import { macrosFor, type FoodResult } from '@/lib/foodsearch';
import { useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

// Seçilen yiyeceğin gramını ayarlayıp günlüğe ekleme paneli (arama ve barkod ortak).
export function FoodSheet({
  food,
  meal: initialMeal,
  source,
  day,
  onClose,
  onAdded,
}: {
  food: FoodResult | null;
  meal: MealSlot;
  source: EntrySource;
  day?: string;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const colors = useColors();
  const { add } = useDaily();
  const [amount, setAmount] = useState('100');
  // Birim ağırlığı olan yiyeceklerde (yumurta, dilim ekmek…) adetle de girilebilir.
  const [mode, setMode] = useState<'gram' | 'unit'>('gram');
  const [meal, setMeal] = useState<MealSlot>(initialMeal);

  useEffect(() => {
    if (food?.unitGrams) {
      setMode('unit');
      setAmount('1');
    } else {
      setMode('gram');
      setAmount('100');
    }
    setMeal(initialMeal);
  }, [food, initialMeal]);

  if (!food) return null;
  const unitG = food.unitGrams;
  const unitName = tx(food.unitName ?? 'porsiyon');
  const byUnit = mode === 'unit' && !!unitG;
  const value = Math.max(0, parseFloat(amount.replace(',', '.')) || 0);
  const g = byUnit ? value * unitG! : value;
  const m = macrosFor(food, g);
  const num = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });

  const switchMode = (next: 'gram' | 'unit') => {
    if (next === mode || !unitG) return;
    // Seçimi değiştirirken miktarı koru: 2 adet → 100 g, 100 g → 2 adet.
    setAmount(next === 'gram' ? String(Math.round(g)) : num(Math.max(0.5, Math.round((g / unitG) * 2) / 2)).replace(',', '.'));
    setMode(next);
  };
  const step = (d: number) => setAmount(String(Math.max(0.5, Math.round((value + d) * 2) / 2)));

  const presets = byUnit
    // Birim, giriş kutusunun yanında yazıyor; çiplerde yalnız sayı (telefonda "0,5 adet" kesiliyordu).
    ? [0.5, 1, 2, 3, 4].map((n) => ({ label: num(n), v: n }))
    : [50, 100, 150, 200].map((n) => ({ label: `${n} g`, v: n }));

  return (
    <Sheet visible onClose={onClose}>
      <Row gap={spacing.md}>
        {food.image ? (
          <Image source={{ uri: food.image }} style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }} contentFit="cover" />
        ) : null}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 20, color: colors.text }} numberOfLines={2}>
            {food.name}
          </Text>
          <Row gap={8}>
            {food.brand ? <Tag color={colors.textMuted} bg={colors.surfaceAlt}>{food.brand}</Tag> : null}
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
              {unitG
                ? tx('100 g: {0} kcal · 1 {1} ≈ {2} g', [food.per100g.kcal, unitName, Math.round(unitG)])
                : tx('100 g: {0} kcal', [food.per100g.kcal])}
            </Text>
          </Row>
        </View>
      </Row>
      {unitG ? (
        <Segmented
          options={[
            { value: 'unit', label: unitName.charAt(0).toLocaleUpperCase(locale()) + unitName.slice(1) },
            { value: 'gram', label: 'Gram' },
          ]}
          value={mode}
          onChange={switchMode}
        />
      ) : null}
      <Row gap={spacing.sm}>
        {byUnit && <StepButton icon="minus" onPress={() => step(-0.5)} label={tx('Yarım {0} azalt', [unitName])} />}
        <View style={{ flex: 1 }}>
          <Input
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder={byUnit ? tx('Adet') : tx('Gram')}
            accessibilityLabel={byUnit ? tx('Adet') : tx('Gram')}
            selectTextOnFocus
          />
        </View>
        {byUnit && <StepButton icon="plus" onPress={() => step(0.5)} label={tx('Yarım {0} artır', [unitName])} />}
        <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted, minWidth: 44 }}>
          {byUnit ? unitName : 'g'}
        </Text>
      </Row>
      {byUnit && (
        <Body muted raw style={{ fontSize: 13, marginTop: -4 }}>
          {tx('{0} {1} ≈ {2} g', [num(value), unitName, Math.round(g)])}
        </Body>
      )}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {presets.map((p) => (
          <Chip fill key={p.label} label={p.label} active={value === p.v} onPress={() => setAmount(String(p.v))} />
        ))}
      </View>
      {/* 2×2: "Karbonhidrat" kısaltmadan dört dar kutuya sığmıyor. */}
      <View style={{ gap: spacing.sm }}>
        <Row gap={spacing.sm}>
          <MacroStat label="Kalori" value={num(m.kcal)} unit="kcal" />
          <MacroStat label="Protein" value={num(m.protein)} unit="g" color={colors.protein} />
        </Row>
        <Row gap={spacing.sm}>
          <MacroStat label="Karbonhidrat" value={num(m.carb)} unit="g" color={colors.carb} />
          <MacroStat label="Yağ" value={num(m.fat)} unit="g" color={colors.fat} />
        </Row>
      </View>
      <Segmented options={MEAL_ORDER.map((v) => ({ value: v, label: MEALS[v].label }))} value={meal} onChange={setMeal} />
      {food.source === 'off' && (
        <Body muted style={{ fontSize: 12 }}>
          Değerler Open Food Facts topluluğundan; paketin üstündekiyle karşılaştır.
        </Body>
      )}
      <Button
        title="Günlüğe ekle"
        icon={{ ios: 'plus', android: 'add', web: 'add' }}
        disabled={g <= 0}
        onPress={() => {
          const qty = byUnit ? `${num(value)} ${unitName} (${Math.round(g)} g)` : `${Math.round(g)} g`;
          add(`${qty} ${food.name}${food.brand ? ` (${food.brand})` : ''}`, m, { meal, source, day });
          onClose();
          onAdded?.();
        }}
      />
    </Sheet>
  );
}

function StepButton({ icon, onPress, label }: { icon: 'plus' | 'minus'; onPress: () => void; label: string }) {
  const colors = useColors();
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
      <Icon name={{ ios: icon, android: icon === 'plus' ? 'add' : 'remove', web: icon === 'plus' ? 'add' : 'remove' }} size={18} color={colors.text} />
    </PressScale>
  );
}

// Makro kutusu: sayılar düz yazı tipinde, birim küçük ve soluk.
function MacroStat({ label, value, unit, color }: { label: string; value: string; unit: string; color?: string }) {
  const colors = useColors();
  return (
    <View style={{ flex: 1, gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
      <Row gap={6}>
        {color && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />}
        <Label fit style={{ flexShrink: 1 }}>{label}</Label>
      </Row>
      <Text raw numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text }}>
        {value}
        <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{` ${unit}`}</Text>
      </Text>
    </View>
  );
}
