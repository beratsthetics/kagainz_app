import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Body, Button, GradientCard, IconBox, Row } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/lib/theme';

// Bugün ekranında misafire hesap daveti; üyede boş döner.
export function GuestInvite() {
  const colors = useColors();
  const { session } = useAuth();
  if (session) return null;
  return (
    <GradientCard colors={tierColors.pro}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <IconBox name={{ ios: 'person.crop.circle.badge.plus', android: 'person_add', web: 'person_add' }} color={colors.accentBright} bg={colors.accentSoft} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.text }}>Ücretsiz hesabını oluştur</Text>
          <Body muted style={{ fontSize: 14 }}>
            Makrolarını, antrenmanlarını ve serini kaydetmek için 30 saniyede kayıt ol.
          </Body>
        </View>
      </Row>
      <Button title="Ücretsiz kayıt ol" onPress={() => router.push('/auth')} />
    </GradientCard>
  );
}
