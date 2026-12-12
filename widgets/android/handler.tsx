// Android widget görevi: telefon widget'ı eklediğinde, boyutunu değiştirdiğinde ya da
// yarım saatte bir yenilediğinde uygulamanın son kaydettiği özeti çizer.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import type { TodayProps } from '../TodayWidget';
import { TodayWidgetAndroid } from './TodayWidgetAndroid';

// lib/widget.ts'in yazdığı anahtar (lib/store.ts PREFIX + 'device:widget-today').
export const WIDGET_KEY = 'kagainz:device:widget-today';

export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  let data: TodayProps | null = null;
  try {
    const raw = await AsyncStorage.getItem(WIDGET_KEY);
    data = raw ? (JSON.parse(raw) as TodayProps) : null;
  } catch {
    data = null;
  }
  renderWidget(<TodayWidgetAndroid data={data} />);
}
