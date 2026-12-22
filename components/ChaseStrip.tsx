// Lig kartının altında iki eş sütun: önündeki ve arkandaki kişi, puan farkıyla.
// Dokununca profili açılır; düello ve takip orada.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Icon, PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import type { LeagueRow } from '@/lib/competition';
import { tx } from '@/lib/i18n';
import { rivalsOf } from '@/lib/league';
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
          <Icon name={{ ios: 'crown.fill', android: 'crown', web: 'crown' }} size={24} color={colors.fat} />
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
    <View style={{ flex: 1 }}>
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
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, alignItems: 'center' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 36 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  label: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  name: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  diff: { fontFamily: fonts.display, fontSize: 18 },
}));
