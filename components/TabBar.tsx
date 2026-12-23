import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { QuickAdd } from '@/components/QuickAdd';
import { Text } from '@/components/T';
import { Icon, tap } from '@/components/ui';
import { translate } from '@/lib/i18n';
import { tourTarget } from '@/lib/tour';
import { useUnread } from '@/lib/unread';
import { fonts } from '@/constants/theme';
import { makeStyles, useColors } from '@/lib/theme';

// Alt sekme çubuğu: zeminden ayrık, yuvarlak bir kapsül. Her sekmede simge ve adı var; seçili sekmenin
// simgesi dolu bir hapın içinde durur. Sağdaki + düğmesi hızlı kayıt penceresini açar.
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useStyles();
  const [quick, setQuick] = useState(false);
  const { total } = useUnread();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.row}>
        <View style={styles.capsule}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const color = focused ? colors.primaryText : colors.textDim;
            const label = typeof options.title === 'string' ? options.title : route.name;
            function press() {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }
            return (
              <Pressable
                key={route.key}
                ref={tourTarget(route.name, press)}
                onPress={press}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                style={styles.tab}>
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
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                  style={[styles.label, { color: focused ? colors.text : colors.textMuted }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          ref={tourTarget('plus', () => setQuick(true))}
          onPress={() => {
            tap();
            setQuick(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={translate('Hızlı kayıt')}
          style={styles.plus}>
          <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={28} color={colors.background} />
        </Pressable>
      </View>
      <QuickAdd visible={quick} onClose={() => setQuick(false)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.background },
  // Beş sekme kapsülün içinde eşit durur; + düğmesi kapsülün sağında ayrı bir daire.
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
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pill: { width: 44, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primary },
  label: { fontFamily: fonts.bodyBold, fontSize: 10 },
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
  plus: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
}));
