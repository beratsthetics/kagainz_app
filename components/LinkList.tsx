// Başlıklı bağlantı grupları (profil, topluluk, ilerleme): satır başına simge, ad, isteğe bağlı açıklama ve kilit.
import { router, type Href } from 'expo-router';
import { type ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Card, Icon, Label, PressScale, type IconName } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/lib/theme';

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Label style={{ marginLeft: 4 }}>{title}</Label>
      <Card style={{ gap: 0, paddingVertical: spacing.xs }}>{children}</Card>
    </View>
  );
}

export function LinkRow({ icon, label, href, last, sub, locked }: { icon: IconName; label: string; href: Href; last?: boolean; sub?: string; locked?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressScale onPress={() => router.push(href)} style={[styles.linkRow, !last && styles.linkBorder]}>
      <Icon name={icon} size={18} color={colors.accentBright} />
      <View style={{ flex: 1 }}>
        <Text style={styles.linkText}>{label}</Text>
        {sub ? (
          <Text raw style={styles.linkSub}>
            {sub}
          </Text>
        ) : null}
      </View>
      {locked && <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={13} color={colors.textDim} />}
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} color={colors.textDim} />
    </PressScale>
  );
}

const useStyles = makeStyles((colors) => ({
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, minHeight: 48 },
  linkBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  linkText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  linkSub: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textMuted, marginTop: 4 },
}));
