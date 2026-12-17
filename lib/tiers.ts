export type Tier = 'free' | 'pro' | 'plus' | 'max';

export const TIER_RANK: Record<Tier, number> = { free: 0, pro: 1, plus: 2, max: 3 };

export type Feature =
  | 'macros'
  | 'general_chat'
  | 'training_programs'
  | 'meal_plans'
  | 'pro_chat'
  | 'plus_chat'
  | 'max_chat'
  | 'ask_coach'
  | 'checkin'
  | 'form_check'
  | 'full_library'
  | 'full_history'
  | 'unlimited_scans'
  | 'all_badges'
  | 'adaptive_kcal'
  | 'before_after'
  | 'habits';

// Hareket kütüphanesi herkese açık mı? false yapılırsa kütüphane Pro'ya geçer; ücretsiz üye sadece
// başlangıç programındaki hareketleri (exercises.ts'te free: true) açabilir. Tek satırlık ayar.
export const LIBRARY_FREE = true;

// Her özelliğin açıldığı en düşük üyelik.
const FEATURE_MIN_TIER: Record<Feature, Tier> = {
  macros: 'free',
  general_chat: 'free',
  training_programs: 'pro',
  meal_plans: 'pro',
  pro_chat: 'pro',
  full_library: LIBRARY_FREE ? 'free' : 'pro',
  full_history: 'pro',
  unlimited_scans: 'pro',
  all_badges: 'pro',
  plus_chat: 'plus',
  ask_coach: 'pro',
  checkin: 'max',
  form_check: 'max',
  max_chat: 'max',
  adaptive_kcal: 'pro',
  before_after: 'max',
  habits: 'max',
};

export function hasFeature(tier: Tier, feature: Feature): boolean {
  return TIER_RANK[tier] >= TIER_RANK[FEATURE_MIN_TIER[feature]];
}

export function minTierFor(feature: Feature): Tier {
  return FEATURE_MIN_TIER[feature];
}

// Paket limitleri. Sunucu tarafı da aynı sayıları kontrol eder (supabase/migrations/0002).
export const LIMITS = {
  freeScansPerDay: 3,
  freeHistoryDays: 7,
  formCheckDays: { max: 30 } as Partial<Record<Tier, number>>,
};

// Check-in yalnız Max'ta ve ayda bir; haftalık check-in yok (sunucu: 0042 can_add_checkin).
export function checkinPeriod(tier: Tier): 'week' | 'month' | null {
  return TIER_RANK[tier] >= TIER_RANK.max ? 'month' : null;
}

// Aylık fiyat (TL). Mağaza ürünleri açılınca fiyatlar RevenueCat'ten gelecek; null = henüz belli değil.
// Yıllıkta 12 yerine 10 ay ödenir (2 ay bedava).
export const PRICES: Record<Exclude<Tier, 'free'>, number | null> = { pro: 99, plus: 199, max: 599 };
export const YEARLY_MONTHS = 10;

// Max yalnız aylık satılır: koçun haftalık saati sınırlı, bir yıllık koçluk önceden satılmaz.
export const MONTHLY_ONLY: ReadonlySet<Exclude<Tier, 'free'>> = new Set(['max']);

// Pakete göre satın alınacak dönem: yıllık seçiliyken yalnız aylık olan paket aylık kalır.
export function billingPeriod(tier: Exclude<Tier, 'free'>, period: 'month' | 'year'): 'month' | 'year' {
  return MONTHLY_ONLY.has(tier) ? 'month' : period;
}

