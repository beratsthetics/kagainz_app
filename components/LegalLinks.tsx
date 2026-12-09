// Gizlilik politikası ve kullanım şartları linkleri (App Store ve Google Play şartı).
// Adresler berat'ın sitesinde yayınlanacak sayfalardır; değişirse yalnızca burayı güncelle.
import * as WebBrowser from 'expo-web-browser';

import { Text } from '@/components/T';
import { PressScale, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useColors } from '@/lib/theme';

export const LEGAL_URLS = {
  privacy: 'https://tanvogue.xyz/gizlilik',
  terms: 'https://tanvogue.xyz/kullanim-sartlari',
};

export function LegalLinks() {
  const colors = useColors();
  const link = { fontFamily: fonts.body, fontSize: 13, color: colors.textDim, textDecorationLine: 'underline' as const };
  return (
    <Row gap={spacing.md} style={{ justifyContent: 'center' }}>
      <PressScale onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.privacy)} style={{ padding: spacing.sm }}>
        <Text style={link}>Gizlilik politikası</Text>
      </PressScale>
      <PressScale onPress={() => WebBrowser.openBrowserAsync(LEGAL_URLS.terms)} style={{ padding: spacing.sm }}>
        <Text style={link}>Kullanım şartları</Text>
      </PressScale>
    </Row>
  );
}
