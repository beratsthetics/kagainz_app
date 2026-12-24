import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { registerPushToken } from './notifications';
import { forgetRef, pendingRef, redeemCode } from './refcode';
import { attachUser } from './store';
import { isSupabaseConfigured, supabase } from './supabase';
import type { Tier } from './tiers';
import { userError } from '@/lib/userError';

export type Role = 'member' | 'coach' | 'moderator';
export type Profile = {
  id: string;
  username: string | null;
  tier: Tier;
  role?: Role;
  muted_until?: string | null;
  // +18 fotoğraf taraması hesabı kapattıysa (0063).
  banned_at?: string | null;
  avatar_url?: string | null;
  created_at?: string;
  // Davet ödülü: ücretsiz üye bu tarihe kadar Pro sayılır (0008).
  bonus_until?: string | null;
  invited_by?: string | null;
  // Influencer kodu (0014).
  ref_code?: string | null;
  // Hoş geldin görevlerinin ödülü alındı mı (0017).
  welcome_claimed?: boolean;
  // Aktiflik puanı; seviye lib/levels.ts ile hesaplanır (0009).
  xp?: number;
};

// Sunucudaki my_tier() ile aynı kural.
export function effectiveTier(p: Profile | null): Tier {
  if (!p) return 'free';
  if (p.tier === 'free' && p.bonus_until && new Date(p.bonus_until).getTime() > Date.now()) return 'pro';
  return p.tier;
}

// phone: telefonla giriş/kayıt, email: e-postayla giriş/kayıt,
// link_phone: e-posta veya Google ile girmiş kullanıcının hesabına numara eklemesi (chat'e yazmak için).
export type CodeMethod = 'phone' | 'email' | 'link_phone';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  tier: Tier;
  isCoach: boolean;
  loading: boolean;
  // Chat'e yazabilmek için: kullanıcı adı seçilmiş (ve REQUIRE_PHONE açıksa numara doğrulanmış) olmalı.
  canPost: boolean;
  hasPhone: boolean;
  sendCode: (method: CodeMethod, target: string) => Promise<string | null>;
  verifyCode: (method: CodeMethod, target: string, code: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<string | null>;
  // Sadece iOS: Apple'ın yerel penceresi, kimlik jetonu Supabase'e verilir.
  signInWithApple: () => Promise<string | null>;
  // E-posta + şifre. Kayıtta "Confirm email" açıksa oturum açılmaz, needsConfirm döner.
  passwordAuth: (mode: 'signin' | 'signup', email: string, password: string) => Promise<{ error: string | null; needsConfirm?: boolean }>;
  setUsername: (username: string) => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
};

const AuthContext = createContext<AuthState | null>(null);

WebBrowser.maybeCompleteAuthSession();

// SMS sağlayıcısı bağlanınca true yap; sunucuda da public.can_post() içindeki telefon şartını geri ekle.
export const REQUIRE_PHONE = false;

function passwordError(message: string) {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-posta ya da şifre yanlış.';
  if (m.includes('email not confirmed')) return 'E-postanı henüz onaylamadın. Gelen kutundaki onay linkine tıkla.';
  if (m.includes('already registered')) return 'Bu e-postayla zaten hesap var. "Giriş yap"ı seç.';
  if (m.includes('password')) return 'Şifre en az 6 karakter olmalı.';
  if (m.includes('rate limit')) return 'Çok fazla deneme yaptın, biraz sonra tekrar dene.';
  return userError(message);
}

// "0532 123 45 67" veya "532..." -> "+905321234567"
export function normalizeTrPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('90')) return `+${digits}`;
  if (digits.startsWith('0')) return `+9${digits}`;
  return `+90${digits}`;
}

export function formatTarget(method: CodeMethod, target: string) {
  return method === 'email' ? target.trim().toLowerCase() : normalizeTrPhone(target);
}

const GOOGLE_REDIRECT_PATH = 'auth/callback';
const RESET_PATH = 'auth/reset';

