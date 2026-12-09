// Kilo girme penceresi: son tartı önceden dolu gelir, sadece değiştirip kaydedersin.
// Kilo, makro hesabındaki kilodan 1 kg'dan fazla ayrılırsa hedefi yeniden hesaplamayı önerir.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Row, Sheet, Stepper, tap } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { submitWeight } from '@/lib/competition';
import { useDaily } from '@/lib/daily';
import type { WeightLog } from '@/lib/goals';
import { locale, tx } from '@/lib/i18n';
import { dayKey, useStored } from '@/lib/store';
import { needsRecalc } from '@/lib/weight';

export function useWeights() {
  const { body } = useDaily();
  const [weights, setWeights] = useStored<WeightLog[]>('weights', []);
  const last = weights[weights.length - 1];
  const today = last?.day === dayKey() ? last : undefined;
  function save(kg: number) {
    setWeights((prev) => [...prev.filter((w) => w.day !== dayKey()), { day: dayKey(), kg }].slice(-365));
    submitWeight(kg);
    tap();
  }
  // Önce son tartı, yoksa hesaplayıcıdaki kilo.
  const prefill = last?.kg ?? body?.weightKg ?? 75;
  return { weights, last, today, prefill, save };
}

export function WeightSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { body } = useDaily();
  const { prefill, save } = useWeights();
  const [kg, setKg] = useState(prefill);
  const [saved, setSaved] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      setKg(prefill);
      setSaved(null);
    }
    // Pencere her açıldığında son değerden başlar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const recalc = saved != null && needsRecalc(body?.weightKg, saved);
  return (
    <Sheet visible={visible} onClose={onClose} title="Kilo gir">
      {saved == null ? (
        <Row gap={spacing.sm}>
          <View style={{ flex: 1 }}>
            <Stepper value={kg} onChange={setKg} step={0.1} min={30} max={300} suffix="kg" />
          </View>
          <Button
            title="Kaydet"
            onPress={() => {
              save(kg);
              if (needsRecalc(body?.weightKg, kg)) setSaved(kg);
              else onClose();
            }}
          />
        </Row>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Body raw>{tx('Kaydedildi: {0} kg.', [saved.toLocaleString(locale())])}</Body>
          {recalc && (
            <>
              <Body muted raw style={{ fontSize: 14 }}>
                {tx('Makro hedefin {0} kg ile hesaplanmıştı. Yeni kilona göre güncellemek ister misin?', [body!.weightKg.toLocaleString(locale())])}
              </Body>
              <Button
                title="Hedefimi güncelle"
                arrow
                onPress={() => {
                  onClose();
                  router.push('/goals');
                }}
              />
            </>
          )}
          <Button title="Kapat" variant="ghost" onPress={onClose} />
        </View>
      )}
    </Sheet>
  );
}
