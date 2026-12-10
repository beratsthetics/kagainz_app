// Gizlilik politikası ve kullanım şartları: uygulamanın içinde duran düz metin sayfaları.
// Metin Türkçe ve hukuki olduğu için çevrilmez (raw).
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Screen } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { makeStyles } from '@/lib/theme';

export type LegalSection = { title: string; body: string[] };

export function LegalDoc({ updated, intro, sections }: { updated: string; intro: string; sections: LegalSection[] }) {
  const styles = useStyles();
  return (
    <Screen edges={[]}>
      <Text raw style={styles.updated}>
        {`Son güncelleme: ${updated}`}
      </Text>
      <Text raw style={styles.p}>
        {intro}
      </Text>
      {sections.map((s) => (
        <View key={s.title} style={{ gap: spacing.xs }}>
          <Text raw style={styles.h}>
            {s.title}
          </Text>
          {s.body.map((p) => (
            <Text raw key={p} style={styles.p}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  updated: { fontFamily: fonts.body, fontSize: 12.5, color: colors.textDim },
  h: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.text },
  p: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.textMuted },
}));
