// Web önizlemesi (kagainz.com/app): EXPO_PUBLIC_DEMO=1 ile derlenir. Uygulama bekleyenler gerçek ekranları
// örnek verilerle gezer: hesap açılmaz, sunucuya bağlanılmaz, yazılanlar yalnız bu tarayıcıda kalır.
// Önizleme modunu (lib/preview) açar; üstüne rehber paneli ve "önizleme" işaretini ekler.
import { Platform } from 'react-native';

import type { Tier } from '@/lib/tiers';

export const isDemo = process.env.EXPO_PUBLIC_DEMO === '1';
export const isWebDemo = isDemo && Platform.OS === 'web';

// Geniş ekranda sayfa iki parçadır: solda rehber, sağda telefon boyutunda uygulama (iframe, ?embed=1).
// Iframe içindeki uygulama kendi pencere boyutunu görür, bu yüzden bütün ekranlar telefondaki gibi dizilir.
export const WIDE_MIN = 1000;
export const isEmbedded = isWebDemo && typeof location !== 'undefined' && new URLSearchParams(location.search).get('embed') === '1';

// Önizlemede açılmayan ekranlar: yönetim ve koç araçları üyelere görünmez.
export const DEMO_HIDDEN = new Set(['panel', 'coach', 'auth']);

export type GuideStop = { path: string; emoji: string; title: string; body: string };

// Rehberdeki duraklar, uygulamadaki sırayla. Her biri o ekranı açar.
export const GUIDE: GuideStop[] = [
  { path: '/', emoji: '🏠', title: 'Bugün', body: 'Antrenmanın, kalorin, kilon ve suyun.' },
  { path: '/macros', emoji: '🍽️', title: 'Beslenme', body: 'Yediğini ekle, kalan kalorini gör.' },
  { path: '/training', emoji: '🏋️', title: 'Antrenman', body: 'Programını aç, setlerini işaretle.' },
  { path: '/progress', emoji: '📈', title: 'İlerleme', body: 'Kilo grafiğin ve haftalık özetin.' },
  { path: '/league', emoji: '🏆', title: 'Rekabet', body: 'Ligde yüksel, arkadaşınla düello yap.' },
  { path: '/community', emoji: '💬', title: 'Topluluk', body: 'Sohbet et, hikaye ve gönderi paylaş.' },
  { path: '/profile', emoji: '👤', title: 'Profil', body: 'Rozetlerin, seviyen ve arkadaşların.' },
  { path: '/plans', emoji: '⭐', title: 'Paketler', body: 'Pro, Plus ve Max’ı karşılaştır.' },
];

export const DEMO_TIERS: Tier[] = ['free', 'pro', 'plus', 'max'];

export function demoTier(): Tier {
  if (typeof location === 'undefined') return 'pro';
  const t = new URLSearchParams(location.search).get('previewTier') as Tier | null;
  return t && DEMO_TIERS.includes(t) ? t : 'pro';
}

// Dış sayfa ile iframe arasındaki mesajlar. Yalnız aynı adresten gelenler dinlenir.
export type DemoMessage = { kagainzDemo: true; go?: string; tour?: boolean; at?: string };

// Kum havuzlu (sandbox) bir çerçevede sayfanın kaynağı "null" olur; o zaman hedef olarak "*" verilir.
const target = () => (location.origin === 'null' ? '*' : location.origin);

export function postToApp(frame: { contentWindow: Window | null } | null, msg: Omit<DemoMessage, 'kagainzDemo'>) {
  frame?.contentWindow?.postMessage({ kagainzDemo: true, ...msg }, target());
}

export function postToShell(msg: Omit<DemoMessage, 'kagainzDemo'>) {
  if (typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ kagainzDemo: true, ...msg }, target());
}

export function onDemoMessage(handler: (msg: DemoMessage) => void) {
  if (typeof window === 'undefined') return () => undefined;
  const listener = (e: MessageEvent) => {
    if (e.origin !== location.origin || !e.data || e.data.kagainzDemo !== true) return;
    handler(e.data as DemoMessage);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}

// Uygulamanın kök adresi (kagainz.com/app gibi bir alt yolda yayınlanınca "/app").
export function baseUrl(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Constants = require('expo-constants').default as typeof import('expo-constants').default;
  // Sayfa derlemeden sonra başka bir klasöre konduysa (önizleme bağlantısı gibi) kökü sayfanın kendisi verir.
  const override = (globalThis as { __KZB0?: string }).__KZB0;
  const b = override ?? Constants.expoConfig?.experiments?.baseUrl ?? '';
  return b.endsWith('/') ? b.slice(0, -1) : b;
}

// Adres çubuğundaki yolu uygulama içi yola çevirir: "/app/macros" -> "/macros".
export function appPath(pathname: string): string {
  const b = baseUrl();
  const p = b && pathname.startsWith(b) ? pathname.slice(b.length) : pathname;
  return p || '/';
}
