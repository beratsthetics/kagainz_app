// Uygulama girişi: expo-router + Android widget görevi (widget'ı uygulama kapalıyken çizer).
import 'expo-router/entry';

import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

// Expo Go'da widget modülü yoktur; o zaman görev kaydedilmez.
if (Platform.OS === 'android' && (TurboModuleRegistry.get('AndroidWidget') || NativeModules.AndroidWidget)) {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { widgetTaskHandler } = require('./widgets/android/handler') as typeof import('./widgets/android/handler');
  /* eslint-enable @typescript-eslint/no-require-imports */
  registerWidgetTaskHandler(widgetTaskHandler);
}
