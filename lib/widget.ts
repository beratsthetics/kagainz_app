import { requireOptionalNativeModule } from 'expo';
import { createElement } from 'react';
import { useEffect } from 'react';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { useDaily } from './daily';
import { useProgress } from './progress';
import { dayKey, writeItem } from './store';

// Ana ekran widget'ını (iPhone ve Android) günlük kayıtla eşitler. Expo Go'da ve web'de widget
// modülü yoktur; o zaman sessizce hiçbir şey yapmaz.
export function useWidgetSync() {
  const { totals, goals, water, waterGoal } = useDaily();
  const { stats } = useProgress();

  useEffect(() => {
    if (Platform.OS === 'android') {
      const t = setTimeout(() => {
        const snap = { day: dayKey(), kcal: Math.round(totals.kcal), kcalGoal: goals.kcal, protein: Math.round(totals.protein), proteinGoal: goals.protein, water, waterGoal, streak: stats.streak };
        // Android widget görevi bu anahtarı okur (widgets/android/handler.tsx).
        writeItem('device:widget-today', snap, false);
        if (!TurboModuleRegistry.get('AndroidWidget') && !NativeModules.AndroidWidget) return;
        /* eslint-disable @typescript-eslint/no-require-imports */
        const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
        const { TodayWidgetAndroid } = require('@/widgets/android/TodayWidgetAndroid') as typeof import('@/widgets/android/TodayWidgetAndroid');
        /* eslint-enable @typescript-eslint/no-require-imports */
        requestWidgetUpdate({ widgetName: 'Today', renderWidget: () => createElement(TodayWidgetAndroid, { data: snap }) }).catch(() => undefined);
      }, 800);
      return () => clearTimeout(t);
    }
    // Modül yokken widget dosyasını yüklemek Expo Go'da kırmızı hata ekranı açar.
    if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoWidgets')) return;
    const t = setTimeout(() => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { TodayWidget } = require('@/widgets/TodayWidget') as typeof import('@/widgets/TodayWidget');
        TodayWidget.updateSnapshot({
          day: dayKey(),
          kcal: Math.round(totals.kcal),
          kcalGoal: goals.kcal,
          protein: Math.round(totals.protein),
          proteinGoal: goals.protein,
          water,
          waterGoal,
          streak: stats.streak,
        });
      } catch {
        // Widget'sız derleme (Expo Go).
      }
    }, 800);
    return () => clearTimeout(t);
  }, [totals.kcal, totals.protein, goals.kcal, goals.protein, water, waterGoal, stats.streak]);
}
