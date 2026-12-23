import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { Body, Button, GradientCard, IconBox, Label, Row, type IconName } from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { MEALS, mealForNow, useDaily } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { useProgress } from '@/lib/progress';
import { useColors } from '@/lib/theme';

type Next = { icon: IconName; label: string; title: string; body: string; cta: string; onPress: () => void; ctaIcon?: IconName };

const PLUS: IconName = { ios: 'plus', android: 'add', web: 'add' };

// Bugün ekranında beslenme tarafının sıradaki işi (antrenman üstteki TodayHero kartında).
// Sıra: bu saatin öğünü, su, günü kapatma.
export function NextUp() {
  const colors = useColors();
  const { session } = useAuth();
  const { entries, totals, goals, water, waterGoal, setWater } = useDaily();
  const { stats } = useProgress();
  // Hiç kayıt yokken kart "İlk adımın" olur ve kalın kenarlıkla öne çıkar.
  const first = !!session && stats.meals + stats.workouts === 0;
  const next = pick();

  function pick(): Next {
    if (!session)
      return {
        icon: { ios: 'person.crop.circle.badge.plus', android: 'person_add', web: 'person_add' },
        label: 'Sıradaki',
        title: 'Ücretsiz hesabını oluştur',
        body: 'Makrolarını, antrenmanlarını ve serini kaydetmek için 30 saniyede kayıt ol.',
        cta: 'Ücretsiz kayıt ol',
        onPress: () => router.push('/auth'),
      };

    const h = new Date().getHours();
    const slot = mealForNow();
    const proteinLeft = Math.max(0, Math.round(goals.protein - totals.protein));
    const kcalLeft = Math.max(0, goals.kcal - totals.kcal);
    const ateNow = entries.some((e) => (e.meal ?? 'snack') === slot);
    if (slot !== 'snack' && !ateNow) {
      const body =
        slot === 'breakfast'
          ? '3 yumurta + 60 g yulaf + 1 muz ≈ 35 g protein, 520 kcal.'
          : slot === 'lunch'
            ? proteinLeft > 40
              ? tx('Öğlen 200 g tavuk göğsü + 150 g pilav ≈ 66 g protein. Kalan {0} kcal.', [kcalLeft])
              : tx('Kalan {0} kcal. Ara öğünde 200 g süzme yoğurt iyi gider.', [kcalLeft])
            : proteinLeft > 0
              ? tx('Akşam {0} g protein daha: ör. 150 g somon + salata, yatmadan lor peyniri.', [proteinLeft])
              : 'Bugünkü makroların tamam. Yarın için su ve uyku planla.';
      return {
        icon: MEALS[slot].icon as IconName,
        label: 'Sıradaki',
        title: tx('{0} öğününü ekle', [tx(MEALS[slot].label)]),
        body,
        cta: 'Öğün ekle',
        ctaIcon: PLUS,
        onPress: () => router.push({ pathname: '/macros', params: { meal: slot } }),
      };
    }

    // Su: 07:00-21:00 arasına yayılmış hedefin gerisindeyse hatırlat.
    const expected = Math.round(waterGoal * Math.min(1, Math.max(0, (h - 7) / 14)));
    if (water < expected)
      return {
        icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
        label: 'Sıradaki',
        title: 'Bir bardak su iç',
        body: tx('Bu saate kadar {0} bardak olmalıydı, {1} bardaktasın.', [expected, water]),
        cta: '+1 bardak',
        onPress: () => setWater(water + 1),
      };

    // Gün kapatma önerisi akşam gelir; öğleden sonra "yatmadan" demek erken.
    if (kcalLeft > 0 && h < 18)
      return {
        icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
        label: 'Sıradaki',
        title: proteinLeft > 0 ? 'Ara öğünde protein ekle' : 'Protein tamam, akşama yer var',
        body:
          proteinLeft > 0
            ? tx('Bugün {0} g protein daha gerekiyor: ör. 200 g süzme yoğurt ya da 1 ölçek whey.', [proteinLeft])
            : tx('Kalan {0} kcal. Ara öğünde 200 g süzme yoğurt iyi gider.', [kcalLeft]),
        cta: 'Öğün ekle',
        ctaIcon: PLUS,
        onPress: () => router.push({ pathname: '/macros', params: { meal: slot } }),
      };

    if (kcalLeft > 0)
      return {
        icon: { ios: 'moon.stars.fill', android: 'bedtime', web: 'bedtime' },
        label: 'Sıradaki',
        title: tx('Günü kapat: {0} kcal', [kcalLeft.toLocaleString(locale())]),
        body:
          proteinLeft > 0
            ? tx('Akşam {0} g protein daha: ör. 150 g somon + salata, yatmadan lor peyniri.', [proteinLeft])
            : 'Bugünkü makroların tamam. Yarın için su ve uyku planla.',
        cta: 'Öğün ekle',
        ctaIcon: PLUS,
        onPress: () => router.push({ pathname: '/macros', params: { meal: slot } }),
      };

    const over = totals.kcal > goals.kcal * 1.1;
    return {
      icon: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
      label: 'Bugün',
      title: over ? 'Bugünü kapattın' : 'Hedefe ulaştın',
      body: over
        ? 'Hedefin biraz üstündesin, sorun değil. Yarın planına devam et, önemli olan haftalık ortalama.'
        : 'Bugünkü makroların tamam. Yarın için su ve uyku planla.',
      cta: 'Günü hikâyede paylaş',
      onPress: () => router.push({ pathname: '/share', params: { kind: 'day' } }),
    };
  }

  return (
    <GradientCard colors={tierColors.pro} style={first && { borderWidth: 2 }}>
      <Row gap={spacing.md} style={{ alignItems: 'flex-start' }}>
        <IconBox name={next.icon} color={colors.accentBright} bg={colors.accentSoft} size={44} />
        <View style={{ flex: 1, gap: 4 }}>
          <Label>{first ? 'İlk adımın' : next.label}</Label>
          <Text raw style={{ fontFamily: fonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.text }}>
            {tx(next.title)}
          </Text>
          <Body muted style={{ fontSize: 14 }}>
            {next.body}
          </Body>
        </View>
      </Row>
      {/* Ekranın tek dolu düğmesi üstteki antrenman kartında. */}
      <Button title={next.cta} icon={next.ctaIcon} variant={session ? 'outline' : 'primary'} onPress={next.onPress} />
    </GradientCard>
  );
}
