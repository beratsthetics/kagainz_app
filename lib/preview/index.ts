// Önizleme modu: EXPO_PUBLIC_PREVIEW=1 ile derlenen web sürümü gerçek ekranları örnek verilerle açar.
// Ekran görüntüsü almak için kullanılır (bkz. README, `npm run screenshots`). Üretim derlemelerinde kapalıdır.
// Web önizlemesi (EXPO_PUBLIC_DEMO=1, lib/demo.ts) da aynı örnek verileri kullanır.
export const isPreview = process.env.EXPO_PUBLIC_PREVIEW === '1' || process.env.EXPO_PUBLIC_DEMO === '1';

// Örnek verileri cihaz deposuna (web'de localStorage) bir kez yazar; uygulama açılmadan önce çağrılır.
export function seedPreviewStorage() {
  if (!isPreview || typeof localStorage === 'undefined') return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { localSeed, activeWorkout } = require('./fixtures') as typeof import('./fixtures');
  if (new URLSearchParams(location.search).get('previewWorkout') === '1')
    localStorage.setItem('kagainz:workout:active', JSON.stringify(activeWorkout()));
  if (localStorage.getItem('kagainz:device:preview-seeded')) return;
  for (const [key, value] of Object.entries(localSeed())) localStorage.setItem(`kagainz:${key}`, JSON.stringify(value));
  localStorage.setItem('kagainz:device:preview-seeded', '1');
}