export const TIER_INFO: Record<Tier, { name: string; tagline: string; perks: string[] }> = {
  free: {
    name: 'Ücretsiz',
    tagline: 'Başlamak için her şey',
    perks: [
      'Otomatik makro hesaplama ve kişisel hedef',
      'Haftalık lig ve haftada 1 düello',
      'Günde 3 barkod tarama',
      'Serbest antrenman kaydı (son 7 gün)',
      LIBRARY_FREE ? 'Tüm hareket kütüphanesi: kas haritası ve adım adım anlatım' : 'Başlangıç programındaki hareketlerin anlatımı',
      '4 haftalık ücretsiz başlangıç programı',
      "Topluluk kanalları (yazmak için kullanıcı adı), Koça sor kanalını okuma",
      'Seri ve temel rozetler',
    ],
  },
  pro: {
    name: 'Pro',
    tagline: 'Programla ilerle',
    perks: [
      'Kişiye özel antrenman programı',
      'Sınırsız düello',
      'Haftalık yemek planı ve alışveriş listesi',
      'Kilo trendine göre her hafta güncellenen kalori hedefi',
      'Sınırsız barkod tarama',
      ...(LIBRARY_FREE ? [] : ['Tüm hareket kütüphanesi']),
      'Tüm antrenman geçmişi, rekorlar ve grafikler',
      'Koça sor kanalında koça soru sorma',
      'Pro üyelere özel kanal ve tüm rozetler',
    ],
  },
  plus: {
    name: 'Plus',
    tagline: 'Ekstra ayrıcalıklar',
    perks: [
      "Pro'daki her şey",
      'Plus üyelere özel kanal',
      'Ayda 1 lig kalkanı: ligden düşmeni engeller',
    ],
  },
  max: {
    name: 'Max',
    tagline: 'Uygulamanın tamamı ve koçun',
    perks: [],
  },
};

// Max uygulamanın tamamını içerir: paket kartında tüm özellikler gruplar halinde yazılır.
export type PerkGroup = { key: 'coach' | 'training' | 'nutrition' | 'community'; title: string; items: string[] };
export const MAX_GROUPS: PerkGroup[] = [
  {
    key: 'coach',
    title: 'Koçun seninle',
    items: [
      'Ayda bir form check (ön, yan, arka fotoğraf) ve koç yorumu',
      'Ayda bir check-in (kilo, ölçü, fotoğraf) ve koç yorumu',
      'Koçun verdiği günlük alışkanlık görevleri',
      'Önce ve sonra fotoğraf karşılaştırması',
      'Koça sor kanalında koça soru sorma',
    ],
  },
  {
    key: 'training',
    title: 'Antrenman',
    items: [
      'Kişiye özel antrenman programı',
      'Tüm hareket kütüphanesi: kas haritası ve adım adım anlatım',
      'Tüm antrenman geçmişi, rekorlar ve grafikler',
    ],
  },
  {
    key: 'nutrition',
    title: 'Beslenme',
    items: [
      'Otomatik makro hesaplama ve kişisel hedef',
      'Kilo trendine göre her hafta güncellenen kalori hedefi',
      'Haftalık yemek planı ve alışveriş listesi',
      'Sınırsız barkod tarama',
    ],
  },
  {
    key: 'community',
    title: 'Topluluk ve rekabet',
    items: [
      'Haftalık lig, sınırsız düello ve ayda 1 lig kalkanı',
      'Tüm kanallar: Pro, Plus ve Max kanalları dahil',
      "Chat'te fotoğraf, GIF ve sesli mesaj seviye beklemeden açık",
      'Tüm rozetler ve Max üyelere özel rozetler',
    ],
  },
];
TIER_INFO.max.perks = MAX_GROUPS.flatMap((g) => g.items);

// Paketin iki kaynağı var: mağaza aboneliği ve koçun elle verdiği paket. Geçerli paket yüksek olanıdır
// (sunucuda 0045'teki higher_tier / apply_store_tier / set_member_tier ile aynı kural).
export function higherTier(a: Tier, b: Tier): Tier {
  return TIER_RANK[a] >= TIER_RANK[b] ? a : b;
}

// Mağazadan yeni paket gelince: uygulamadan gelen eşitleme (onlyUpgrade) mağaza paketini düşürmez.
export function applyStoreTier(
  p: { store: Tier; coach: Tier },
  incoming: Tier,
  onlyUpgrade = false,
): { store: Tier; coach: Tier; tier: Tier } {
  const store = onlyUpgrade ? higherTier(p.store, incoming) : incoming;
  return { store, coach: p.coach, tier: higherTier(store, p.coach) };
}

// Koç paket verince ya da kaldırınca ('free'): mağaza paketi kalır.
export function applyCoachTier(p: { store: Tier; coach: Tier }, coach: Tier): { store: Tier; coach: Tier; tier: Tier } {
  return { store: p.store, coach, tier: higherTier(p.store, coach) };
}
