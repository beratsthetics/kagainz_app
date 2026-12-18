// Kagainz rozet amblemleri: altıgen arma + rozete özel çizim, hepsi tek SVG metni olarak üretilir
// (BadgeMedal ve ShareCard bunu react-native-svg'nin SvgXml'i ile çizer). Emoji yok; çizimler 24'lük ızgarada,
// class="F" olan şekiller yarı saydam dolgu alır. Parlama rozetin nadirliğine göre artar:
// paket (Ücretsiz < Pro < Plus < Max) ve zor rozetler (100 gün seri gibi) bir kademe daha parlak.
// Bu dosya hiçbir şey import etmez (lib/badgeArt.test.ts düz Node ile çalıştırır).

export type ArtTier = 'free' | 'pro' | 'plus' | 'max';
export type BadgeState = 'earned' | 'dim' | 'locked';

// Rozetin konusu: parlamanın rengi bundan gelir (beslenme yeşil, protein mavi, seri turuncu, rekor altın...).
type Topic = 'food' | 'protein' | 'water' | 'streak' | 'lift' | 'record' | 'social' | 'body' | 'tier';

const TOPIC_COLOR: Record<Exclude<Topic, 'tier'>, string> = {
  food: '#4ADE80',
  protein: '#60A5FA',
  water: '#38BDF8',
  streak: '#FB923C',
  lift: '#E4E4E7',
  record: '#FBBF24',
  social: '#2DD4BF',
  body: '#A3E635',
};

// Kagainz K logosu (components/Logo.tsx ile aynı çokgenler), 24'lük ızgaraya ölçeklenmiş.
const K = (x: number, y: number, s: number, slash: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})" stroke="none">` +
  `<polygon points="80,1 0,97 0,423 80,327 80,277 41,229.5 80,182" fill="currentColor"/>` +
  `<polygon points="168,124 257,124 172,229.5 331,423 239,423 80,229.5" fill="currentColor"/>` +
  `<polygon points="269,0 358,0 284,91.5 196,91.5" fill="${slash}"/></g>`;

type Art = { topic: Topic; hard?: boolean; draw: (slash: string) => string };