// Şifre sıfırlama linki gönderir; linke tıklayınca uygulamada yeni şifre ekranı açılır.
export async function sendPasswordReset(email: string) {
  const redirectTo = Platform.OS === 'web' ? `${window.location.origin}/${RESET_PATH}` : Linking.createURL(RESET_PATH);
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  return error ? passwordError(error.message) : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    if (!userId) return setProfile(null);
    // Üyenin kendi gizli alanları (hediye süresi, susturma) yalnız my_profile ile gelir (0062); kurulmadıysa tablodan okunur.
    const own = await supabase.rpc('my_profile');
    const data = (own.data as Profile[] | null)?.[0] ?? (await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()).data;
    setProfile((data as Profile | null) ?? { id: userId, username: null, tier: 'free' });
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      loadProfile(s?.user.id);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  // Hesaptaki veriyi (günlük, antrenmanlar, rozetler) bu cihazla eşitle ve bildirim token'ını kaydet.
  const userId = session?.user.id ?? null;
  useEffect(() => {
    attachUser(userId);
    if (userId) registerPushToken();
  }, [userId]);

  // Linkten ya da kayıt formundan gelen influencer kodu girişten sonra hesaba yazılır.
  useEffect(() => {
    if (!profile?.id || profile.invited_by || profile.ref_code) return;
    pendingRef().then(async (code) => {
      if (!code) return;
      const { data } = await redeemCode(code);
      forgetRef();
      if (data) loadProfile(profile.id);
    });
  }, [profile?.id, profile?.invited_by, profile?.ref_code, loadProfile]);

  const hasPhone = Boolean(session?.user.phone);

  const value: AuthState = {
    session,
    profile,
    tier: effectiveTier(profile),
    isCoach: profile?.role === 'coach',
    loading,
    hasPhone,
    canPost: Boolean((hasPhone || !REQUIRE_PHONE) && profile?.username),
    async sendCode(method, target) {
      const t = formatTarget(method, target);
      const { error } =
        method === 'email'
          ? await supabase.auth.signInWithOtp({ email: t })
          : method === 'phone'
            ? await supabase.auth.signInWithOtp({ phone: t })
            : await supabase.auth.updateUser({ phone: t });
      return error ? userError(error.message) : null;
    },
    async verifyCode(method, target, code) {
      const t = formatTarget(method, target);
      const { error } =
        method === 'email'
          ? await supabase.auth.verifyOtp({ email: t, token: code, type: 'email' })
          : await supabase.auth.verifyOtp({ phone: t, token: code, type: method === 'phone' ? 'sms' : 'phone_change' });
      if (!error && method === 'link_phone') await supabase.auth.refreshSession();
      return error ? userError(error.message) : null;
    },
    async passwordAuth(mode, email, password) {
      const e = email.trim().toLowerCase();
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: e, password });
        return { error: error ? passwordError(error.message) : null };
      }
      const { data, error } = await supabase.auth.signUp({ email: e, password });
      if (error) return { error: passwordError(error.message) };
      // Supabase, var olan e-posta için hata vermek yerine kimliksiz kullanıcı döndürür.
      if (data.user && !data.user.identities?.length) return { error: 'Bu e-postayla zaten hesap var. "Giriş yap"ı seç.' };
      return { error: null, needsConfirm: !data.session };
    },
    async signInWithGoogle() {
      // Web'de sayfa Google'a gider ve /auth/callback'e döner; mobilde uygulama içi tarayıcı açılır.
      const redirectTo =
        Platform.OS === 'web'
          ? `${window.location.origin}/${GOOGLE_REDIRECT_PATH}`
          : Linking.createURL(GOOGLE_REDIRECT_PATH);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
      });
      if (error) return userError(error.message);
      if (Platform.OS === 'web' || !data.url) return null;

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success')
        return result.type === 'cancel' || result.type === 'dismiss' ? 'cancelled' : 'Google girişi tamamlanamadı.';
      const code = new URL(result.url).searchParams.get('code');
      if (!code) return 'Google girişi tamamlanamadı.';
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      return exchangeError ? userError(exchangeError.message) : null;
    },
    async signInWithApple() {
      try {
        const cred = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
        if (!cred.identityToken) return 'Apple girişi tamamlanamadı.';
        const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
        return error ? userError(error.message) : null;
      } catch (e) {
        const err = e as { code?: string; message?: string };
        if (err.code === 'ERR_REQUEST_CANCELED') return 'cancelled';
        return userError(err.message, 'Apple girişi tamamlanamadı.');
      }
    },
    async setUsername(username) {
      if (!session) return 'Önce giriş yapmalısın.';
      const { error } = await supabase.from('profiles').update({ username }).eq('id', session.user.id);
      if (error) return error.code === '23505' ? 'Bu kullanıcı adı alınmış.' : userError(error.message);
      await loadProfile(session.user.id);
      return null;
    },
    refreshProfile: () => loadProfile(session?.user.id),
    async signOut() {
      await supabase.auth.signOut();
    },
    // Hesabı ve tüm kayıtlarını siler; hata varsa mesajını döner.
    async deleteAccount() {
      const uid = session?.user.id;
      if (!uid) return null;
      // Önce sunucu: dosyaları ve hesabı birlikte siler (supabase/functions/delete-account). Fonksiyon henüz
      // kurulmamışsa eski yola düşülür: dosyalar telefondan silinir, sonra hesap.
      const { data: res, error: fnError } = await supabase.functions.invoke<{ ok?: boolean }>('delete-account', { method: 'POST' });
      if (!fnError && res?.ok) {
        leaveForSignOut();
        await supabase.auth.signOut();
        return null;
      }
      const reply = (fnError as { context?: Response } | null)?.context;
      if (reply instanceof Response && reply.status !== 404) {
        const body = (await reply.json().catch(() => null)) as { error?: string } | null;
        return userError(body?.error ?? fnError!.message);
      }
      // Fotoğraflar önce silinir; hesap gidince klasöre erişim kalmaz.
      for (const bucket of ['avatars', 'checkins', 'form-checks']) {
        const { data } = await supabase.storage.from(bucket).list(uid, { limit: 1000 });
        if (data?.length) await supabase.storage.from(bucket).remove(data.map((f) => `${uid}/${f.name}`));
      }
      // Chat dosyaları oda/kullanıcı/dosya diye durur: her odadaki kendi klasörünü boşalt (0033 SQL ile odası kapalı olanlar da görünür).
      const { data: rooms } = await supabase.storage.from('chat').list('', { limit: 1000 });
      for (const room of rooms ?? []) {
        const { data } = await supabase.storage.from('chat').list(`${room.name}/${uid}`, { limit: 1000 });
        if (data?.length) await supabase.storage.from('chat').remove(data.map((f) => `${room.name}/${uid}/${f.name}`));
      }
      const { error } = await supabase.rpc('delete_my_account');
      if (error) return userError(error.message);
      leaveForSignOut();
      await supabase.auth.signOut();
      return null;
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}

