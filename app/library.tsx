import { useTrack } from '@/lib/analytics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/T';

import { ExerciseMediaView } from '@/components/ExerciseMediaView';
import { MovementAnim } from '@/components/MovementAnim';
import { Body, Button, Chip, Icon, Input, PressScale, Row, Screen, Tag, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useExerciseMedia, useExerciseMediaIds } from '@/lib/exerciseMedia';
import { BUILTIN_MEDIA } from '@/lib/exerciseVideos';
import { useExercises } from '@/lib/exerciseCatalog';
import { exerciseById, GROUPS, isHidden, isUnlocked, MUSCLES, type Equipment, type MuscleGroup, type Pattern } from '@/lib/exercises';
import { makeStyles, useColors } from '@/lib/theme';
import { EQUIPMENT, searchExercises } from '@/lib/exerciseSearch';
import { setText } from '@/lib/setFormat';
import { hasFeature } from '@/lib/tiers';
import { useWorkouts } from '@/lib/workouts';
import { tx } from '@/lib/i18n';

export default function LibraryScreen() {
  const colors = useColors();
  const withMedia = useExerciseMediaIds();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { tier, isCoach } = useAuth();
  const { addExercise, swapExercise, active, records } = useWorkouts();
  // pick: antrenmana hareket ekleme (birden çok seçilir). swap: süren antrenmandaki hareketin sırası; tek dokunuşla değişir.
  const { pick, swap } = useLocalSearchParams<{ pick?: string; swap?: string }>();
  const swapping = swap != null ? active?.exercises[Number(swap)] : undefined;
  const swapEx = swapping && exerciseById(swapping.exerciseId);
  const [picked, setPicked] = useState<string[]>([]);
  useTrack('library');
  const [group, setGroup] = useState<MuscleGroup | null>(swapEx ? MUSCLES[swapEx.primary[0]].group : null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [q, setQ] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const full = hasFeature(tier, 'full_library');
  // Kaldırılan hareketler listede görünmez; koç onları ayrı sekmede görüp geri ekleyebilir.
  const all = useExercises(isCoach);
  const hiddenCount = all.filter((e) => isHidden(e.id)).length;
  const hiddenTab = showHidden && hiddenCount > 0;

  const list = useMemo(
    () =>
      searchExercises(
        all.filter((e) => (hiddenTab ? isHidden(e.id) : !isHidden(e.id)) && e.id !== swapEx?.id),
        { q, group, equipment },
      ).sort(
        (a, b) =>
          Number(isUnlocked(b, full)) - Number(isUnlocked(a, full)) ||
          // Değiştirirken aynı ana kası çalıştıranlar üstte.
          (swapEx ? Number(b.primary[0] === swapEx.primary[0]) - Number(a.primary[0] === swapEx.primary[0]) : 0),
      ),
    [all, group, equipment, q, full, hiddenTab, swapEx],
  );
  const filtered = !!q || !!group || !!equipment;

  return (
    <View style={{ flex: 1 }}>
    <Screen edges={[]}>
      {swapEx && (
        <Body muted raw style={{ fontSize: 13 }}>{tx('{0} yerine ne yapacaksın? Hedefin ve set sayın korunur.', [swapEx.trName])}</Body>
      )}
      {!full && (
        <Row gap={spacing.sm} style={styles.banner}>
          <Body style={{ flex: 1, fontSize: 13 }}>Ücretsiz pakette başlangıç programının hareketleri açık. Tamamı için:</Body>
          <PressScale onPress={() => router.push('/plans')}>
            <TierBadge tier="pro" />
          </PressScale>
        </Row>
      )}
      {isCoach && !pick && !swap && (
        <Button title="Yeni hareket ekle" variant="outline" icon={{ ios: 'plus', android: 'add', web: 'add' }} onPress={() => router.push('/coach/exercise-new')} />
      )}
      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Hareket, kas ya da ekipman ara"
        returnKeyType="search"
        autoCorrect={false}
        prefix={<Icon name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={18} color={colors.textMuted} />}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="Tümü" active={!group && !hiddenTab} onPress={() => (setGroup(null), setShowHidden(false))} />
        {GROUPS.map((g) => (
          <Chip key={g} label={g} active={group === g && !hiddenTab} onPress={() => (setGroup(g), setShowHidden(false))} />
        ))}
        {isCoach && !pick && hiddenCount > 0 && (
          <Chip label={`Kaldırılanlar (${hiddenCount})`} active={hiddenTab} onPress={() => (setGroup(null), setShowHidden(true))} />
        )}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {EQUIPMENT.map((x) => (
          <Chip key={x} label={x} active={equipment === x} onPress={() => setEquipment(equipment === x ? null : x)} />
        ))}
      </ScrollView>
      <Row style={{ justifyContent: 'space-between', minHeight: 24 }}>
        <Body muted raw style={{ fontSize: 13 }}>{tx('{0} hareket', [list.length])}</Body>
        {filtered && (
          <PressScale onPress={() => (setQ(''), setGroup(null), setEquipment(null))}>
            <Text style={styles.clear}>Filtreleri temizle</Text>
          </PressScale>
        )}
      </Row>

      {list.length === 0 && (
        <Body muted style={{ fontSize: 14, textAlign: 'center', paddingVertical: spacing.md }}>
          Bu filtrelerle hareket yok. Kelimeyi kısalt ya da filtreyi kaldır.
        </Body>
      )}
      {list.map((e) => {
        const open = isUnlocked(e, full);
        const on = picked.includes(e.id);
        const rec = records[e.id];
        return (
          <PressScale
            key={e.id}
            onPress={() => {
              if (!open) return router.push('/plans');
              if (swapping) {
                swapExercise(Number(swap), e.id);
                return router.back();
              }
              if (pick) return setPicked((p) => (on ? p.filter((x) => x !== e.id) : [...p, e.id]));
              router.push(`/exercise/${e.id}`);
            }}
            style={[styles.item, on && { borderColor: colors.accent, backgroundColor: colors.accentSoft }, (!open || isHidden(e.id)) && { opacity: 0.55 }]}>
            <Thumb exerciseId={e.id} pattern={e.pattern} canView={isCoach || tier !== 'free'} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.name}>{e.trName}</Text>
              <Text raw style={styles.muscles} numberOfLines={1}>
                {[(rec ? e.primary.slice(0, 1) : e.primary).map((m) => tx(MUSCLES[m].name)).join(', '), rec ? tx('En iyi {0}', [setText(e.id, rec.kg, rec.reps)]) : null].filter(Boolean).join(' · ')}
              </Text>
              <Row gap={8}>
                <Tag color={colors.textMuted} bg={colors.surfaceAlt}>
                  {e.equipment}
                </Tag>
                {isHidden(e.id) && (
                  <Tag color={colors.danger} bg={`${colors.danger}1F`}>
                    Kaldırıldı
                  </Tag>
                )}
                {withMedia.has(e.id) && (
                  <Tag color={tier === 'free' && !isCoach ? colors.textMuted : colors.accentBright} bg={tier === 'free' && !isCoach ? colors.surfaceAlt : colors.accentSoft}>
                    {tier === 'free' && !isCoach ? '🔒 Video · Pro' : 'Video'}
                  </Tag>
                )}
                {e.free && !full && (
                  <Tag color={colors.success} bg={colors.successSoft}>
                    Ücretsiz
                  </Tag>
                )}
              </Row>
            </View>
            <Icon
              name={
                !open
                  ? { ios: 'lock.fill', android: 'lock', web: 'lock' }
                  : swapping
                    ? { ios: 'arrow.left.arrow.right', android: 'swap_horiz', web: 'swap_horiz' }
                    : on
                    ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                    : pick
                    ? { ios: 'plus.circle', android: 'add_circle_outline', web: 'add_circle_outline' }
                    : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }
              }
              size={(pick || swapping) && open ? 24 : 16}
              color={(pick || swapping) && open ? colors.accentBright : colors.textDim}
            />
          </PressScale>
        );
      })}
      {picked.length > 0 && <View style={{ height: 80 }} />}
    </Screen>
    {picked.length > 0 && (
      <View style={[styles.footer, { paddingBottom: spacing.md + insets.bottom }]}>
        <Button
          title={tx('{0} hareketi ekle', [picked.length])}
          onPress={() => {
            picked.forEach((id) => addExercise(id));
            router.back();
          }}
        />
      </View>
    )}
    </View>
  );
}

// Hareketin kapağı: koçun yüklediği video küçük ve sessiz oynar, resim/GIF gösterilir (ücretli üye ve koç görür); yoksa uygulamayla gelen
// videonun kapak karesi, o da yoksa çizim animasyonu.
function Thumb({ exerciseId, pattern, canView }: { exerciseId: string; pattern: Pattern; canView: boolean }) {
  const styles = useStyles();
  const { media, url } = useExerciseMedia(exerciseId, canView);
  if (media && url) {
    return (
      <View style={styles.poster}>
        <ExerciseMediaView url={url} kind={media.kind} size={86} height={70} interactive={false} />
      </View>
    );
  }
  if (BUILTIN_MEDIA[exerciseId]) return <Image source={BUILTIN_MEDIA[exerciseId].poster} style={styles.poster} contentFit="cover" />;
  return (
    <View style={styles.thumb}>
      <MovementAnim pattern={pattern} exerciseId={exerciseId} size={86} still />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  poster: { width: 86, height: 70, borderRadius: radius.md, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  thumb: {
    width: 86,
    height: 70,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  clear: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md, paddingTop: spacing.md, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  muscles: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
}));
