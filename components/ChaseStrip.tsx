// Lig kartının altında iki eş sütun: önündeki ve arkandaki kişi, puan farkıyla.
// Kişiye dokununca profili açılır; altındaki düğme tek dokunuşla düello daveti gönderir (0061).
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { inviteDuel, useDuels, type LeagueRow } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { duelState, rivalsOf } from '@/lib/league';
import { makeStyles, useColors } from '@/lib/theme';

// Arkandaki bu kadar yaklaştıysa farkı uyarı rengiyle yaz: bir antrenman geçmesine yeter.
const CLOSE = 25;

export function ChaseStrip({ rows }: { rows: LeagueRow[] }) {
  const styles = useStyles();
  const colors = useColors();
  const r = rivalsOf(rows);
  if (!r || (!r.ahead && !r.behind)) return null;
  const { ahead, behind } = r;
  return (
    <Row gap={spacing.md} style={styles.wrap}>
      {ahead ? (
        <Side row={ahead} label="Önünde" diff={`+${ahead.points - r.me.points}`} tone={colors.text} />
      ) : (
        <View style={styles.side}>
          <Icon name={{ ios: 'crown.fill', android: 'crown', web: 'crown' }} size={24} color={colors.gold} />
          <Text style={[styles.name, { flex: 1 }]}>Zirvedesin</Text>
        </View>
      )}
      <View style={styles.divider} />
      {behind ? (
        <Side
          row={behind}
          label="Arkanda"
          diff={`−${r.me.points - behind.points}`}
          tone={r.me.points - behind.points <= CLOSE ? colors.danger : colors.text}
        />
      ) : (
        <View style={styles.side}>
          <Text style={[styles.label, { flex: 1 }]}>Arkanda kimse yok</Text>
        </View>
      )}
    </Row>
  );
}

function Side({ row, label, diff, tone }: { row: LeagueRow; label: string; diff: string; tone: string }) {
  const styles = useStyles();
  return (
    <View style={{ flex: 1, gap: spacing.sm }}>
      <PressScale
        accessibilityLabel={`${tx(label)}: ${row.username ? `@${row.username}` : tx('Üye')}, ${diff}`}
        onPress={() => row.username && router.push({ pathname: '/u/[username]', params: { username: row.username } })}>
        <View style={styles.side}>
          <Avatar name={row.username} path={row.avatar_url} size={32} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>{label}</Text>
            <Text raw numberOfLines={1} style={styles.name}>{row.username ? `@${row.username}` : tx('Üye')}</Text>
          </View>
          <Text raw style={[styles.diff, { color: tone }]}>{diff}</Text>
        </View>
      </PressScale>
      <DuelButton userId={row.user_id} />
    </View>
  );
}

function DuelButton({ userId }: { userId: string }) {
  const styles = useStyles();
  const colors = useColors();
  const { duels } = useDuels();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();
  const current = duels?.find((d) => d.them_id === userId && ['live', 'open'].includes(duelState(d, now)));
  const label = !current ? 'Düello' : duelState(current, now) === 'live' ? 'Düello sürüyor' : current.incoming ? 'Seni çağırdı' : 'Davet gitti';

  async function press() {
    if (current) return router.push('/duel');
    setBusy(true);
    setError(null);
    const r = await inviteDuel(userId);
    setBusy(false);
    if (r.error) setError(r.error);
  }

  return (
    <View style={{ gap: 4 }}>
      <PressScale onPress={press} disabled={busy || duels == null} accessibilityRole="button" accessibilityLabel={tx(current ? label : 'Düelloya çağır')}>
        <View style={[styles.duel, { opacity: busy ? 0.5 : 1 }]}>
          <Icon name={{ ios: 'bolt.fill', android: 'bolt', web: 'bolt' }} size={14} color={current ? colors.textMuted : colors.accentBright} />
          <Text style={[styles.duelText, current && { color: colors.textMuted }]}>{label}</Text>
        </View>
      </PressScale>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, alignItems: 'flex-start' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 36 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  label: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  name: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  duel: { height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong },
  duelText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  error: { fontFamily: fonts.body, fontSize: 12, color: colors.danger },
  diff: { fontFamily: fonts.display, fontSize: 18 },
}));
