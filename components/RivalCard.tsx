// Ligde senden hemen önceki ve sonraki kişi: kimi geçeceğin ve kimin seni kovaladığı.
// Satıra dokununca profil açılır. Sunucu düello davetini yalnızca takip ilişkisi varsa kabul eder (0040),
// bu yüzden takipleşmediğin rakipte önce "Takip et", sonra "Düello" görünür.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AvatarRing } from '@/components/BadgeMedal';
import { Text } from '@/components/T';
import { Avatar, Card, Label, PressScale, Row } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { inviteDuel, type LeagueRow } from '@/lib/competition';
import { useAuth } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { rivalsOf } from '@/lib/league';
import { setFollowing, useFollowList } from '@/lib/social';
import { makeStyles, useColors } from '@/lib/theme';

// Arkandaki bu farkın altındaysa "seni kovalıyor" uyarısı çıkar.
const CHASE = 20;

export function RivalCard({ rows }: { rows: LeagueRow[] }) {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const me = session?.user.id;
  const following = useFollowList(me, 'following').rows;
  const followers = useFollowList(me, 'followers').rows;
  const [followed, setFollowed] = useState<Set<string>>(new Set());
  const r = rivalsOf(rows);
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!r || (!r.ahead && !r.behind)) return null;

  const linked = (id: string) => followed.has(id) || [...(following ?? []), ...(followers ?? [])].some((u) => u.id === id);

  async function follow(id: string) {
    if (!me) return;
    setBusy(id);
    setErr(null);
    const e = await setFollowing(me, id, true);
    setBusy(null);
    if (e) return setErr(e);
    setFollowed((prev) => new Set(prev).add(id));
  }

  async function duel(id: string) {
    setBusy(id);
    setErr(null);
    const res = await inviteDuel(id);
    setBusy(null);
    if (res.error) return setErr(res.error);
    setSent((prev) => new Set(prev).add(id));
  }

  function line(row: LeagueRow, text: string, tone: string, duelable: boolean) {
    const name = row.username ? `@${row.username}` : tx('Üye');
    return (
      <Row gap={spacing.sm} style={{ alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <PressScale
            onPress={() =>
              row.username && router.push({ pathname: '/u/[username]', params: { username: row.username } })
            }>
            <Row gap={spacing.sm} style={{ alignItems: 'center' }}>
              <AvatarRing tier={row.tier} size={36} still>
                <Avatar name={row.username} path={row.avatar_url} size={36} />
              </AvatarRing>
              <View style={{ flex: 1, gap: 2 }}>
                <Text raw numberOfLines={1} style={styles.name}>
                  {name}
                </Text>
                <Text style={[styles.sub, { color: tone }]}>{text}</Text>
              </View>
            </Row>
          </PressScale>
        </View>
        {duelable &&
          following != null &&
          followers != null &&
          (sent.has(row.user_id) ? (
            <Text style={styles.sent}>{tx('Davet gitti')}</Text>
          ) : (
            <PressScale
              disabled={busy != null}
              onPress={() => (linked(row.user_id) ? duel(row.user_id) : follow(row.user_id))}
              accessibilityLabel={linked(row.user_id) ? tx('Düelloya çağır') : tx('Takip et')}>
              <View style={styles.pill}>
                <Text style={styles.pillText}>{busy === row.user_id ? '…' : linked(row.user_id) ? tx('Düello') : tx('Takip et')}</Text>
              </View>
            </PressScale>
          ))}
      </Row>
    );
  }

  const chased = r.behind != null && r.lead != null && r.lead <= CHASE;
  return (
    <Card>
      <Label>Rakiplerin</Label>
      {r.ahead && line(r.ahead, tx('Onu geçmek için {0} puan', [r.gap ?? 0]), colors.accentBright, !!r.ahead.username)}
      {r.behind &&
        line(
          r.behind,
          r.lead === 0
            ? tx('Seninle aynı puanda')
            : chased
              ? tx('Seni {0} puanla kovalıyor', [r.lead ?? 0])
              : tx('{0} puan gerisinde', [r.lead ?? 0]),
          chased ? colors.danger : colors.textMuted,
          !!r.behind.username,
        )}
      {err && <Text style={[styles.sub, { color: colors.danger }]}>{err}</Text>}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.bodyBold, fontSize: 13 },
  pill: {
    height: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  sent: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.success },
}));