export const BADGE_ART: Record<string, Art> = {
  first_meal: {
    topic: 'food',
    draw: () =>
      '<circle cx="13.5" cy="12" r="7" class="F"/><circle cx="13.5" cy="12" r="4"/><path d="M10.8 9.6a3.6 3.6 0 0 1 2.7-1.2"/>' +
      '<path d="M3.5 3.5v5.2M2 3.5v4a1.5 1.5 0 0 0 3 0v-4M3.5 8.7V20.5"/><path d="M22 3.5c-1.6 1-2.1 3-2.1 5.6H22v11.4"/>',
  },
  first_workout: {
    topic: 'lift',
    draw: () =>
      '<path d="M7.5 15h9"/><rect x="4" y="10.5" width="3.5" height="9" rx="1" class="F"/><rect x="16.5" y="10.5" width="3.5" height="9" rx="1" class="F"/>' +
      '<path d="M2 13.2v3.6M22 13.2v3.6"/><path class="F" d="M12 2.5s-2.1 2.4-2.1 3.8a2.1 2.1 0 0 0 4.2 0C14.1 4.9 12 2.5 12 2.5z"/>',
  },
  streak_3: {
    topic: 'streak',
    draw: () =>
      '<path class="F" d="M12 22c-4 0-7-2.8-7-6.6 0-3.3 2.2-5.3 3.6-7.4.4 1.6 1.2 2.6 2.3 3.1C10.6 7.5 12.3 4.3 15 2c-.3 3.2 1.2 5 2.6 6.8C18.8 10.4 19 12 19 15.4 19 19.2 16 22 12 22z"/>' +
      '<path d="M12 22c-1.7 0-3-1.2-3-2.9 0-1.6 1.2-2.6 2-3.6.2 1 .8 1.4 1.4 1.6.2-1.2.9-2.2 1.8-2.9.1 1.2.8 2 1.3 2.9.3.5.5 1.1.5 2 0 1.7-1.3 2.9-3 2.9z"/>',
  },
  streak_7: {
    topic: 'streak',
    // Haftanın 7 günü: yedi parçalı halka, ortada şimşek.
    draw: () =>
      '<circle cx="12" cy="12" r="9.5" stroke-dasharray="6.3 2.23" transform="rotate(-80 12 12)"/>' +
      '<path class="F" d="M13.2 5.5 7.8 12.8h3.9l-.9 5.7 5.4-7.3h-3.9z"/>',
  },
  protein_day: {
    topic: 'protein',
    draw: () =>
      '<rect x="7.5" y="2.5" width="9" height="2.6" rx=".8"/><path d="M8.5 5.1v1.3L6.8 8.6v11a1.9 1.9 0 0 0 1.9 1.9h6.6a1.9 1.9 0 0 0 1.9-1.9v-11l-1.7-2.2V5.1"/>' +
      '<path class="F" d="M6.8 11h10.4v8.6a1.9 1.9 0 0 1-1.9 1.9H8.7a1.9 1.9 0 0 1-1.9-1.9z"/><path d="M9.6 15.6l1.7 1.7 3.1-3.3"/>',
  },
  water_day: {
    topic: 'water',
    draw: () =>
      '<path class="F" d="M12 2.5S5.5 9.6 5.5 14.3A6.5 6.5 0 0 0 12 21a6.5 6.5 0 0 0 6.5-6.7C18.5 9.6 12 2.5 12 2.5z"/>' +
      '<path d="M8.6 15.4c1.2.9 2.2.9 3.4 0s2.2-.9 3.4 0M8.9 11.6a5 5 0 0 1 1.3-2.4"/>',
  },
  first_post: {
    topic: 'social',
    draw: () =>
      '<path class="F" d="M3 10v4h3l8 5V5L6 10z"/><path d="M6 14l1.2 5h2.3L9 15.6M17.5 9a4 4 0 0 1 0 6M19.8 6.5a7.5 7.5 0 0 1 0 11"/>',
  },
  first_scan: {
    topic: 'food',
    draw: () =>
      '<path d="M3 7.5v-3A1.5 1.5 0 0 1 4.5 3h3M16.5 3h3A1.5 1.5 0 0 1 21 4.5v3M21 16.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M7.5 21h-3A1.5 1.5 0 0 1 3 19.5v-3"/>' +
      '<path d="M7 7.5v9M9.5 7.5v9M12.5 7.5v9M14.5 7.5v9M17 7.5v9"/><path d="M4.5 12h15" stroke-width="2.2" stroke-opacity=".6"/>',
  },
  first_kudos: {
    topic: 'social',
    draw: () =>
      '<path class="F" d="M3 11h3.8v10H3z"/><path d="M6.8 11 10.2 4.4c1.4 0 2.3 1.3 2 2.7l-.6 3.5h5.6a2 2 0 0 1 2 2.4l-1.3 6.3A2.2 2.2 0 0 1 15.7 21H6.8"/>' +
      '<path d="M17.5 2.5v2M20.8 4l-1.4 1.4M22 7.5h-2"/>',
  },
  pro_member: { topic: 'tier', draw: (slash) => K(5.6, 3.5, 0.0402, slash) },
  streak_30: {
    topic: 'streak',
    draw: () =>
      '<rect x="3" y="4.5" width="18" height="16.5" rx="2.2" class="F"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>' +
      '<path d="M12 19c-2 0-3.3-1.3-3.3-3 0-1.6 1.1-2.6 1.8-3.6.2.9.7 1.4 1.3 1.6.1-1.3.9-2.4 1.9-3.1 0 1.4.9 2.3 1.4 3.2.2.5.3 1 .3 1.9 0 1.7-1.4 3-3.4 3z"/>',
  },
  meals_100: {
    topic: 'food',
    hard: true,
    // Makro pastası: üç dilim (Protein, Karbonhidrat, Yağ).
    draw: () =>
      '<circle cx="12" cy="12" r="9"/><path class="F" d="M12 12V3a9 9 0 0 1 7.8 13.5z"/><path d="M12 12V3M12 12l7.8 4.5M12 12l-7.8 4.5"/>',
  },
  workouts_10: {
    topic: 'lift',
    draw: () =>
      '<path d="M8.3 9.8V7.2a3.7 3.7 0 0 1 7.4 0v2.6"/><path class="F" d="M12 9a6.3 6.3 0 0 1 6.3 6.3c0 2.3-.8 4.2-1.8 5.7H7.5c-1-1.5-1.8-3.4-1.8-5.7A6.3 6.3 0 0 1 12 9z"/>' +
      '<path d="M9 14a3.4 3.4 0 0 1 2.2-2"/>',
  },
  workouts_50: {
    topic: 'lift',
    hard: true,
    draw: () =>
      '<path d="M1.5 12h21"/><rect x="3.8" y="5" width="2.8" height="14" rx=".8" class="F"/><rect x="7.2" y="7.3" width="2.3" height="9.4" rx=".7" class="F"/>' +
      '<rect x="17.4" y="5" width="2.8" height="14" rx=".8" class="F"/><rect x="14.5" y="7.3" width="2.3" height="9.4" rx=".7" class="F"/>',
  },
  first_pr: {
    topic: 'record',
    draw: () =>
      '<path class="F" d="M7 3h10v6a5 5 0 0 1-10 0z"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8.5 21h7l-.8-3.5H9.3z"/>' +
      '<path d="M12 4.9l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2z" stroke-width="1"/>',
  },
  prs_10: {
    topic: 'record',
    hard: true,
    // Rekor avcısı: hedef tahtası ve ok.
    draw: () =>
      '<circle cx="11" cy="13" r="8.5"/><circle cx="11" cy="13" r="5" class="F"/><circle cx="11" cy="13" r="1.6"/>' +
      '<path d="M11 13 20.5 3.5M17.2 3.3v3.5h3.5"/>',
  },
  protein_7: {
    topic: 'protein',
    hard: true,
    // Protein makinesi: biftek, kemik ve yağ damarı.
    draw: () =>
      '<path class="F" d="M3.5 12.5C3.5 7.6 7.6 4 12.6 4c4.6 0 7.9 2.6 7.9 6.2 0 3-1.8 4.8-4.3 5.8-2.6 1-3.7 4.5-7.6 4.5-3.2 0-5.1-3.3-5.1-8z"/>' +
      '<circle cx="15.2" cy="9.6" r="2"/><path d="M7 14.5c1.6-2.4 3.4-3.2 5.6-3.4"/>',
  },
  first_checkin: {
    topic: 'body',
    // İlk ölçüm: sporcu silueti, belinden geçen ölçü çizgisi (iki ucu işaretli, çentikli).
    draw: () =>
      '<circle cx="12" cy="4.4" r="2.2" class="F"/><path class="F" d="M6.6 8.6h10.8l-2.7 6.2v6.7H9.3v-6.7z"/>' +
      '<path d="M2.5 15h19M2.5 13.2v3.6M21.5 13.2v3.6M5.5 15v-1.2M18.5 15v-1.2"/>',
  },
  checkins_4: {
    topic: 'body',
    hard: true,
    // Dönüşüm yolu: önce (yuvarlak gövde) ve sonra (V gövde), aralarında ok.
    draw: () =>
      '<circle cx="5.8" cy="5.6" r="2" class="F"/><path class="F" d="M2.3 21v-5.4c0-3 1.6-5.2 3.5-5.2s3.5 2.2 3.5 5.2V21z"/>' +
      '<circle cx="18.2" cy="5.6" r="2" class="F"/><path class="F" d="M14 9.8h8.4l-2.7 5.6V21h-3v-5.6z"/>' +
      '<path d="M10.6 15h2.6M11.9 13.5l1.5 1.5-1.5 1.5"/>',
  },
  plus_member: {
    topic: 'tier',
    draw: (slash) => K(4.2, 4.6, 0.0368, slash) + '<path class="F" d="M18.5 2.5l2.5 2.6-2.5 3-2.5-3z"/>',
  },
  first_form_check: {
    topic: 'body',
    // Form onaylı: vizörde poz veren sporcu (form fotoğrafı) ve onay işareti.
    draw: () =>
      '<path d="M2 6.4V3h3.4M14.6 3H18v3.4M2 17.6V21h3.4"/>' +
      '<circle cx="10" cy="6" r="1.7" class="F"/><path class="F" d="M6.9 9.4h6.2l-1.8 5H8.7z"/>' +
      '<path d="M6.9 9.6H4.4V6.6M13.1 9.6h2.5V6.6M8.7 14.4l-.5 5.6M11.3 14.4l.5 5.6"/>' +
      '<circle cx="18.7" cy="17.4" r="4.1" class="F"/><path d="M16.8 17.5l1.3 1.3 2.5-2.7"/>',
  },
  max_member: {
    topic: 'tier',
    // Kagainz Max: büyük taç, gövdesinde K logosu.
    draw: (slash) =>
      '<path class="F" d="M2.5 6.8 7.2 10.5 12 3.2l4.8 7.3 4.7-3.7-2 13.7h-15z"/>' +
      '<circle cx="2.5" cy="6.8" r="1.1"/><circle cx="12" cy="3.2" r="1.1"/><circle cx="21.5" cy="6.8" r="1.1"/>' +
      K(8.45, 11.3, 0.0198, slash),
  },
  iron_100: {
    topic: 'lift',
    hard: true,
    // Demir irade: kalkan, içinde kalın plakalı bar (100 antrenman).
    draw: () =>
      '<path class="F" d="M12 2 3.5 5.2v6.3c0 5.2 3.6 9 8.5 10.5 4.9-1.5 8.5-5.3 8.5-10.5V5.2z"/>' +
      '<path d="M5.6 12h12.8"/><rect x="7" y="8.2" width="2.3" height="7.6" rx=".7"/><rect x="14.7" y="8.2" width="2.3" height="7.6" rx=".7"/>' +
      '<path d="M10.2 9.8v4.4M13.8 9.8v4.4"/>',
  },
  streak_100: {
    topic: 'streak',
    hard: true,
    // Kagainz efsanesi: zirvesinde alev olan dağ.
    draw: () =>
      '<path class="F" d="M1.8 21 8.6 10.5l2.2 2.6 2.5-3.8L22.2 21z"/><path d="M8.6 10.5 6.7 15.2l2.2-1 1.9 1.5"/>' +
      '<path d="M13.3 8.2c-1.6-1-1.7-2.7-.2-4.9.6 1.3 1.8 1.9 1.8 3.4 0 1.3-.8 1.8-1.6 1.5zM17.5 4.5l1.4-1.2M19.5 8h1.8"/>',
  },
};

