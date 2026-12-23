import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { isPreview, seedPreviewStorage } from './preview';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = isPreview || Boolean(url && anonKey);

const realClient = () =>
  createClient(url || 'http://localhost:54321', anonKey || 'missing-key', {
    auth: {
      // Web'de sunucu tarafı render sırasında window olmadığı için depolamayı sadece istemcide kullan.
      storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // Google girişi dönüşünde gelen kodu oturuma çevirmek için (bkz. app/auth/callback.tsx).
      flowType: 'pkce',
    },
  });

// Önizleme modunda (EXPO_PUBLIC_PREVIEW=1) gerçek sunucuya hiç bağlanılmaz: örnek verili sahte istemci kullanılır.
if (isPreview) seedPreviewStorage();
export const supabase = isPreview
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    ((require('./preview/mockSupabase') as typeof import('./preview/mockSupabase')).mockSupabase as unknown as ReturnType<typeof realClient>)
  : realClient();

// Başka üyelerin profilinden okunabilen alanlar (0062). select('*') gizli sütunlar yüzünden reddedilir.
export const PUBLIC_PROFILE = 'id, username, avatar_url, tier, role, xp, created_at';
