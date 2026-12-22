import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Card, Heading, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useDaily } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { makeStyles, useColors } from '@/lib/theme';
import { useWeekSummary } from '@/lib/week';

const BAR_H = 64;

// Beslenme sekmesinde bu haftanın kalori çubukları: hangi gün hedefe yaklaştı, protein hedefi kaç gün tutuldu.
export function WeekNutrition() {
  const colors = useColors();
  const styles = useStyles();
  const { goals } = useDaily();
  const week = useWeekSummary(0);
  if (!week || week.loggedDays === 0) return null;
  const todayKey = week.days.find((d) => !d.future && d.date.toDateString() === new Date().toDateString())?.day;
  const max = Math.max(goals.kcal * 1.15, ...week.days.map((d) => d.totals.kcal));
  const dayName = (d: Date) => d.toLocaleDateString(locale(), { weekday: 'narrow' });
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Heading style={{ fontSize: 18 }}>Bu hafta</Heading>
        <PressScale onPress={() => router.push('/week')}>
          <Text style={styles.link}>Haftalık özet →</Text>
        </PressScale>
      </Row>
      <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between', height: BAR_H + 22 }}>
        {week.days.map((d) => {
          const h = d.future || d.totals.kcal <= 0 ? 4 : Math.max(6, (d.totals.kcal / max) * BAR_H);
          const near = d.totals.kcal > 0 && Math.abs(d.totals.kcal - goals.kcal) <= goals.kcal * 0.1;
          return (
            <View key={d.day} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
              <View
                style={{
                  width: 18,
                  height: h,
                  borderRadius: 6,
                  backgroundColor: d.future || d.totals.kcal <= 0 ? colors.surfaceHigh ?? colors.border : near ? colors.success : colors.accent,
                  opacity: d.day === todayKey || d.totals.kcal <= 0 ? 1 : 0.75,
                }}
              />
              <Text raw style={[styles.day, d.day === todayKey && { color: colors.text }]}>
                {dayName(d.date)}
              </Text>
            </View>
          );
        })}
      </Row>
      <Row gap={spacing.lg}>
        <View style={{ flex: 1 }}>
          <Text style={styles.value}>{Math.round(week.avgKcal).toLocaleString(locale())}</Text>
          <Body muted style={{ fontSize: 12 }}>
            ortalama kcal
          </Body>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.value}>{tx('{0}/{1} gün', [week.proteinDays, week.loggedDays])}</Text>
          <Body muted style={{ fontSize: 12 }}>
            protein hedefi
          </Body>
        </View>
      </Row>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  day: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textDim },
  value: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.text },
}));
