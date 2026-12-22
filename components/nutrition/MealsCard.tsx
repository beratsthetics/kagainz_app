import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, PressScale, Row, type IconName } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { MEAL_ORDER, MEALS, totalOf, type LogEntry, type MealSlot } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { makeStyles, useColors } from '@/lib/theme';

const BEFORE: Record<MealSlot, string> = {
  breakfast: 'Önceki günün kahvaltısını ekle',
  lunch: 'Önceki günün öğle yemeğini ekle',
  dinner: 'Önceki günün akşam yemeğini ekle',
  snack: 'Önceki günün ara öğününü ekle',
};

// Günlük tek kartta: dört öğün, boş olanlar tek satır. Kayda dokununca miktar, öğün, favori ve silme açılır.
export function MealsCard({
  entries,
  previous,
  onAdd,
  onRepeat,
  onOpen,
  onSave,
}: {
  entries: LogEntry[];
  previous: LogEntry[];
  onAdd: (slot: MealSlot) => void;
  onRepeat: (items: LogEntry[]) => void;
  onOpen: (entry: LogEntry) => void;
  onSave: (slot: MealSlot) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const kcal = (v: number) => Math.round(v).toLocaleString(locale());
  return (
    <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
      {MEAL_ORDER.map((slot, i) => {
        const items = entries.filter((e) => (e.meal ?? 'snack') === slot);
        const before = previous.filter((e) => (e.meal ?? 'snack') === slot);
        return (
          <View key={slot} style={[{ paddingVertical: spacing.sm }, i > 0 && styles.divider]}>
            <Row gap={spacing.sm} style={{ minHeight: 36 }}>
              <Icon name={MEALS[slot].icon as IconName} size={18} color={colors.accentBright} />
              <Text style={styles.meal}>{MEALS[slot].label}</Text>
              <Text raw style={[styles.total, !items.length && { color: colors.textDim }]}>
                {items.length ? tx('{0} kcal', [kcal(totalOf(items).kcal)]) : ''}
              </Text>
              <PressScale accessibilityLabel="Ekle" onPress={() => onAdd(slot)} style={styles.add}>
                <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} />
              </PressScale>
            </Row>
            {items.map((e) => (
              <PressScale key={e.id} onPress={() => onOpen(e)} style={styles.entry}>
                <Text raw numberOfLines={2} style={styles.name}>
                  {e.text}
                </Text>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text raw style={styles.kcal}>{kcal(e.macros.kcal)}</Text>
                  <Text raw style={styles.protein}>{`${Math.round(e.macros.protein)} g P`}</Text>
                </View>
              </PressScale>
            ))}
            {items.length === 0 && before.length > 0 && (
              <PressScale onPress={() => onRepeat(before)} style={{ paddingVertical: 4 }}>
                <Text style={styles.link}>{tx('{0} · {1} kcal', [tx(BEFORE[slot]), kcal(totalOf(before).kcal)])}</Text>
              </PressScale>
            )}
            {items.length >= 2 && (
              <PressScale onPress={() => onSave(slot)} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
                <Text style={styles.link}>Öğünü kaydet</Text>
              </PressScale>
            )}
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  meal: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  total: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted },
  add: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 6, paddingLeft: 26 },
  name: { flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.text },
  kcal: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  protein: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright, paddingLeft: 26 },
}));
