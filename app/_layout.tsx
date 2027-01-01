import { BannedScreen } from '@/components/BannedScreen';
import { useAppOpenTracking } from '@/lib/analytics';
import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { Oswald_600SemiBold, Oswald_700Bold } from '@expo-google-fonts/oswald';
import * as Sentry from '@sentry/react-native';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  router,
  Stack,
  ThemeProvider,
  usePathname,
  useSegments,
  type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import 'react-native-reanimated';

import { AppSplash } from '@/components/AppSplash';
import { RestWatcher } from '@/components/RestWatcher';
import { WelcomeTasks } from '@/components/WelcomeTasks';
import { AccountPrompt } from '@/components/AccountPrompt';
import { askAccount } from '@/lib/guestGate';
import { fonts } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CelebrateProvider } from '@/lib/celebrate';
import { DailyProvider } from '@/lib/daily';
import { useCompetitionSync } from '@/lib/competition';
import { useCompetitionBadges } from '@/lib/competitionBadges';
import { useLeaderboardSync } from '@/lib/leaderboard';
import { useCommunityPresence } from '@/lib/presence';
import { useNotificationRouting } from '@/lib/notifications';
import { ProgressProvider } from '@/lib/progress';
import { identify } from '@/lib/purchases';
import { ThemeModeProvider, useTheme } from '@/lib/theme';
import { useReminderSync } from '@/lib/reminders';
import { useWidgetSync } from '@/lib/widget';
import { WorkoutProvider } from '@/lib/workouts';
import { applyLang, translate, useLangPref } from '@/lib/i18n';
import { DemoBar } from '@/components/demo/DemoShell';
import { DemoStage } from '@/components/demo/DemoStage';
import { MobileLanding } from '@/components/demo/MobileLanding';
import { askTour } from '@/lib/tour';
import { DEMO_HIDDEN, isEmbedded, isWebDemo, onDemoMessage, postToShell, WIDE_MIN } from '@/lib/demo';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

// Çökme ve hata raporları. DSN yoksa (yerel geliştirme) Sentry kapalı kalır.
const SENTRY_DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
Sentry.init({ dsn: SENTRY_DSN, enabled: !!SENTRY_DSN && !__DEV__, sendDefaultPii: false });

// Hesap gerektiren ekranlar. Misafir buralara hangi butondan gelirse gelsin geri döner ve hesap penceresi açılır.
const MEMBERS_ONLY = new Set([
  'badges',
  'challenges',
  'checkin',
  'coach',
  'compare',
  'duel',
  'food',
  'form-check',
  'friends',
  'goals',
  'inbox',
  'invite',
  'league',
  'meal-plan',
  'my-program',
  'panel',
  'prize',
  'program-wizard',
  'reminders',
  'season',
  'settings',
  'share',
  'u',
  'week',
  'workout',
]);

