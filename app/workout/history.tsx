// Tüm antrenman geçmişi, aylara ayrılmış. Ücretsiz üye son günleri görür (LIMITS.freeHistoryDays), kalanı Pro'da.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { SessionRow } from '@/components/SessionRow';
import { Text } from '@/components/T';
import { Card, EmptyState, Icon, PressScale, Row, Screen } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { locale, tx } from '@/lib/i18n';
import { num } from '@/lib/setFormat';
import { daysAgo } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { hasFeature, LIMITS } from '@/lib/tiers';
import { useWorkouts, type Session } from '@/lib/workouts';

export default function HistoryScreen() {
  const colors = useColors();
  const { tier } = useAuth();
  const { history } = useWorkouts();
  const full = hasFeature(tier, 'full_history');
  const since = daysAgo(LIMITS.freeHistoryDays).toISOString();
  const visible = useMemo(() => [...history].reverse().filter((s) => full || s.startedAt >= since), [history, full, since]);
  const months = useMemo(() => {
    const out: { key: string; label: string; list: Session[] }[] = [];
    for (const s of visible) {
      const d = new Date(s.startedAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (out[out.length - 1]?.key !== key) out.push({ key, label: d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }), list: [] });
      out[out.length - 1].list.push(s);
    }
    return out;
  }, [visible]);
  const hidden = history.length - visible.length;

  return (
    <Screen edges={[]}>
      {visible.length === 0 && (
        <EmptyState icon={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }} title="Henüz antrenman yok" body="İlk antrenmanını bitirdiğinde burada görünecek." />
      )}
      {months.map((m) => (
        <View key={m.key} style={{ gap: spacing.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{m.label}</Text>
            <Text raw style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
              {tx('{0} antrenman · {1} t', [m.list.length, num(m.list.reduce((n, s) => n + (s.volume ?? 0), 0) / 1000, 1)])}
            </Text>
          </Row>
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            {m.list.map((s, i) => (
              <SessionRow key={s.id} s={s} last={i === m.list.length - 1} />
            ))}
          </Card>
        </View>
      ))}
      {hidden > 0 && (
        <PressScale onPress={() => router.push('/plans')} style={{ alignItems: 'center', paddingVertical: spacing.md }}>
          <Row gap={spacing.sm}>
            <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={14} color={colors.textMuted} />
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted }}>{tx('{0} eski antrenman Pro ile görünür', [hidden])}</Text>
          </Row>
        </PressScale>
      )}
    </Screen>
  );
}
