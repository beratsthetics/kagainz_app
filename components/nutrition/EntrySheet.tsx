import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { MacroLine } from '@/components/bits';
import { Text } from '@/components/T';
import { Body, Button, Chip, Icon, Label, PressScale, Row, Segmented, Sheet, Stepper } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, type LogEntry } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { gramsIn, scaleAmount } from '@/lib/portion';
import { useColors } from '@/lib/theme';

// Kaydın miktarını ve öğününü değiştirme. Gramlı kayıtta gram, serbest yazılanda porsiyon ayarlanır;
// sayılar kaydetmeden önce canlı görünür.
export function EntrySheet({
  entry,
  favorite,
  onClose,
  onSave,
  onDelete,
  onFavorite,
}: {
  entry: LogEntry | null;
  favorite: boolean;
  onClose: () => void;
  onSave: (patch: Partial<LogEntry>) => void;
  onDelete: () => void;
  onFavorite: () => void;
}) {
  const colors = useColors();
  const [amount, setAmount] = useState(1);
  const [meal, setMeal] = useState(entry?.meal ?? 'snack');
  const base = entry?.base ?? (entry ? { text: entry.text, macros: entry.macros } : null);
  const baseGrams = base ? gramsIn(base.text) : null;
  useEffect(() => {
    if (!entry) return;
    const first = entry.base ?? entry;
    const g = gramsIn(first.text);
    // Açılışta kaydın şu anki miktarı seçili gelir.
    setAmount(g != null ? (gramsIn(entry.text) ?? g) : first.macros.kcal ? Math.round((entry.macros.kcal / first.macros.kcal) * 10) / 10 : 1);
    setMeal(entry.meal ?? 'snack');
  }, [entry]);
  if (!entry || !base) return null;
  const next = scaleAmount(base, baseGrams != null ? amount / baseGrams : amount);

  return (
    <Sheet visible onClose={onClose}>
      <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text }}>
        {next.text}
      </Text>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <View style={{ gap: 4 }}>
          <Label>{baseGrams != null ? 'Gram' : 'Porsiyon'}</Label>
          {baseGrams != null ? (
            <Stepper value={amount} onChange={setAmount} step={10} min={5} max={3000} />
          ) : (
            <Stepper value={amount} onChange={setAmount} step={0.5} min={0.5} max={10} suffix="×" />
          )}
        </View>
        <Text raw style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 39, color: colors.text }}>
          {tx('{0} kcal', [next.macros.kcal.toLocaleString(locale())])}
        </Text>
      </Row>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0.5, 0.75, 1.5, 2].map((f) => {
          const v = baseGrams != null ? Math.round(baseGrams * f) : f;
          return <Chip fill key={f} label={`×${f.toLocaleString(locale())}`} active={amount === v} onPress={() => setAmount(v)} />;
        })}
      </View>
      <MacroLine p={next.macros.protein} c={next.macros.carb} f={next.macros.fat} />
      <Segmented options={MEAL_ORDER.map((v) => ({ value: v, label: MEALS[v].label }))} value={meal} onChange={setMeal} />
      <Button title="Kaydet" onPress={() => onSave({ ...next, meal, base })} />
      <Row gap={spacing.sm}>
        {[
          { label: favorite ? 'Favoride' : 'Favorilere ekle', icon: favorite ? ('star' as const) : ('star_outline' as const), ios: favorite ? ('star.fill' as const) : ('star' as const), color: favorite ? colors.gold : colors.text, onPress: onFavorite },
          { label: 'Sil', icon: 'delete' as const, ios: 'trash' as const, color: colors.danger, onPress: onDelete },
        ].map((a) => (
          <PressScale
            key={a.ios === 'trash' ? 'del' : 'fav'}
            flex
            onPress={a.onPress}
            style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border }}>
            <Icon name={{ ios: a.ios, android: a.icon, web: a.icon }} size={18} color={a.color} />
            <Body style={{ fontSize: 14 }}>{a.label}</Body>
          </PressScale>
        ))}
      </Row>
    </Sheet>
  );
}