const LOCK = '<rect x="5.5" y="10.5" width="13" height="10" rx="2" class="F"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7M12 14.5v2.5"/>';

// Paket kademeleri: yüz (açık -> koyu), kenar (koyu), ince parıltı çizgisi.
const FACE: Record<ArtTier, { hi: string; lo: string; rimHi: string; rimLo: string; ink: string; slash: string }> = {
  free: { hi: '#D4D5DB', lo: '#7C7E88', rimHi: '#6B6D76', rimLo: '#34353D', ink: '#14151A', slash: '#2563EB' },
  pro: { hi: '#A5CDFE', lo: '#2563EB', rimHi: '#1D4ED8', rimLo: '#172E6E', ink: '#0B1533', slash: '#F5F5F6' },
  plus: { hi: '#A7F3E4', lo: '#0D9488', rimHi: '#0F766E', rimLo: '#123F3B', ink: '#062522', slash: '#F5F5F6' },
  max: { hi: '#FEF0B4', lo: '#D97706', rimHi: '#B45309', rimLo: '#5C2A07', ink: '#2B1403', slash: '#0073F9' },
};
const RANK: Record<ArtTier, number> = { free: 0, pro: 1, plus: 2, max: 3 };
// Parlama gücü nadirliğe göre (0 = yok): ücretsiz rozetler sade, Max'ın zor rozetleri en parlak.
const GLOW = [0.16, 0.32, 0.46, 0.6, 0.75];

