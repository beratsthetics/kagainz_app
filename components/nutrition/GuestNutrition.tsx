import { router } from 'expo-router';
import { View } from 'react-native';

import { MacroLine } from '@/components/bits';
import { ProfileButton } from '@/components/ProfileButton';
import { Text } from '@/components/T';
import { Body, Button, Card, Heading, IconBox, Label, Reveal, Row, Screen, ScreenHeader, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { locale, tx } from '@/lib/i18n';
import { parseMeal, sumMacros } from '@/lib/macros';
import { useColors } from '@/lib/theme';

const BENEFITS: [string, IconName][] = [
  ['Boyuna, kilona ve amacına göre günlük kalori ve makro hedefi', { ios: 'target', android: 'my_location', web: 'my_location' }],
  ['"3 yumurta, 1 dilim ekmek" yaz, makroları saniyede hesaplansın', { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }],
  ['Barkod okut, Türk yemeklerinde ve market ürünlerinde ara', { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }],
  ['Haftalık özetinde hangi gün hedefi tutturduğunu gör', { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }],
];

// Girişsiz Beslenme: kilit ikonu yerine uygulamanın gerçek hesabıyla çalışılmış bir örnek gösterir.
export function GuestNutrition() {
  const colors = useColors();
  const example = tx('3 yumurta, 2 dilim ekmek, 1 bardak süt');
  const lines = parseMeal(example);
  const total = sumMacros(lines);
  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader title="Beslenme" right={<ProfileButton />} />
      </Reveal>
      <Reveal index={1}>
        <Card glow>
          <Label>Örnek: sen yaz, o hesaplasın</Label>
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
            <Text raw style={{ fontFamily: fonts.body, fontSize: 16, color: colors.text }}>
              {example}
            </Text>
          </View>
          {lines.map((l) => (
            <Row key={l.input} style={{ justifyContent: 'space-between' }}>
              <Body raw style={{ flex: 1, fontSize: 14 }}>
                {`${l.input} · ${Math.round(l.grams)} g`}
              </Body>
              <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>
                {tx('{0} kcal', [l.macros.kcal])}
              </Text>
            </Row>
          ))}
          <Row style={{ alignItems: 'flex-end', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
            <Text raw style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 52, color: colors.text }}>
              {total.kcal.toLocaleString(locale())}
            </Text>
            <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted, marginBottom: 14 }}>
              kcal
            </Text>
          </Row>
          <MacroLine p={total.protein} c={total.carb} f={total.fat} />
        </Card>
      </Reveal>
      <Reveal index={2}>
        <Card>
          <Heading style={{ fontSize: 18 }}>Kayıt olunca ne alırsın?</Heading>
          {BENEFITS.map(([text, icon]) => (
            <Row key={text} gap={spacing.md}>
              <IconBox name={icon} color={colors.accentBright} bg={colors.accentSoft} size={32} />
              <Body style={{ flex: 1, fontSize: 14 }}>{text}</Body>
            </Row>
          ))}
        </Card>
      </Reveal>
      <Reveal index={3}>
        <View style={{ gap: spacing.sm }}>
          <Button title="Ücretsiz kayıt ol" arrow onPress={() => router.push('/auth?reason=macros')} />
          <Body muted style={{ textAlign: 'center', fontSize: 13 }}>
            Kayıt olunca hedefin boyuna ve kilona göre hesaplanır, günlüğün saklanır. Makro hesaplama ücretsiz.
          </Body>
        </View>
      </Reveal>
    </Screen>
  );
}
