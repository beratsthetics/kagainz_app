// Panel > Sohbet: özellik başına gereken seviye (chat_feature_levels). Pro/Plus 1 seviye erken, Max hepsi açık.
import { useEffect, useState } from 'react';

import { Text } from '@/components/T';
import { Body, Button, Card, Label, Row, Stepper } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

type Level = { feature: string; min_level: number; label: string };

export function ChatLevelsAdmin() {
  const colors = useColors();
  const [rows, setRows] = useState<Level[] | null>(null);
  const [orig, setOrig] = useState<Level[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!isSupabaseConfigured) return setRows([]);
    supabase.from('chat_feature_levels').select('feature, min_level, label').order('min_level').then(({ data }) => {
      setRows((data ?? []) as Level[]);
      setOrig((data ?? []) as Level[]);
    });
  }, []);
  async function save() {
    setBusy(true);
    setMsg(null);
    for (const r of rows ?? []) {
      if (orig.find((o) => o.feature === r.feature)?.min_level === r.min_level) continue;
      const { error } = await supabase.from('chat_feature_levels').update({ min_level: r.min_level }).eq('feature', r.feature);
      if (error) {
        setBusy(false);
        return setMsg(error.message);
      }
    }
    setOrig(rows ?? []);
    setBusy(false);
    setMsg(tx('Kaydedildi ✓'));
  }
  const dirty = (rows ?? []).some((r) => orig.find((o) => o.feature === r.feature)?.min_level !== r.min_level);
  return (
    <Card>
      <Label>Sohbet kilitleri</Label>
      <Body muted style={{ fontSize: 13 }}>Ücretsiz üyenin bu özelliği açmak için ulaşması gereken seviye. Pro ve Plus bir seviye erken açar, Max'ta hepsi açık.</Body>
      {rows?.map((r) => (
        <Row key={r.feature} style={{ justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Text raw style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text }}>{r.label}</Text>
          <Stepper value={r.min_level} min={1} max={30} onChange={(v: number) => setRows((p) => p!.map((x) => (x.feature === r.feature ? { ...x, min_level: v } : x)))} />
        </Row>
      ))}
      <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
        {msg && <Text raw style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{msg}</Text>}
        <Button title="Kaydet" onPress={save} loading={busy} disabled={!dirty || busy} />
      </Row>
    </Card>
  );
}
