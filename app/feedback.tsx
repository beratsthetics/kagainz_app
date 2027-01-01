// Geri bildirim: öneri, hata ya da şikayet yaz, gönder. Yönetim Panel > Geri bildirimler'de okur.
// Hesap gerekmez (web önizlemesini deneyenler de yazabilir); hesapsızken isteğe bağlı e-posta sorulur.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/T';
import {
  Body,
  Button,
  Card,
  Chip,
  Icon,
  Input,
  Label,
  Reveal,
  Row,
  Screen,
  Title,
  type IconName,
} from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { isDemo } from '@/lib/demo';
import { FEEDBACK_AREAS, FEEDBACK_KINDS, FEEDBACK_MAX, sendFeedback, type FeedbackKind } from '@/lib/feedback';
import { tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { userError } from '@/lib/userError';

const KIND_ICON: Record<FeedbackKind, IconName> = {
  oneri: { ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' },
  hata: { ios: 'ladybug.fill', android: 'bug_report', web: 'bug_report' },
  sikayet: { ios: 'exclamationmark.bubble.fill', android: 'feedback', web: 'feedback' },
};

export default function FeedbackScreen() {
  const colors = useColors();
  const { session } = useAuth();
  // Web önizlemesinde örnek hesap açık görünür ama gönderen gerçekte hesapsız bir ziyaretçidir.
  const guest = !session || isDemo;
  const params = useLocalSearchParams<{ kind?: string }>();
  const [kind, setKind] = useState<FeedbackKind>(() =>
    FEEDBACK_KINDS.some((k) => k.id === params.kind) ? (params.kind as FeedbackKind) : 'oneri',
  );
  useEffect(() => {
    if (FEEDBACK_KINDS.some((k) => k.id === params.kind)) setKind(params.kind as FeedbackKind);
  }, [params.kind]);
  const [area, setArea] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const ready = message.trim().length >= 3;

  async function send() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await sendFeedback({ kind, message, area, contact: guest ? contact : null });
    setBusy(false);
    if (err) return setError(userError(err, 'Gönderilemedi. Biraz sonra tekrar dene.'));
    setSent(true);
  }

  function again() {
    setMessage('');
    setArea(null);
    setSent(false);
  }

  if (sent) {
    return (
      <Screen edges={[]}>
        <Reveal index={0}>
          <Card style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: colors.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={30} color={colors.accentBright} />
            </View>
            <Title style={{ textAlign: 'center' }}>Teşekkürler</Title>
            <Body muted style={{ textAlign: 'center' }}>
              Yazdığın Kagainz ekibine ulaştı. Hepsini tek tek okuyoruz.
            </Body>
          </Card>
        </Reveal>
        <Reveal index={1}>
          <View style={{ gap: spacing.sm }}>
            <Button title="Bir tane daha yaz" variant="outline" onPress={again} />
            <Button title="Kapat" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
        </Reveal>
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Reveal index={0}>
        <View style={{ gap: 4 }}>
          <Title>Bize yaz</Title>
          <Body muted>Neyi değiştirelim, neyi düzeltelim, seni ne rahatsız ediyor? Her mesajı okuyoruz.</Body>
        </View>
      </Reveal>

      <Reveal index={1}>
        <View style={{ gap: spacing.sm }}>
          <Label>Ne hakkında?</Label>
          {FEEDBACK_KINDS.map((k) => {
            const on = k.id === kind;
            return (
              <Pressable
                key={k.id}
                onPress={() => setKind(k.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tx(k.label)}>
                <Row
                  gap={spacing.md}
                  style={{
                    alignItems: 'center',
                    padding: spacing.md,
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: on ? colors.accent : colors.border,
                    backgroundColor: on ? colors.accentSoft : colors.surface,
                  }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? colors.accent : colors.surfaceHigh,
                    }}>
                    <Icon name={KIND_ICON[k.id]} size={20} color={on ? colors.primaryText : colors.textMuted} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text }}>{k.label}</Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{k.sub}</Text>
                  </View>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      borderWidth: 2,
                      borderColor: on ? colors.accent : colors.borderStrong,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />}
                  </View>
                </Row>
              </Pressable>
            );
          })}
        </View>
      </Reveal>

      <Reveal index={2}>
        <View style={{ gap: spacing.sm }}>
          <Label>Hangi bölümle ilgili? (isteğe bağlı)</Label>
          <Row gap={spacing.xs} style={{ flexWrap: 'wrap' }}>
            {FEEDBACK_AREAS.map((a) => (
              <Chip key={a} label={a} active={area === a} onPress={() => setArea(area === a ? null : a)} />
            ))}
          </Row>
        </View>
      </Reveal>

      <Reveal index={3}>
        <View style={{ gap: spacing.sm }}>
          <Label>Mesajın</Label>
          <Input
            value={message}
            onChangeText={setMessage}
            placeholder={
              kind === 'hata'
                ? 'ör. Antrenmanı bitir deyince ekran donuyor'
                : kind === 'sikayet'
                  ? 'ör. Bildirimler çok sık geliyor'
                  : 'ör. Yemeklere favori ekleyebilsem güzel olur'
            }
            multiline
            numberOfLines={6}
            maxLength={FEEDBACK_MAX}
            textAlignVertical="top"
            style={{ minHeight: 140, alignItems: 'flex-start', paddingTop: spacing.sm }}
          />
          <Text style={{ alignSelf: 'flex-end', fontFamily: fonts.body, fontSize: 12, color: colors.textDim }}>
            {message.length}/{FEEDBACK_MAX}
          </Text>
        </View>
      </Reveal>

      {guest && (
        <Reveal index={4}>
          <View style={{ gap: spacing.sm }}>
            <Label>E-posta (isteğe bağlı)</Label>
            <Input
              value={contact}
              onChangeText={setContact}
              placeholder="Dönüş yapmamızı istersen"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              maxLength={120}
            />
          </View>
        </Reveal>
      )}

      <Reveal index={5}>
        <View style={{ gap: spacing.sm }}>
          {error && <Body style={{ color: colors.danger, fontSize: 13 }}>{error}</Body>}
          <Button
            title="Gönder"
            icon={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
            onPress={send}
            loading={busy}
            disabled={!ready}
          />
        </View>
      </Reveal>
    </Screen>
  );
}
