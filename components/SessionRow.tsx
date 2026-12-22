// Geçmişteki bir antrenman: ad, tarih, süre / set / hacim ve rekor sayısı. Antrenman sekmesi ve tüm geçmiş kullanır.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { sessionMinutes } from '@/lib/duration';
import { locale, tx } from '@/lib/i18n';
import { num } from '@/lib/setFormat';
import { makeStyles, useColors } from '@/lib/theme';
import { doneSets, type Session } from '@/lib/workouts';

export function SessionRow({ s, last }: { s: Session; last?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const d = new Date(s.startedAt);
  const min = sessionMinutes(s);
  const info = [
    min ? tx('{0} dk', [min]) : null,
    tx('{0} set', [doneSets(s)]),
    s.volume ? tx('{0} kg', [num(s.volume, 0)]) : null,
  ].filter(Boolean);
  return (
    <PressScale
      onPress={() => router.push({ pathname: '/workout/summary', params: { id: s.id, from: 'history' } })}
      style={[styles.row, !last && styles.line]}>
      <View style={styles.date}>
        <Text raw style={styles.day}>{d.getDate()}</Text>
        <Text raw style={styles.month}>{d.toLocaleDateString(locale(), { month: 'short' })}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={1} style={styles.title}>{s.title}</Text>
        <Text raw numberOfLines={1} style={styles.info}>{info.join(' · ')}</Text>
      </View>
      {!!s.prs?.length && (
        <Row gap={4}>
          <Icon name={{ ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }} size={14} color={colors.gold} />
          <Text raw style={styles.pr}>{s.prs.length}</Text>
        </Row>
      )}
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} color={colors.textDim} />
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, minHeight: 60 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.border },
  date: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAlt },
  day: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 20, color: colors.text },
  month: { fontFamily: fonts.body, fontSize: 11, lineHeight: 14, color: colors.textMuted },
  title: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  info: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  pr: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.gold },
}));
