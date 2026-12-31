// Kagainz (kagainz.com) görünümü: siyah zemin, ince grid, beyaz ana buton,
// dar ve kalın büyük harf başlıklar, sayılar için kalın Inter. Üstüne mavi parıltı ve renkli makro vurguları.
// Sitedeki güneş/ay düğmesi gibi açık tema da var; renkleri ekranlarda useColors() ile al.
import type { Tier } from '@/lib/tiers';

const dark = {
  background: '#08090B',
  surface: '#101114',
  surfaceAlt: '#17181C',
  surfaceHigh: '#1F2026',
  border: '#24252B',
  borderStrong: '#34353D',
  grid: 'rgba(255,255,255,0.035)',
  overlay: 'rgba(8,9,11,0.96)',
  text: '#F5F5F6',
  textMuted: '#8E8F98',
  textDim: '#80818B',
  silver: '#A9AAB2',
  primary: '#F5F5F6',
  primaryText: '#08090B',
  accent: '#3B82F6',
  accentBright: '#60A5FA',
  accentSoft: 'rgba(59,130,246,0.16)',
  glow: 'rgba(59,130,246,0.22)',
  success: '#4ADE80',
  successSoft: 'rgba(74,222,128,0.14)',
  danger: '#F87171',
  dangerSoft: 'rgba(248,113,113,0.14)',
  // Makrolar kendi renginde: mavi marka ve düğme, yeşil başarı, sarı kupa demek.
  protein: '#FB923C',
  carb: '#A3E635',
  fat: '#D8C3A5',
  water: '#38BDF8',
  gold: '#FBBF24',
  sheen: 'rgba(255,255,255,0.06)',
  // Sohbetteki gönder/mikrofon butonu gibi dolu mavi yüzeyler ve üstündeki beyaz.
  accentStrong: '#2563EB',
  onAccent: '#FFFFFF',
  onAccentSoft: 'rgba(255,255,255,0.18)',
};

export type Palette = typeof dark;

const light: Palette = {
  // Kartlar saf beyaz değil: göz yormayan, hafif gri bir beyaz. Zemin bir ton koyu, kartlar onun üstünde ayrılır.
  background: '#EBECEF',
  surface: '#F7F7F9',
  surfaceAlt: '#EEEFF2',
  surfaceHigh: '#E4E5EA',
  border: '#DCDDE3',
  borderStrong: '#C6C7CF',
  grid: 'rgba(8,9,11,0.045)',
  overlay: 'rgba(235,236,239,0.96)',
  text: '#0B0C0E',
  textMuted: '#5E6069',
  textDim: '#656771',
  silver: '#656770',
  primary: '#0B0C0E',
  primaryText: '#FFFFFF',
  // Yazıdaki mavi, gri-beyaz zeminde de 4,5:1 okunsun diye bir ton koyu.
  accent: '#1F5EDE',
  accentBright: '#1F5EDE',
  accentSoft: 'rgba(37,99,235,0.10)',
  glow: 'rgba(37,99,235,0.14)',
  success: '#137A39',
  successSoft: 'rgba(19,122,57,0.12)',
  danger: '#C81E1E',
  dangerSoft: 'rgba(220,38,38,0.10)',
  protein: '#E2570F',
  carb: '#5C930F',
  fat: '#A58247',
  water: '#0369A1',
  gold: '#A84C07',
  sheen: 'rgba(255,255,255,0)',
  accentStrong: '#2563EB',
  onAccent: '#FFFFFF',
  onAccentSoft: 'rgba(255,255,255,0.18)',
};

export type ThemeMode = 'dark' | 'light';
export const palettes: Record<ThemeMode, Palette> = { dark, light };

// Lig, seviye ve kanal renkleri koyu zemine göre seçildi; açık temada yazı ve ikon olarak okunmuyordu
// (Elmas 1,9:1). Yazı ve ikonda readable(renk, colors) kullanılır; dolgu, çubuk ve halkada asıl renk kalır.
const LIGHT_INK: Record<string, string> = {
  '#E2570F': '#A83A0A',
  '#5C930F': '#416708',
  '#A58247': '#6E5829',
  '#C27C4E': '#8A4F27',
  '#A9B1BC': '#56606D',
  '#E2B33C': '#7D5700',
  '#5CC8F2': '#0A6484',
  '#8E8F98': '#5C5E67',
  '#C8A27C': '#76552F',
  '#14B8A6': '#0B6B61',
  '#F25555': '#B91C1C',
  '#DC2626': '#B91C1C',
  '#F97316': '#A83A0A',
  '#F59E0B': '#8A4B06',
  '#FBBF24': '#8A4B06',
  '#FB923C': '#A83A0A',
  '#60A5FA': '#1D56D0',
  '#4ADE80': '#116A33',
  '#22D3EE': '#0B6478',
  '#5EEAD4': '#0B6B61',
  '#FDE68A': '#7D5700',
};
export const readable = (color: string, colors: Palette) => (colors === light ? (LIGHT_INK[color] ?? color) : color);

export const tierColors: Record<Tier, [string, string]> = {
  free: ['#8E8F98', '#5C5D66'],
  pro: ['#60A5FA', '#2563EB'],
  plus: ['#5EEAD4', '#0D9488'],
  max: ['#FDE68A', '#D97706'],
};

export const fonts = {
  display: 'Oswald_700Bold',
  displayMedium: 'Oswald_600SemiBold',
  body: 'Inter_400Regular',
  bodyBold: 'Inter_600SemiBold',
  // Sayılar için: eskiden JetBrains Mono'ydu; İlerleme ekranındaki gibi Inter kalın yazıya geçildi.
  // Hizalı rakam gereken yerde fontVariant: ['tabular-nums'] eklenir (Mono bileşeni ekler).
  mono: 'Inter_600SemiBold',
};

// Yazı boyu ölçeği: ekranlarda bu adımların dışına (12.5, 17 gibi) çıkma.
// Büyük Oswald başlıklar ve sayılar (24+) ekrana göre seçilir.
export const textSize = { caption: 11, small: 12, label: 13, bodySm: 14, body: 15, button: 16, heading: 18, section: 20 };

export const radius = { sm: 10, md: 14, lg: 22, xl: 28 };
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
