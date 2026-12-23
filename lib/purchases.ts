// RevenueCat ile mağaza satın alması. Paketi (profiles.tier) telefon yazmaz: satın alma sonrası
// RevenueCat webhook'u supabase/functions/revenuecat'i çağırır, o da tier'ı sunucuda günceller.
// Anahtar yoksa (web, henüz kurulmamış) satın alma kapalı kalır ve plans ekranı "çok yakında" gösterir.
import { Platform } from 'react-native';
import Purchases, { INTRO_ELIGIBILITY_STATUS, PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import { supabase } from '@/lib/supabase';
import type { Tier } from '@/lib/tiers';
import { userError } from '@/lib/userError';

export type Period = 'month' | 'year';

const API_KEY = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

export const purchasesEnabled = !!API_KEY;

let configured = false;
let current: string | null = null;

// Her oturum açan üye RevenueCat'te Supabase kullanıcı kimliğiyle tanınır; webhook bu kimliği kullanır.
export async function identify(userId: string | null) {
  if (!API_KEY || userId === current) return;
  if (!configured) {
    if (!userId) return;
    Purchases.configure({ apiKey: API_KEY, appUserID: userId });
    configured = true;
  } else if (userId) {
    await Purchases.logIn(userId);
  } else {
    await Purchases.logOut().catch(() => undefined);
  }
  current = userId;
}

// RevenueCat'teki varsayılan offering'de paket kimlikleri: pro_month, pro_year, plus_month, ... max_year.
async function findPackage(tier: Exclude<Tier, 'free'>, period: Period): Promise<PurchasesPackage | null> {
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages.find((p) => p.identifier === `${tier}_${period}`) ?? null;
}

// Mağazanın gösterdiği gerçek fiyat (para birimi ve vergi dahil). Ekrandaki fiyat bundan yazılır;
// koddaki fiyat (lib/tiers PRICES) yalnız mağaza cevap vermezse yedek olarak kullanılır.
export type StorePrice = { price: string; perMonth: string | null };
export async function storePrice(tier: Exclude<Tier, 'free'>, period: Period): Promise<StorePrice | null> {
  if (!API_KEY || !configured) return null;
  try {
    const pkg = await findPackage(tier, period);
    if (!pkg) return null;
    return { price: pkg.product.priceString, perMonth: pkg.product.pricePerMonthString ?? null };
  } catch {
    return null;
  }
}

// Satın alma ya da geri yüklemeden sonra paketi hemen sunucuda yazdırır (supabase/functions/revenuecat,
// RevenueCat'ten okur). Fonksiyon kurulu değilse null döner; o zaman webhook beklenir.
export async function syncTier(): Promise<Tier | null> {
  try {
    const { data, error } = await supabase.functions.invoke('revenuecat', { method: 'POST', body: { sync: true } });
    if (error) return null;
    const tier = (data as { tier?: string } | null)?.tier;
    return tier === 'free' || tier === 'pro' || tier === 'plus' || tier === 'max' ? tier : null;
  } catch {
    return null;
  }
}

// Ücretsiz deneme: mağazada pakete ücretsiz giriş teklifi (ör. 7 gün) tanımlıysa gün sayısını döner.
// Deneme App Store Connect / Google Play Console'da abonelik ürününe eklenir, kodda fiyat yoktur.
// iOS'ta daha önce deneme kullanan üyeye gösterilmez.
const UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
export async function trialDays(tier: Exclude<Tier, 'free'>, period: Period): Promise<number | null> {
  if (!API_KEY || !configured) return null;
  try {
    const pkg = await findPackage(tier, period);
    const intro = pkg?.product.introPrice;
    if (!pkg || !intro || intro.price !== 0) return null;
    if (Platform.OS === 'ios') {
      const el = await Purchases.checkTrialOrIntroductoryPriceEligibility([pkg.product.identifier]);
      if (el[pkg.product.identifier]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE) return null;
    }
    return intro.periodNumberOfUnits * (UNIT_DAYS[intro.periodUnit] ?? 1) * Math.max(1, intro.cycles);
  } catch {
    return null;
  }
}

// Satın alır. Başarılıysa null, kullanıcı vazgeçtiyse 'cancelled', hata varsa mesajı döner.
export async function buy(tier: Exclude<Tier, 'free'>, period: Period): Promise<string | null> {
  // Çıkış yapınca RevenueCat anonim kullanıcıya düşer; hesapsız alınan paket kimseye yazılamaz.
  if (!configured || !current) return 'Satın almak için önce giriş yap.';
  try {
    const pkg = await findPackage(tier, period);
    if (!pkg) return 'Bu paket mağazada henüz yok.';
    await Purchases.purchasePackage(pkg);
    return null;
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean | null; message?: string };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    return userError(err.message, 'Satın alma tamamlanamadı.');
  }
}

export async function restore(): Promise<string | null> {
  // Çıkış yapınca RevenueCat anonim kullanıcıya düşer; hesapsız alınan paket kimseye yazılamaz.
  if (!configured || !current) return 'Satın almak için önce giriş yap.';
  try {
    await Purchases.restorePurchases();
    return null;
  } catch (e) {
    return userError((e as { message?: string }).message, 'Satın almalar geri yüklenemedi.');
  }
}
