// Yayın kontrolü: canlı uygulamanın çalışması için kurulması gereken parçalar tamam mı?
// Sunucu tarafı setup_status() (0044) ile, uygulama tarafı derleme ayarlarıyla kontrol edilir.
// Eksik olan satırın altında ne yapılacağı yazar.
import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, Card, Icon, Label, Row } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { purchasesEnabled } from '@/lib/purchases';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';

type Status = {
  sql_0039: boolean;
  sql_0041: boolean;
  sql_0042: boolean;
  sql_0043: boolean;
  cron: boolean;
  cron_jobs: string[];
  push_hook: boolean;
  push_tokens: number;
};

type Check = { label: string; ok: boolean; fix: string };

const JOBS = ['kagainz-week-close', 'kagainz-week-warn', 'kagainz-season-close', 'kagainz-broadcasts'];

function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

export function checksFrom(s: Status | null): Check[] {
  const sqlOk = !!s && s.sql_0039 && s.sql_0041 && s.sql_0042 && s.sql_0043;
  const missingJobs = s ? JOBS.filter((j) => !s.cron_jobs.includes(j)) : JOBS;
  return [
    {
      label: 'Veritabanı güncel (SQL 0039–0044)',
      ok: sqlOk,
      fix: s ? 'kagainz_sql_0039_0044.sql dosyasını Supabase > SQL Editor\'de çalıştır.' : 'Önce kagainz_sql_0039_0044.sql dosyasını Supabase > SQL Editor\'de çalıştır; bu kontrol de onunla gelir.',
    },
    {
      label: 'Zamanlanmış görevler (lig, sezon, planlı duyuru)',
      ok: !!s && s.cron && missingJobs.length === 0,
      fix: !s?.cron
        ? 'Supabase > Database > Extensions\'tan pg_cron\'u aç, sonra 0031 ve 0034 SQL dosyalarını tekrar çalıştır.'
        : `Eksik görev: ${missingJobs.join(', ')}. 0031 ve 0034 SQL dosyalarını tekrar çalıştır.`,
    },
    {
      label: 'Bildirim tetikleyicisi',
      ok: !!s?.push_hook,
      fix: 'Supabase > Database > Webhooks: notifications tablosunun Insert olayı için push fonksiyonunu çağıran bir webhook ekle.',
    },
    {
      label: 'Telefonlar bildirime kayıtlı',
      ok: !!easProjectId(),
      fix: 'Repo klasöründe npx eas-cli@latest init çalıştır (app.json\'a proje kimliği yazar), sonra yeni build al.',
    },
    {
      label: 'Mağaza satın alması açık',
      ok: purchasesEnabled,
      fix: 'EAS ortamlarına EXPO_PUBLIC_REVENUECAT_IOS_KEY ve EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ekle.',
    },
  ];
}

export function SetupCheck() {
  const colors = useColors();
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('setup_status');
    setStatus(error ? null : (data as Status));
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const checks = checksFrom(status);
  const open = checks.filter((c) => !c.ok).length;

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          <Label>Yayın kontrolü</Label>
          <Body muted style={{ fontSize: 13 }}>
            {loading ? 'Kontrol ediliyor…' : open === 0 ? 'Her şey kurulu.' : `${open} eksik var. Hepsi tamamlanınca canlı uygulama tam çalışır.`}
          </Body>
        </View>
        <Button title="Yenile" variant="outline" onPress={load} loading={loading} />
      </Row>
      <View>
        {checks.map((c) => (
          <View key={c.label} style={{ paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
            <Row gap={spacing.sm} style={{ alignItems: 'center' }}>
              <Icon
                name={c.ok ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' } : { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' }}
                size={18}
                color={c.ok ? colors.success : colors.danger}
              />
              <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{c.label}</Text>
            </Row>
            {!c.ok && <Body muted style={{ fontSize: 13, paddingLeft: 26 }}>{c.fix}</Body>}
          </View>
        ))}
      </View>
    </Card>
  );
}
