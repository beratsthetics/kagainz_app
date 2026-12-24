// Hesabı kapatılan üye uygulamanın yerine bunu görür (0063). İtiraz, çıkış ve hesap silme buradan yapılır.
import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/T';
import { Body, Button, Input } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { SUPPORT_EMAIL } from '@/lib/moderation';
import { supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { userError } from '@/lib/userError';

export function BannedScreen() {
  const { session, profile, signOut, deleteAccount, refreshProfile } = useAuth();
  const colors = useColors();
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!session || !profile?.banned_at) return null;

  async function appeal() {
    const { error } = await supabase.rpc('appeal_ban', { note: note.trim() });
    setMsg(error ? userError(error.message) : tx('İtirazın iletildi.'));
  }

  return (
    <SafeAreaView style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.background }]}>
      <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.text }}>Hesabın kapatıldı</Text>
      <Body muted>Paylaştığın bir fotoğraf +18 olarak algılandı. Yanlışsa itiraz et, koç bakacak.</Body>
      <Input value={note} onChangeText={setNote} placeholder={tx('Neden yanlış olduğunu yaz')} multiline maxLength={500} />
      <Button title="İtiraz et" onPress={appeal} />
      {msg && <Body style={{ fontSize: 14 }}>{msg}</Body>}
      <Body muted style={{ fontSize: 13 }} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}>
        {SUPPORT_EMAIL}
      </Body>
      <Button title="Tekrar bak" variant="outline" onPress={refreshProfile} />
      <Button title="Çıkış yap" variant="outline" onPress={signOut} />
      <Button
        title={confirmDelete ? 'Silmek için tekrar dokun' : 'Hesabımı sil'}
        variant="outline"
        onPress={async () => {
          if (!confirmDelete) return setConfirmDelete(true);
          setMsg(await deleteAccount());
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { justifyContent: 'center', padding: spacing.lg, gap: spacing.md },
});
