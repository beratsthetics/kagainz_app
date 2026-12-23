// Sekme ekranlarının sağ üstündeki zil: okunmamış bildirim sayısı, dokununca bildirim kutusu. Misafirde görünmez.
import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Icon, PressScale } from '@/components/ui';
import { fonts } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { useInbox } from '@/lib/inbox';
import { badgeCount } from '@/lib/inboxView';
import { makeStyles, useColors } from '@/lib/theme';

export function InboxBell() {
  const styles = useStyles();
  const colors = useColors();
  const { session } = useAuth();
  const { unread } = useInbox();
  const badge = badgeCount(unread);
  if (!session) return null;
  return (
    <PressScale
      onPress={() => router.push('/inbox')}
      accessibilityRole="button"
      accessibilityLabel={badge ? tx('Bildirimler, {0} yeni', [badge]) : tx('Bildirimler')}
      style={styles.button}>
      <Icon name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }} size={20} color={colors.text} />
      {badge && (
        <View style={styles.badge}>
          <Text raw maxFontSizeMultiplier={1} style={styles.badgeText}>{badge}</Text>
        </View>
      )}
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  button: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 15, color: '#fff' },
}));
