// Mağaza puanlama isteği: sadece iyi anlarda (rekor, lig atlama, düello zaferi) ve en fazla
// 90 günde bir sorulur. Apple/Google ayrıca kendi sınırını uygular (yılda ~3 kez).
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

import { readItem, writeItem } from './store';

const KEY = 'device:review-asked';
const GAP_MS = 90 * 86400000;

export async function askReview() {
  if (Platform.OS === 'web') return;
  try {
    const last = await readItem<number>(KEY, 0);
    if (Date.now() - last < GAP_MS) return;
    if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return;
    writeItem(KEY, Date.now(), false);
    // Kutlama ekranı kapandıktan sonra açılsın.
    setTimeout(() => StoreReview.requestReview().catch(() => undefined), 1200);
  } catch {
    // Puanlama zorunlu değil; hata olursa sessizce geç.
  }
}
