// Kanal listesindeki son mesaj ve koçun sabitlediği mesaj (0037 room_previews).
// Sunucu güncel değilse sessizce boş döner; liste kanal açıklamalarıyla çalışmaya devam eder.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from './auth';
import type { RoomPreview } from './channels';
import { isSupabaseConfigured, supabase } from './supabase';

export function useRoomPreviews() {
  const { session } = useAuth();
  const [previews, setPreviews] = useState<Record<string, RoomPreview>>({});

  const load = useCallback(async () => {
    if (!session || !isSupabaseConfigured) return setPreviews({});
    const { data, error } = await supabase.rpc('room_previews');
    if (error || !data) return;
    const next: Record<string, RoomPreview> = {};
    for (const r of data as RoomPreview[]) next[r.room_id] = r;
    setPreviews(next);
  }, [session]);

  useEffect(() => {
    load();
    const timer = setInterval(() => AppState.currentState !== 'background' && load(), 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [load]);

  return { previews, reload: load };
}