export function badgeRarity(id: string, tier: ArtTier) {
  return Math.min(4, RANK[tier] + (BADGE_ART[id]?.hard ? 1 : 0));
}

export function badgeGlowColor(id: string, tier: ArtTier) {
  const topic = BADGE_ART[id]?.topic ?? 'tier';
  return topic === 'tier' ? FACE[tier].hi : TOPIC_COLOR[topic];
}

const HEX = 'M50 4 L90 27 V73 L50 96 L10 73 V27 Z';
// Altıgeni merkezden ölçekler (yüz ve iç çizgi için).
const hex = (s: number) => `<path d="${HEX}" transform="translate(50 50) scale(${s}) translate(-50 -50)"`;

function fills(markup: string, color: string, opacity: number) {
  return markup.replace(/class="F"/g, `fill="${color}" fill-opacity="${opacity}"`);
}

// Rozetin tam SVG'si. viewBox altıgenin çevresinde parlama için pay bırakır: altıgen kutunun %80'i.
export function badgeSvg(id: string, tier: ArtTier, state: BadgeState, uid = `${id}-${state}`): string {
  const art = BADGE_ART[id];
  const f = FACE[tier];
  const lit = state === 'earned';
  const g = (n: string) => `${n}${uid}`;
  const parts: string[] = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12.5 -12.5 125 125">'];
  const glow = lit ? GLOW[badgeRarity(id, tier)] : 0;
  const glowColor = badgeGlowColor(id, tier);
  parts.push('<defs>');
  parts.push(`<linearGradient id="${g('face')}" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${lit ? f.hi : '#4A4B53'}"/><stop offset="1" stop-color="${lit ? f.lo : '#2C2D33'}"/></linearGradient>`);
  parts.push(`<linearGradient id="${g('rim')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lit ? f.rimHi : '#2A2B31'}"/><stop offset="1" stop-color="${lit ? f.rimLo : '#18191D'}"/></linearGradient>`);
  if (glow) {
    parts.push(`<radialGradient id="${g('glow')}" cx="50" cy="50" r="62" gradientUnits="userSpaceOnUse"><stop offset="0.55" stop-color="${glowColor}" stop-opacity="${glow}"/><stop offset="1" stop-color="${glowColor}" stop-opacity="0"/></radialGradient>`);
    parts.push(`<radialGradient id="${g('inner')}" cx="50" cy="42" r="38" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${glowColor}" stop-opacity="${glow * 0.55}"/><stop offset="1" stop-color="${glowColor}" stop-opacity="0"/></radialGradient>`);
  }
  parts.push('</defs>');
  if (glow) parts.push(`<circle cx="50" cy="50" r="62" fill="url(#${g('glow')})"/>`);
  // Kenar, yüz, üst yüzeyde ışık, alt yüzeyde gölge, içte kazınmış çizgi.
  parts.push(`<path d="${HEX}" fill="url(#${g('rim')})"/>`);
  parts.push(`${hex(0.87)} fill="url(#${g('face')})"/>`);
  if (glow) parts.push(`${hex(0.87)} fill="url(#${g('inner')})"/>`);
  parts.push(`<path d="M15.2 30 L50 10 L84.8 30 L50 42 Z" fill="#FFFFFF" fill-opacity="${lit ? 0.16 : 0.05}"/>`);
  parts.push(`<path d="M15.2 70 L50 90 L84.8 70 L50 80 Z" fill="#000000" fill-opacity="${lit ? 0.12 : 0.1}"/>`);
  parts.push(`${hex(0.76)} fill="none" stroke="${lit ? f.ink : '#000000'}" stroke-opacity="${lit ? 0.22 : 0.25}" stroke-width="1.4"/>`);
  if (lit && RANK[tier] >= 2) {
    // Plus ve Max: dış kenarda ince parlak çizgi.
    parts.push(`<path d="${HEX}" fill="none" stroke="${f.hi}" stroke-opacity=".85" stroke-width="1.6"/>`);
  }
  if (lit && tier === 'max') {
    // Max: tepede küçük yıldız taç.
    parts.push(`<path d="M50 -3.5l2.3 4.7 5.2.8-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.8z" fill="${f.hi}" stroke="${f.rimLo}" stroke-width="1"/>`);
  }
  // Çizim: kazınmış görünsün diye önce altta açık renk bir kopya, sonra koyu çizgi.
  const inner = state === 'locked' || !art ? LOCK : art.draw(f.slash);
  const box = (markup: string, dy: number) =>
    `<g transform="translate(25 ${25 + dy}) scale(${50 / 24})">` +
    `<g fill="none" stroke-width="${lit ? 1.7 : 1.8}" stroke-linecap="round" stroke-linejoin="round" ${markup}</g></g>`;
  if (lit) {
    parts.push(box(`stroke="#FFFFFF" stroke-opacity=".35" color="#FFFFFF">${fills(inner, '#FFFFFF', 0.18).replace(/fill="currentColor"/g, 'fill="#FFFFFF" fill-opacity=".35"')}`, 0.9));
    parts.push(box(`stroke="${f.ink}" color="${f.ink}">${fills(inner, f.ink, 0.2).replace(/fill="currentColor"/g, `fill="${f.ink}"`)}`, 0));
  } else {
    parts.push(box(`stroke="#B9BAC2">${fills(inner, '#B9BAC2', 0.16).replace(/fill="currentColor"/g, 'fill="#B9BAC2"').replace(/fill="#(0073F9|2563EB|F5F5F6)"/g, 'fill="#B9BAC2"')}`, 0));
  }
  parts.push('</svg>');
  return parts.join('');
}