function RootLayout() {
  const [loaded, error] = useFonts({
    Oswald_600SemiBold,
    Oswald_700Bold,
    Inter_400Regular,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);
  const { width } = useWindowDimensions();

  if (!loaded) return null;

  // Web önizlemesi geniş ekranda: ortada içinde uygulamanın çalıştığı 3D telefon (iframe), solda tur, sağda ekranlar.
  if (isWebDemo && !isEmbedded && width >= WIDE_MIN)
    return (
      <ThemeModeProvider>
        <DemoStage />
      </ThemeModeProvider>
    );

  return (
    <ThemeModeProvider>
      <AuthProvider>
        <DailyProvider>
          <CelebrateProvider>
            <ProgressProvider>
              <WorkoutProvider>
                <Navigation />
              </WorkoutProvider>
            </ProgressProvider>
          </CelebrateProvider>
        </DailyProvider>
      </AuthProvider>
    </ThemeModeProvider>
  );
}

export default Sentry.wrap(RootLayout);

function Navigation() {
  const { mode, colors } = useTheme();
  const { loading, session } = useAuth();
  const segments = useSegments();
  const [lang, , langLoaded] = useLangPref();
  applyLang(lang);
  useLeaderboardSync();
  useCompetitionSync();
  useCompetitionBadges();
  useCommunityPresence();
  useAppOpenTracking();
  useWidgetSync();
  useReminderSync();
  useNotificationRouting((route) => router.push(route as Href));
  const guestBlocked = !loading && !session && MEMBERS_ONLY.has(segments[0] ?? '');
  const demoBlocked = isWebDemo && DEMO_HIDDEN.has(segments[0] ?? '');
  useEffect(() => {
    if (demoBlocked) router.replace('/');
  }, [demoBlocked]);
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!loading) identify(userId).catch(() => undefined);
  }, [loading, userId]);
  useEffect(() => {
    if (!guestBlocked) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
    askAccount('account');
  }, [guestBlocked]);
  const navTheme = useMemo(() => {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.background,
        border: colors.border,
        text: colors.text,
        primary: colors.text,
      },
    };
  }, [mode, colors]);

  const modal = { headerShown: false, presentation: 'modal' } as const;
  if (!langLoaded) return null;
  return (
    <ThemeProvider value={navTheme}>
      <DemoFrame>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        {/* Dil değişince tüm ekranlar yeni dille yeniden kurulur. */}
        <Stack
          key={lang}
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTitleStyle: { fontFamily: fonts.display, color: colors.text },
            headerTintColor: colors.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="chat/[room]" options={{ title: translate('CHAT') }} />
          <Stack.Screen
            name="onboarding"
            options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen name="plans" options={modal} />
          <Stack.Screen name="goals" options={modal} />
          <Stack.Screen name="food/search" options={modal} />
          <Stack.Screen name="food/scan" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen
            name="workout/index"
            options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen name="workout/summary" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="workout/history" options={{ title: translate('GEÇMİŞ') }} />
          <Stack.Screen name="workout/edit" options={{ title: translate('ANTRENMANI DÜZENLE') }} />
          <Stack.Screen name="library" options={{ title: translate('HAREKETLER') }} />
          <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: translate('AYARLAR') }} />
          <Stack.Screen name="feedback" options={{ title: translate('GERİ BİLDİRİM') }} />
          <Stack.Screen name="badges" options={{ title: translate('ROZETLER') }} />
          <Stack.Screen name="meal-plan" options={{ title: translate('YEMEK PLANI') }} />
          <Stack.Screen name="challenges" options={{ title: translate('MEYDAN OKUMA') }} />
          <Stack.Screen name="form-check/index" options={{ title: translate('FORM CHECK') }} />
          <Stack.Screen name="form-check/[id]" options={{ title: translate('FORM CHECK') }} />
          <Stack.Screen name="coach/index" options={{ title: translate('KOÇ PANELİ') }} />
          <Stack.Screen name="coach/member/[id]" options={{ title: translate('ÜYE') }} />
          <Stack.Screen name="coach/templates" options={{ title: translate('ŞABLONLAR') }} />
          <Stack.Screen name="coach/exercise-new" options={{ title: translate('YENİ HAREKET') }} />
          <Stack.Screen name="coach/influencers" options={{ title: translate('INFLUENCER KODLARI') }} />
          <Stack.Screen name="my-program" options={{ title: translate('PROGRAMIM') }} />
          <Stack.Screen name="program-wizard" options={{ title: translate('SANA ÖZEL PROGRAM') }} />
          <Stack.Screen name="week" options={{ title: translate('HAFTALIK ÖZET') }} />
          <Stack.Screen name="compare" options={{ title: translate('ÖNCE / SONRA') }} />
          <Stack.Screen name="share" options={{ title: translate('PAYLAŞ'), presentation: 'modal' }} />
          <Stack.Screen name="leaderboard" options={{ title: translate('REKABET') }} />
          <Stack.Screen name="league" options={{ title: translate('REKABET') }} />
          <Stack.Screen name="season" options={{ title: translate('REKABET') }} />
          <Stack.Screen name="panel" options={{ title: translate('YÖNETİM PANELİ') }} />
          <Stack.Screen name="prize/[season]" options={{ title: translate('ÖDÜLÜM') }} />
          <Stack.Screen name="duel/index" options={{ title: translate('REKABET') }} />
          <Stack.Screen name="duel/[code]" options={{ title: translate('DÜELLO') }} />
          <Stack.Screen name="checkin/index" options={{ title: translate('CHECK-IN') }} />
          <Stack.Screen name="checkin/[id]" options={{ title: translate('CHECK-IN') }} />
          <Stack.Screen name="u/[username]" options={{ title: '' }} />
          <Stack.Screen name="inbox" options={{ title: translate('BİLDİRİMLER') }} />
          <Stack.Screen name="friends" options={{ title: translate('ARKADAŞLAR') }} />
          <Stack.Screen
            name="post/new"
            options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }}
          />
          <Stack.Screen name="post/[id]" options={{ title: translate('GÖNDERİ') }} />
          <Stack.Screen
            name="story/[user]"
            options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }}
          />
          <Stack.Screen name="invite" options={{ title: translate('DAVET ET') }} />
          <Stack.Screen name="reminders" options={{ title: translate('HATIRLATMALAR') }} />
          <Stack.Screen name="legal/privacy" options={{ title: translate('GİZLİLİK POLİTİKASI') }} />
          <Stack.Screen name="legal/terms" options={{ title: translate('KULLANIM ŞARTLARI') }} />
        </Stack>
        <RestWatcher />
        <WelcomeTasks />
        <AccountPrompt />
        <BannedScreen />
        <AppSplash ready={!loading} />
      </DemoFrame>
    </ThemeProvider>
  );
}

// Web önizlemesi: dış sayfadaki rehberden gelen geçiş ve tur isteklerini uygular, açık ekranı ona bildirir.
// Dar ekranda (telefon tarayıcısı) uygulamayı üstte önizleme çubuğuyla sarar. Önizleme dışında hiçbir şey yapmaz.
function DemoFrame({ children }: { children: ReactNode }) {
  if (!isWebDemo) return <>{children}</>;
  return <DemoBridge>{children}</DemoBridge>;
}

function demoGo(path: string) {
  router.navigate(path as Href);
}

function demoTour() {
  router.navigate('/');
  askTour(true);
}

function DemoBridge({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    if (isEmbedded) postToShell({ at: pathname });
  }, [pathname]);
  useEffect(
    () =>
      onDemoMessage((m) => {
        if (m.go) demoGo(m.go);
        if (m.tour) demoTour();
      }),
    [],
  );
  if (isEmbedded) return <>{children}</>;
  return <MobileDemo pathname={pathname}>{children}</MobileDemo>;
}

// Telefon tarayıcısı: önce açılış sayfası, telefona dokununca uygulama tam ekran açılır.
function MobileDemo({ pathname, children }: { pathname: string; children: ReactNode }) {
  const [mode, setMode] = useState<'landing' | 'entering' | 'app'>('landing');
  return (
    <MobileLanding mode={mode} setMode={setMode} onGo={demoGo} onTour={demoTour}>
      <DemoBar at={pathname} onGo={demoGo} onTour={demoTour} hidden={mode !== 'app'} onHome={() => setMode('landing')}>
        {children}
      </DemoBar>
    </MobileLanding>
  );
}
