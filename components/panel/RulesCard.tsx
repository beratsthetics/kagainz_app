// Puan ve sıralama kuralları: lig (haftalık) ve sezon (aylık) aynı puanlardan oluşur.
// Kurallar sunucuda (0031_competition.sql award_points/submit_*) sabittir; değiştirmek için SQL gerekir.
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Card, Label, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { POINT_LIMITS, POINT_RULES } from '@/lib/league';
import { useColors } from '@/lib/theme';

export function RulesCard({ admin }: { admin?: boolean }) {
  const colors = useColors();
  return (
    <Card>
      <Label>Sıralama neye göre?</Label>
      <Body style={{ fontSize: 14 }}>Sıralama, uygulamada kazanılan puanla yapılır. Puanı sunucu hesaplar, telefondan değiştirilemez.</Body>
      <View style={{ gap: 6 }}>
        {POINT_RULES.map(([k, label, rule]) => (
          <Row key={k} style={{ justifyContent: 'space-between', gap: spacing.md, paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{label}</Text>
            <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{rule}</Text>
          </Row>
        ))}
      </View>
      <Body muted style={{ fontSize: 12 }}>{POINT_LIMITS}</Body>
      <Body muted style={{ fontSize: 12 }}>
        Haftalık lig: 25 kişilik grup, ilk 5 yükselir (küçük grupta grubun üçte biri), son 5 düşer. Hafta boyunca hiç puan almayan bir lig düşer. Aylık sezon: ayın toplam puanı. Eşitlikte o puana önce ulaşan öne geçer.
      </Body>
      {admin && (
        <Body muted style={{ fontSize: 12 }}>
          Puan değerlerini değiştirmek istersen söyle: sunucu kuralı ve bu tablo birlikte güncellenir (hile korumaları da orada).
        </Body>
      )}
    </Card>
  );
}
