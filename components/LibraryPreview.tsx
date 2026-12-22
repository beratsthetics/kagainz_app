// Antrenman sekmesindeki hareket kütüphanesi: arama, kas grubu filtresi ve ilk sonuçlar.
// Tamamı /library ekranında. Kütüphane Pro'ya geçerse (tiers.ts LIBRARY_FREE) kilitli hareketler soluk ve kilitli görünür.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/T';
import { MovementAnim } from '@/components/MovementAnim';
import { Body, Chip, Icon, Input, PressScale, Row, SectionHeader, Tag } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { searchExercises } from '@/lib/exerciseSearch';
import { BUILTIN_MEDIA } from '@/lib/exerciseVideos';
import { useExerciseMediaIds } from '@/lib/exerciseMedia';
import { useExercises } from '@/lib/exerciseCatalog';
import { GROUPS, isHidden, isUnlocked, MUSCLES, type MuscleGroup } from '@/lib/exercises';
import { tx } from '@/lib/i18n';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';

const SHOWN = 3;

export function LibraryPreview() {
  const colors = useColors();
  const styles = useStyles();
  const { tier, isCoach } = useAuth();
  // Koçun videoları Pro'da kalır; ücretsiz üye etiketi kilitli görür.
  const videoLocked = tier === 'free' && !isCoach;
  const withMedia = useExerciseMediaIds();
  const full = hasFeature(tier, 'full_library');
  const all = useExercises(false);
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const [q, setQ] = useState('');
  const visible = useMemo(() => all.filter((e) => !isHidden(e.id)), [all]);
  const list = useMemo(
    () =>
      searchExercises(visible, { q, group }),
    [visible, group, q],
  );

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader
        title="Hareket kütüphanesi"
        action={tx('Tümü ({0})', [visible.length])}
        onAction={() => router.push('/library')}
      />
      {full ? (
        <Body muted style={{ fontSize: 13 }}>
          {tx('{0} hareket, hepsi ücretsiz. Kas haritası ve adım adım anlatımla.', [visible.length])}
        </Body>
      ) : (
        <Body muted style={{ fontSize: 13 }}>
          Ücretsiz pakette başlangıç programının hareketleri açık; tamamı Pro'da.
        </Body>
      )}
      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Hareket, kas ya da ekipman ara"
        returnKeyType="search"
        prefix={
          <Icon
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={18}
            color={colors.textMuted}
          />
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="Tümü" active={!group} onPress={() => setGroup(null)} />
        {GROUPS.map((g) => (
          <Chip key={g} label={g} active={group === g} onPress={() => setGroup(group === g ? null : g)} />
        ))}
      </ScrollView>

      {list.length === 0 ? (
        <Body muted style={{ fontSize: 13, textAlign: 'center', paddingVertical: spacing.md }}>
          {tx('"{0}" için hareket bulunamadı.', [q])}
        </Body>
      ) : (
        list.slice(0, SHOWN).map((e) => {
          const open = isUnlocked(e, full);
          return (
            <PressScale
              key={e.id}
              onPress={() => router.push(open ? `/exercise/${e.id}` : '/plans')}
              style={[styles.row, !open && { opacity: 0.55 }]}>
              {BUILTIN_MEDIA[e.id] ? (
                <Image source={BUILTIN_MEDIA[e.id].poster} style={styles.poster} contentFit="cover" />
              ) : (
                <View style={styles.icon}>
                  <MovementAnim pattern={e.pattern} exerciseId={e.id} size={56} still />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>{e.trName}</Text>
                <Text numberOfLines={1} style={styles.sub}>
                  {`${e.primary.map((m) => tx(MUSCLES[m].name)).join(', ')} · ${tx(e.equipment)}`}
                </Text>
              </View>
              {withMedia.has(e.id) && (
                <Tag
                  color={videoLocked ? colors.textMuted : colors.accentBright}
                  bg={videoLocked ? colors.surfaceAlt : colors.accentSoft}>
                  {videoLocked ? '🔒 Video · Pro' : 'Video'}
                </Tag>
              )}
              <Icon
                name={
                  open
                    ? { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }
                    : { ios: 'lock.fill', android: 'lock', web: 'lock' }
                }
                size={14}
                color={colors.textDim}
              />
            </PressScale>
          );
        })
      )}
      {list.length > SHOWN && (
        <PressScale onPress={() => router.push('/library')} style={styles.more}>
          <Text style={styles.moreText}>{tx('{0} hareket daha', [list.length - SHOWN])}</Text>
        </PressScale>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: {
    width: 56,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  poster: { width: 56, height: 46, borderRadius: radius.md, backgroundColor: '#FFFFFF' },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  more: { alignItems: 'center', paddingVertical: spacing.sm },
  moreText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
}));
