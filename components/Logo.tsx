import Svg, { Polygon } from 'react-native-svg';

// Kagainz K logosu (berat'ın tasarımı, vektöre çevrildi). Beyaz kısımlar temaya göre renk alır.
export const LOGO_BLUE = '#0073F9';
export const LOGO_STEM = '80,1 0,97 0,423 80,327 80,277 41,229.5 80,182';
export const LOGO_LEG = '168,124 257,124 172,229.5 331,423 239,423 80,229.5';
export const LOGO_SLASH = '269,0 358,0 284,91.5 196,91.5';

export function LogoMark({ height = 40, color = '#F4F4F5' }: { height?: number; color?: string }) {
  return (
    <Svg width={(height * 358) / 423} height={height} viewBox="0 0 358 423">
      <Polygon points={LOGO_STEM} fill={color} />
      <Polygon points={LOGO_LEG} fill={color} />
      <Polygon points={LOGO_SLASH} fill={LOGO_BLUE} />
    </Svg>
  );
}
