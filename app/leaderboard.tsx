import { useTrack } from '@/lib/analytics';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import { AvatarRing } from '@/components/BadgeMedal';
import { CompetitionTabs } from '@/components/CompetitionTabs';
import { Avatar, Body, Button, Card, Chip, EmptyState, PressScale, Reveal, Row, Screen, Segmented, SkeletonList, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useLeaderboard, useLeaderboardVisible, type Board, type LeaderRow } from '@/lib/leaderboard';
import { makeStyles, useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';
import { valueToPass } from '@/lib/league';

// Haftalık puan sıralaması Lig ekranında, aylık olanı Sezon ekranında; burada sadece seri ve meydan okuma.
type ScreenBoard = Exclude<Board, 'week'>;
const BOARDS: Record<ScreenBoard, { label: string; unit: string; hint: string }> = {
  streak: { label: 'Seri', unit: 'gün', hint: 'Üst üste kayıt girilen gün sayısı.' },
  challenge: { label: 'Meydan okuma', unit: 'tamamlandı', hint: 'Bugüne kadar tamamlanan haftalık meydan okumalar.' },
};
const MEDAL = ['🥇', '🥈', '🥉'];

export default function LeaderboardScreen() {
  useTrack('leaderboard');
  const styles = useStyles();
  const colors = useColors();
  const { session, profile } = useAuth();
  const [board, setBoard] = useState<ScreenBoard>('streak');
  const [friends, setFriends] = useState(false);
  const { rows, error } = useLeaderboard(board, friends);
  const [visible, setVisible] = useLeaderboardVisible();
  const info = BOARDS[board];

  if (!session || !profile?.username) {
    return (
      <Screen edges={[]}>
        <CompetitionTabs value="leaderboard" />
        <EmptyState
          icon={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }}
          title="Sıralamaya katıl"
          body="Sıralamada yer almak için giriş yap ve bir kullanıcı adı seç."
        />
        <Button title={session ? 'Kullanıcı adı seç' : 'Giriş yap'} arrow onPress={() => router.push(session ? '/auth/username' : '/auth')} />
      </Screen>
    );
  }

  const top = rows?.filter((r) => r.rank <= 3).slice(0, 3) ?? [];
  const rest = rows?.filter((r) => !top.includes(r) && r.rank <= 50) ?? [];
  const me = rows?.find((r) => r.is_me);
  const toPass = rows ? valueToPass(rows) : null;

  return (
    <Screen edges={[]}>
      <CompetitionTabs value="leaderboard" />
      <Reveal index={1}>
        <Segmented
          options={(Object.keys(BOARDS) as ScreenBoard[]).map((b) => ({ value: b, label: BOARDS[b].label }))}
          value={board}
          onChange={setBoard}
        />
        <Row gap={spacing.xs} style={{ marginTop: spacing.sm }}>
          <Chip label="Herkes" active={!friends} onPress={() => setFriends(false)} />
          <Chip label="Takip ettiklerim" active={friends} onPress={() => setFriends(true)} />
          <View style={{ flex: 1 }} />
          <PressScale onPress={() => router.push('/friends')}>
            <Text style={styles.link}>Arkadaş bul →</Text>
          </PressScale>
        </Row>
        <Body muted style={{ fontSize: 13, marginTop: spacing.sm }}>
          {info.hint}
        </Body>
      </Reveal>

      {!visible && (
        <Card style={{ borderColor: colors.accent }}>
          <Body style={{ fontSize: 14 }}>Sıralamada gizlisin. Başkaları seni listede görmüyor.</Body>
          <Button title="Beni göster" variant="outline" onPress={() => setVisible(true)} />
        </Card>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {rows == null ? (
        <SkeletonList count={6} />
      ) : rows.length === 0 && !error ? (
        <EmptyState
          icon={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }}
          title="Henüz kimse yok"
          body={friends ? 'Takip ettiğin kimse bu listede değil. Arkadaş bul ve takip et.' : 'İlk sırayı kapmak için bugün bir öğün gir ya da antrenman bitir.'}
        />
      ) : (
        <View key={`${board}-${friends}`} style={{ gap: spacing.md }}>
          {/* Kendi yerin en üstte tek satır; aşağıda aramak gerekmez. */}
          {me && (
            <Row gap={spacing.md} style={styles.mine}>
              <Text raw style={styles.mineRank}>{`${me.rank}.`}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>Senin sıran</Text>
                <Text style={styles.unit}>
                  {toPass == null
                    ? tx('Zirvedesin.')
                    : tx(board === 'streak' ? 'Bir üst sıra için {0} gün daha' : 'Bir üst sıra için {0} meydan okuma daha', [toPass])}
                </Text>
              </View>
              <Text style={styles.value}>
                {me.value} <Text style={styles.unit}>{info.unit}</Text>
              </Text>
            </Row>
          )}
          {top.length > 0 && <Podium rows={top} unit={info.unit} />}
          <View style={{ gap: spacing.xs }}>
            {rest.map((r, i) => (
              <Animated.View key={r.user_id} entering={FadeInDown.delay(i * 35).duration(260)}>
                <RowItem row={r} unit={info.unit} />
              </Animated.View>
            ))}
          </View>
          {!me && visible && (
            <Body muted style={{ fontSize: 13, textAlign: 'center' }}>{tx('Henüz bu listede değilsin. {0}', [tx(board === 'streak' ? 'Bugün kayıt gir, serin başlasın.' : 'Bu haftanın meydan okumasını tamamla.')])}</Body>
          )}
        </View>
      )}
    </Screen>
  );
}

function openProfile(r: LeaderRow) {
  router.push({ pathname: '/u/[username]', params: { username: r.username } });
}

function Podium({ rows, unit }: { rows: LeaderRow[]; unit: string }) {
  const styles = useStyles();
  const colors = useColors();
  // 2. solda, 1. ortada, 3. sağda.
  const order = [rows[1], rows[0], rows[2]];
  const heights = [116, 144, 104];
  return (
    <Row style={{ alignItems: 'flex-end', gap: spacing.sm }}>
      {order.map((r, i) =>
        r ? (
          <Animated.View key={r.user_id} entering={FadeInUp.delay(120 + i * 90).springify()} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
            <PressScale onPress={() => openProfile(r)}>
              <AvatarRing tier={r.tier} size={i === 1 ? 68 : 54}>
                <Avatar name={r.username} path={r.avatar_url} size={i === 1 ? 68 : 54} />
              </AvatarRing>
            </PressScale>
            {/* Tüm isimler aynı renkte; kendi yerin "Sen" diye yazar. Madalya avatarın üstüne binmesin diye basamakta. */}
            <Text style={styles.podiumName} numberOfLines={1}>
              {r.is_me ? tx('Sen') : `@${r.username}`}
            </Text>
            <View style={[styles.step, { height: heights[i] }, i === 1 && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
              <Text style={styles.medal}>{MEDAL[r.rank - 1] ?? ''}</Text>
              <Text style={styles.stepValue}>{r.value}</Text>
              <Text style={styles.stepUnit}>{unit}</Text>
            </View>
          </Animated.View>
        ) : (
          <View key={i} style={{ flex: 1 }} />
        ),
      )}
    </Row>
  );
}

function RowItem({ row, unit }: { row: LeaderRow; unit: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <PressScale onPress={() => openProfile(row)}>
      <View style={[styles.row, row.is_me && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
        <Text style={styles.rank}>{row.rank}</Text>
        <AvatarRing tier={row.tier} size={36} still>
          <Avatar name={row.username} path={row.avatar_url} size={36} />
        </AvatarRing>
        <View style={{ flex: 1, gap: 4 }}>
          <Text raw style={styles.name} numberOfLines={1}>
            {`@${row.username}${row.is_me ? tx(' (sen)') : ''}`}
          </Text>
          {row.tier !== 'free' && <TierBadge tier={row.tier} />}
        </View>
        <Text style={styles.value}>
          {row.value} <Text style={styles.unit}>{unit}</Text>
        </Text>
      </View>
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  mine: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  mineRank: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
  medal: { fontSize: 20, lineHeight: 26 },
  podiumName: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.text, maxWidth: '100%' },
  step: {
    alignSelf: 'stretch',
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  stepValue: { fontFamily: fonts.display, fontSize: 30, color: colors.text },
  stepUnit: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rank: { width: 26, fontFamily: fonts.display, fontSize: 18, color: colors.textMuted, textAlign: 'center' },
  name: { fontFamily: fonts.bodyBold, fontSize: 14.5, color: colors.text },
  value: { fontFamily: fonts.display, fontSize: 20, color: colors.text },
  unit: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textMuted },
}));
