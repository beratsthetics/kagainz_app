// Listede sınır: iki ince çizgi arasında küçük etiket (yükselme, düşme, ödül).
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';

export function ZoneLine({ label, color }: { label: string; color: string }) {
  const rule = { flex: 1, height: 1, backgroundColor: `${color}66` };
  return (
    <Row gap={spacing.xs} style={{ paddingVertical: 4 }}>
      <View style={rule} />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, textAlign: 'center', color }}>{label}</Text>
      <View style={rule} />
    </Row>
  );
}