// Çıkış ya da hesap silme: önce hesap gerektiren ekrandan (Ayarlar) ana sayfaya dönülür. Yoksa oturum kapanınca
// kök layout'taki misafir kilidi devreye girer ve kişi çıkış yapar yapmaz "hesap oluştur" penceresiyle karşılaşır.
export function leaveForSignOut() {
  try {
    router.dismissTo('/');
  } catch {
    router.replace('/');
  }
}

// Giriş ekranı kapanır, kişi giriş/kayıt butonuna bastığı sayfaya döner.
export function leaveAuth() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/');
}

// Girişten sonra: kullanıcı adı yoksa onu sor (oradan ilk kurulum açılır), varsa geldiği sayfaya dön.
// E-posta, Google ve Apple girişi de telefon/web girişiyle aynı yoldan geçer.
export async function finishSignIn() {
  const next = await nextAfterSignIn().catch(() => null);
  if (next) router.replace(next);
  else leaveAuth();
}

export async function nextAfterSignIn(): Promise<'/auth/username' | null> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return null;
  const { data, error } = await supabase.from('profiles').select('username').eq('id', user.user.id).maybeSingle();
  // Profil okunamadıysa (ağ hatası) kişiyi kullanıcı adı ekranına zorla sokma.
  if (error) return null;
  return data?.username ? null : '/auth/username';
}

// Chat'e yazabilmek için eksik olan adım: giriş, (gerekirse) numara doğrulama ya da kullanıcı adı.
export function useJoinStep(): {
  title: string;
  hint: string;
  href: '/auth' | '/auth/phone?link=1' | '/auth/username';
} | null {
  const { session, hasPhone, profile } = useAuth();
  if (!session) return { title: 'Hesap oluştur', hint: 'Ücretsiz hesapla topluluğa katıl.', href: '/auth' };
  if (REQUIRE_PHONE && !hasPhone)
    return {
      title: 'Numaramı doğrula',
      hint: "Chat'e yazmak için numaranı bir kez doğrula.",
      href: '/auth/phone?link=1',
    };
  if (!profile?.username)
    return { title: 'Kullanıcı adı seç', hint: 'Bir kullanıcı adı seç, yazmaya başla.', href: '/auth/username' };
  return null;
}
