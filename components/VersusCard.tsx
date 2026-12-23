// Başkasının profilinde "sen ve o": haftalık puan, antrenman, ortak rekorlar ve aranızdaki düellolar.
// Kişi sıralamada gizliyse sayılar gelmez; düello yaptıysanız yalnızca sonuçlar görünür.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Label, PressScale, Reveal, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { versusRows, type AthleteStats, type VersusRow } from '@/lib/athlete';
import { useDuels } from '@/lib/competition';
import { exerciseById } from '@/lib/exercises';
import { locale, tx } from '@/lib/i18n';
import { duelRecord, duelState } from '@/lib/league';
import { useAthleteStats } from '@/lib/social';
import { makeStyles, useColors } from '@/lib/theme';

const LABELS: Record<string, string> = { week: 'Haftalık puan', workouts: 'Antrenman' };

export function VersusCard({ me, username, theirs }: { me: string; username: string; theirs: AthleteStats | null | undefined }) {
  const styles = useStyles();
  const colors = useColors();
  const { stats: mine } = useAthleteStats(me);
  const { duels } = useDuels();
  const rows = versusRows(mine, theirs);
  const now = new Date();
  const ours = (duels ?? []).filter((d) => d.them_username === username);
  const live = ours.find((d) => duelState(d, now) === 'live');
  const rec = duelRecord(ours, now);
  const finished = rec.won + rec.lost + rec.draw > 0;
  const dueled = finished || live != null;
  if (!rows.length && !dueled) return null;

  return (
    <Reveal index={2}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <View style={[styles.dot, { backgroundColor: colors.accent }]} />
            <Label>Sen</Label>
          </Row>
          <Row gap={6} style={{ flexShrink: 1 }}>
            <View style={[styles.dot, { backgroundColor: colors.silver }]} />
            <Text raw numberOfLines={1} style={styles.them}>{`@${username}`}</Text>
          </Row>
        </Row>
        {rows.map((r) => (
          <Line key={r.key} row={r} />
        ))}
        {dueled && (
          <PressScale onPress={() => router.push('/duel')}>
            <View style={[{ gap: spacing.xs }, rows.length > 0 && styles.divider]}>
              {live && (
                <Row style={styles.duel}>
                  <Text style={styles.label}>Süren düello</Text>
                  <Text raw style={styles.record}>{`${live.my_points} : ${live.their_points}`}</Text>
                </Row>
              )}
              {finished && (
                <Row style={styles.duel}>
                  <Text style={styles.label}>Biten düellolar</Text>
                  <Text style={styles.record}>{tx('{0} galibiyet · {1} mağlubiyet', [rec.won, rec.lost])}</Text>
                </Row>
              )}
            </View>
          </PressScale>
        )}
      </Card>
    </Reveal>
  );
}

// İki değer ve aralarında paylaşılan çubuk; önde olanın rakamı parlak.
function Line({ row }: { row: VersusRow }) {
  const styles = useStyles();
  const colors = useColors();
  const unit = row.exerciseId ? ' kg' : '';
  const show = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 1 }) + unit;
  const label = row.exerciseId ? (exerciseById(row.exerciseId)?.trName ?? row.exerciseId) : LABELS[row.key];
  const empty = row.mine + row.theirs === 0;
  return (
    <View style={{ gap: 6 }}>
      <Row gap={spacing.sm}>
        <Text raw style={[styles.value, row.mine >= row.theirs && { color: colors.text }]}>{show(row.mine)}</Text>
        <Text numberOfLines={1} style={[styles.label, { flex: 1, textAlign: 'center' }]}>{label}</Text>
        <Text raw style={[styles.value, { textAlign: 'right' }, row.theirs >= row.mine && { color: colors.text }]}>{show(row.theirs)}</Text>
      </Row>
      <Row gap={3}>
        <View style={[styles.bar, { flex: empty ? 1 : row.mine, backgroundColor: empty ? colors.surfaceHigh : colors.accent }]} />
        <View style={[styles.bar, { flex: empty ? 1 : row.theirs, backgroundColor: empty ? colors.surfaceHigh : colors.silver }]} />
      </Row>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  them: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  value: { width: 84, fontFamily: fonts.display, fontSize: 18, color: colors.textMuted },
  label: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  record: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  bar: { height: 6, borderRadius: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  duel: { justifyContent: 'space-between' },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
}));
