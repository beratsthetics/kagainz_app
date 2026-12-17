// Hayalet modu kartı: antrenmanda geçen seferki kendinle ya da karşılıklı takipleştiğin
// bir arkadaşınla set set hacim yarışı (lib/ghostRace.ts).
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Avatar, Body, Card, PressScale, ProgressBar, Row, Sheet } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useGhostFriends } from '@/lib/competition';
import { ghostRace, pickSelfGhost, toGhost, type GhostExercise } from '@/lib/ghostRace';
import { locale, tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useWorkouts } from '@/lib/workouts';
import { track } from '@/lib/analytics';

type Pick = { kind: 'self' } | { kind: 'friend'; username: string } | { kind: 'off' };

export function GhostBar() {
  const colors = useColors();
  const { active, history } = useWorkouts();
  const [pick, setPick] = useState<Pick>({ kind: 'self' });
  const [open, setOpen] = useState(false);
  const friends = useGhostFriends(open || pick.kind === 'friend');
  const self = useMemo(() => (active ? pickSelfGhost(history, active) : null), [history, active]);

  const ghost: { label: string; exercises: GhostExercise[] } | null = useMemo(() => {
    if (pick.kind === 'self' && self) {
      const day = self.endedAt ? new Date(self.endedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }) : '';
      return { label: tx('Geçen seferki sen · {0}', [day]), exercises: toGhost(self.exercises) };
    }
    if (pick.kind === 'friend') {
      const f = friends?.find((x) => x.username === pick.username);
      if (f) return { label: `@${f.username} · ${f.title}`, exercises: f.exercises };
    }
    return null;
  }, [pick, self, friends]);

  if (!active) return null;
  const race = ghost ? ghostRace(active.exercises, ghost.exercises) : null;
  const diff = race ? Math.round(race.me - race.ghost) : 0;
  const scale = race ? Math.max(race.ghostTotal, race.me, 1) : 1;
  const kg = (n: number) => Math.abs(n).toLocaleString(locale());

  return (
    <>
      <Card>
        <PressScale onPress={() => setOpen(true)} accessibilityLabel={tx('Hayaleti değiştir')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{tx('👻 Hayalet modu')}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright }}>{pick.kind === 'off' ? tx('Aç') : tx('Değiştir')}</Text>
          </Row>
        </PressScale>
        {pick.kind === 'off' ? null : !ghost || !race ? (
          <Body muted style={{ fontSize: 13 }}>
            {pick.kind === 'self' ? 'Karşılaştıracak eski antrenman yok. Bir arkadaşını seç ya da bu antrenmanı bitir, sonraki sefer kendinle yarış.' : friends ? 'Bu arkadaşının karşılaştırılacak antrenmanı bulunamadı. Başka birini seç.' : 'Arkadaşın yükleniyor…'}
          </Body>
        ) : race.shared === 0 ? (
          <Body muted style={{ fontSize: 13 }}>{tx('{0}: ortak hareket yok.', [ghost.label])}</Body>
        ) : (
          <View style={{ gap: 6 }}>
            <Body muted style={{ fontSize: 12 }}>{ghost.label}</Body>
            <Row gap={spacing.sm}>
              <Text style={{ width: 54, fontFamily: fonts.body, fontSize: 12, color: colors.text }}>Sen</Text>
              <View style={{ flex: 1 }}><ProgressBar value={race.me / scale} height={8} /></View>
            </Row>
            <Row gap={spacing.sm}>
              <Text style={{ width: 54, fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>Hayalet</Text>
              <View style={{ flex: 1 }}><ProgressBar value={race.ghost / scale} height={8} color={colors.textDim} /></View>
            </Row>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: diff >= 0 ? colors.success : colors.danger }}>
              {diff > 0 ? tx('{0} kg öndesin 🔥', [kg(diff)]) : diff < 0 ? tx('{0} kg gerideysin. Bir set daha!', [kg(diff)]) : tx('Başa baş')}
            </Text>
          </View>
        )}
      </Card>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Kiminle yarışacaksın?">
        <Choice label={tx('Geçen seferki ben')} sub={self ? self.title : tx('Henüz yok')} onPress={() => (setPick({ kind: 'self' }), setOpen(false))} />
        {(friends ?? []).map((f) => (
          <Choice
            key={f.username}
            avatar={f.avatar_url}
            label={`@${f.username}`}
            sub={tx('{0} · {1}', [f.title, new Date(f.ended_at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })])}
            onPress={() => (track('ghost'), setPick({ kind: 'friend', username: f.username }), setOpen(false))}
          />
        ))}
        {friends?.length === 0 && <Body muted style={{ fontSize: 13 }}>Karşılıklı takipleştiğin ve son 30 günde antrenman yapan arkadaşların burada çıkar.</Body>}
        <Choice label={tx('Kapat')} onPress={() => (setPick({ kind: 'off' }), setOpen(false))} />
      </Sheet>
    </>
  );
}

function Choice({ label, sub, avatar, onPress }: { label: string; sub?: string; avatar?: string | null; onPress: () => void }) {
  const colors = useColors();
  return (
    <PressScale onPress={onPress}>
      <Row gap={spacing.sm} style={{ paddingVertical: spacing.sm, minHeight: 44 }}>
        {avatar !== undefined && <Avatar name={label} path={avatar} size={32} />}
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>{label}</Text>
          {sub ? <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{sub}</Text> : null}
        </View>
      </Row>
    </PressScale>
  );
}
