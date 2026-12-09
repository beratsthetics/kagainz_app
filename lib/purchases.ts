// RevenueCat ile mağaza satın alması. Paketi (profiles.tier) telefon yazmaz: satın alma sonrası
// RevenueCat webhook'u supabase/functions/revenuecat'i çağırır, o da tier'ı sunucuda günceller.
// Anahtar yoksa (web, henüz kurulmamış) satın alma kapalı kalır ve plans ekranı "çok yakında" gösterir.
import { Platform } from 'react-native';
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import type { Tier } from '@/lib/tiers';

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

// Satın alır. Başarılıysa null, kullanıcı vazgeçtiyse 'cancelled', hata varsa mesajı döner.
export async function buy(tier: Exclude<Tier, 'free'>, period: Period): Promise<string | null> {
  try {
    const pkg = await findPackage(tier, period);
    if (!pkg) return 'Bu paket mağazada henüz yok.';
    await Purchases.purchasePackage(pkg);
    return null;
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean | null; message?: string };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    return err.message ?? 'Satın alma tamamlanamadı.';
  }
}

export async function restore(): Promise<string | null> {
  try {
    await Purchases.restorePurchases();
    return null;
  } catch (e) {
    return (e as { message?: string }).message ?? 'Satın almalar geri yüklenemedi.';
  }
}
