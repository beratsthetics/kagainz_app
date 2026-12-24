// Gizlilik politikası ve kullanım şartları linkleri (App Store ve Google Play şartı).
// Metinler uygulamanın içinde: app/legal/privacy.tsx ve app/legal/terms.tsx.
import { router } from 'expo-router';
import { Linking } from 'react-native';

import { Text } from '@/components/T';
import { PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { SUPPORT_EMAIL } from '@/lib/moderation';
import { useColors } from '@/lib/theme';

export function LegalLinks() {
  const colors = useColors();
  const link = { fontFamily: fonts.body, fontSize: 13, color: colors.textDim, textDecorationLine: 'underline' as const };
  return (
    <Row gap={spacing.md} style={{ justifyContent: 'center' }}>
      <PressScale onPress={() => router.push('/legal/privacy')} style={{ padding: spacing.sm }}>
        <Text style={link}>Gizlilik politikası</Text>
      </PressScale>
      <PressScale onPress={() => router.push('/legal/terms')} style={{ padding: spacing.sm }}>
        <Text style={link}>Kullanım şartları</Text>
      </PressScale>
      <PressScale onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={{ padding: spacing.sm }}>
        <Text style={link}>İletişim</Text>
      </PressScale>
    </Row>
  );
}
