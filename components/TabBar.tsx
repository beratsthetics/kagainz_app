import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AvatarRing } from '@/components/BadgeMedal';
import { Text } from '@/components/T';
import { Avatar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { shownXp } from '@/lib/levels';
import { tourTarget } from '@/lib/tour';
import { useUnread } from '@/lib/unread';
import { fonts } from '@/constants/theme';
import { makeStyles, useColors } from '@/lib/theme';

// Alt sekme çubuğu: zeminden ayrık, yuvarlak bir kapsül. Her sekmede simge ve adı var; seçili sekmenin
// simgesi dolu bir hapın içinde durur. Sağda ayrı duran tuş üyenin
// fotoğrafıdır ve profili açar.
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useStyles();
  const { session, profile, tier } = useAuth();
  const narrow = useWindowDimensions().width < 350;
  const { total } = useUnread();

  const item = (route: (typeof state.routes)[number]) => {
    const { options } = descriptors[route.key];
    const focused = state.routes[state.index].key === route.key;
    const label = typeof options.title === 'string' ? options.title : route.name;
    function press() {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (route.name === 'profile' && !session) return askAccount();
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    }
    const color = focused ? colors.primaryText : colors.textDim;
    return (
      <Pressable
        key={route.key}
        ref={tourTarget(route.name, press)}
        onPress={press}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        style={route.name === 'profile' ? [styles.profile, narrow && { width: 48 }] : styles.tab}>
        {route.name === 'profile' ? (
          <View style={[styles.photo, focused && styles.photoActive]}>
            <AvatarRing tier={session ? tier : null} xp={shownXp(profile?.xp, profile?.role)} size={30}>
              <Avatar name={profile?.username ?? 'K'} path={profile?.avatar_url} size={30} />
            </AvatarRing>
          </View>
        ) : (
          <View style={[styles.pill, focused && styles.pillActive]}>
            {options.tabBarIcon?.({ focused, color, size: 22 })}
            {route.name === 'community' && total > 0 && (
              <View style={styles.badge}>
                <Text maxFontSizeMultiplier={1} style={styles.badgeText}>
                  {total > 99 ? '99+' : String(total)}
                </Text>
              </View>
            )}
          </View>
        )}
        <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.label, narrow && styles.labelNarrow, { color: focused ? colors.text : colors.textMuted }]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrap, narrow && { paddingHorizontal: 6 }, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.row}>
        <View style={styles.capsule}>{state.routes.filter((r) => r.name !== 'profile').map(item)}</View>
        {state.routes.filter((r) => r.name === 'profile').map(item)}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.background },
  // Beş sekme kapsülün içinde eşit durur; profil tuşu kapsülün sağında ayrıdır.
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  capsule: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 28,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  // Etiketler alttan hizalı: profil tuşunun yazısı da kapsüldeki yazılarla aynı çizgide durur.
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4, gap: 2 },
  pill: { width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primary },
  label: { fontFamily: fonts.bodyBold, fontSize: 10 },
  labelNarrow: { fontSize: 9, letterSpacing: -0.2 },
  // Topluluk sekmesinde okunmamış chat mesajı sayısı.
  badge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 10, color: '#fff' },
  // Kapsülün paddingVertical (6) + sekmenin paddingBottom (4) = 10.
  profile: { width: 58, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10, gap: 2 },
  photo: { padding: 1, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  photoActive: { borderColor: colors.text },
}));
