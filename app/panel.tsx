// Yönetim paneli (kagainz.com/panel): koçun uygulamada yönetebildiği her şey tek yerde.
// Bilgisayarda solda menü, telefonda üstte kaydırılabilir sekmeler. Sadece koç hesapları;
// veriler sunucudaki koç yetkisiyle (RLS / is_coach) korunur, bu ekran sadece arayüzdür.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import Head from 'expo-router/head';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { AnalyticsAdmin } from '@/components/panel/AnalyticsAdmin';
import { BroadcastAdmin } from '@/components/panel/BroadcastAdmin';
import { FeedbackAdmin } from '@/components/panel/FeedbackAdmin';
import { MembersAdmin } from '@/components/panel/MembersAdmin';
import { ModerationAdmin } from '@/components/panel/ModerationAdmin';
import { RevenueAdmin } from '@/components/panel/RevenueAdmin';
import { LiveBar } from '@/components/panel/LiveBar';
import { ChatLevelsAdmin } from '@/components/panel/ChatLevelsAdmin';
import { RulesCard } from '@/components/panel/RulesCard';
import { SeasonAdmin } from '@/components/panel/SeasonAdmin';
import { SetupCheck } from '@/components/panel/SetupCheck';
import { Text } from '@/components/T';
import { Button, EmptyState, Icon, PressScale, Screen, SkeletonList, type IconName } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

import CoachHome from './coach';
import InfluencersScreen from './coach/influencers';
import TemplatesScreen from './coach/templates';
import LibraryScreen from './library';

type Section =
  | 'analytics'
  | 'revenue'
  | 'members'
  | 'feedback'
  | 'moderation'
  | 'push'
  | 'inbox'
  | 'season'
  | 'templates'
  | 'exercises'
  | 'influencers'
  | 'chat'
  | 'setup';
const SECTIONS: { id: Section; label: string; sub: string; icon: IconName }[] = [
  {
    id: 'analytics',
    label: 'Analiz',
    sub: 'Kaç kişi, ne kadar düzenli, en çok ne kullanılıyor',
    icon: { ios: 'chart.bar.xaxis', android: 'insights', web: 'insights' },
  },
  {
    id: 'revenue',
    label: 'Gelir ve dönüşüm',
    sub: 'Satışlar, abonelikler, kayıttan satın almaya huni',
    icon: { ios: 'chart.line.uptrend.xyaxis', android: 'payments', web: 'payments' },
  },
  {
    id: 'members',
    label: 'Üyeler',
    sub: 'Üye bul, aktifliği, kullanımı, ödemeleri',
    icon: { ios: 'person.2.fill', android: 'group', web: 'group' },
  },
  {
    id: 'feedback',
    label: 'Geri bildirimler',
    sub: 'Kullanıcıların önerileri, bildirdiği hatalar ve şikayetleri',
    icon: { ios: 'bubble.left.and.exclamationmark.bubble.right.fill', android: 'rate_review', web: 'rate_review' },
  },
  {
    id: 'moderation',
    label: 'Gönderi şikayetleri',
    sub: 'Şikayet edilen gönderi ve hikayeler, kaldır ya da yayında tut',
    icon: { ios: 'exclamationmark.shield.fill', android: 'report', web: 'report' },
  },
  {
    id: 'push',
    label: 'Bildirim gönder',
    sub: 'Herkese ya da bir gruba duyuru, planlı gönderim',
    icon: { ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' },
  },
  {
    id: 'inbox',
    label: 'Bekleyenler ve üyeler',
    sub: 'Form check, check-in, mesaj, şikayet, üye paketi',
    icon: { ios: 'tray.full.fill', android: 'inbox', web: 'inbox' },
  },
  {
    id: 'season',
    label: 'Sezon ve ödüller',
    sub: 'Aylık ödüller, kazananlar, kargo, sıralama kuralları',
    icon: { ios: 'gift.fill', android: 'redeem', web: 'redeem' },
  },
  {
    id: 'templates',
    label: 'Program şablonları',
    sub: '3-6 günlük hazır programlar',
    icon: { ios: 'list.bullet.rectangle', android: 'list_alt', web: 'list_alt' },
  },
  {
    id: 'exercises',
    label: 'Hareketler',
    sub: 'Yeni hareket, gizle/göster, video',
    icon: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  },
  {
    id: 'influencers',
    label: 'Influencer kodları',
    sub: 'Kayıt kodları ve getirdiği üyeler',
    icon: { ios: 'megaphone.fill', android: 'campaign', web: 'campaign' },
  },
  {
    id: 'setup',
    label: 'Yayın kontrolü',
    sub: 'Veritabanı, zamanlanmış görevler, bildirim ve ödeme kurulumu',
    icon: { ios: 'checklist', android: 'fact_check', web: 'fact_check' },
  },
  {
    id: 'chat',
    label: 'Sohbet ayarları',
    sub: 'Özelliklerin açıldığı seviyeler',
    icon: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum', web: 'forum' },
  },
];

export default function PanelScreen() {
  const colors = useColors();
  const { isCoach, session, profile } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const { s } = useLocalSearchParams<{ s?: Section }>();
  const section: Section = SECTIONS.some((x) => x.id === s) ? (s as Section) : 'analytics';
  const go = (id: Section) => router.setParams({ s: id });

  // Profil yüklenirken koç da bir an "Sadece koç" görmesin.
  if (session && !profile) {
    return (
      <Screen edges={[]}>
        <SkeletonList />
      </Screen>
    );
  }

  if (!isCoach) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
          title="Sadece koç"
          body="Bu panel koç hesabına açık. Koç hesabınla giriş yap."
        />
      </Screen>
    );
  }

  const nav = SECTIONS.map((x) => {
    const on = x.id === section;
    return (
      <PressScale key={x.id} onPress={() => go(x.id)} accessibilityLabel={tx(x.label)}>
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.sm,
            alignItems: 'center',
            paddingVertical: wide ? 10 : 8,
            paddingHorizontal: 12,
            borderRadius: radius.md,
            backgroundColor: on ? colors.accentSoft : 'transparent',
            borderWidth: 1,
            borderColor: on ? colors.accent : wide ? 'transparent' : colors.border,
          }}>
          <Icon name={x.icon} size={18} color={on ? colors.accentBright : colors.textMuted} />
          <View style={{ flexShrink: 1 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: on ? colors.text : colors.textMuted }}>
              {x.label}
            </Text>
            {wide && <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textDim }}>{x.sub}</Text>}
          </View>
        </View>
      </PressScale>
    );
  });

  const body =
    section === 'inbox' ? (
      <CoachHome />
    ) : section === 'templates' ? (
      <TemplatesScreen />
    ) : section === 'exercises' ? (
      <View style={{ flex: 1 }}>
        <View style={{ padding: spacing.md, paddingBottom: 0, alignItems: 'flex-start' }}>
          <Button
            title="Yeni hareket ekle"
            icon={{ ios: 'plus', android: 'add', web: 'add' }}
            onPress={() => router.push('/coach/exercise-new')}
          />
        </View>
        <LibraryScreen />
      </View>
    ) : section === 'influencers' ? (
      <InfluencersScreen />
    ) : (
      <Screen edges={[]} wide={wide}>
        <View
          style={{
            width: '100%',
            maxWidth:
              section === 'analytics' ||
              section === 'revenue' ||
              section === 'members' ||
              section === 'push' ||
              section === 'feedback'
                ? 1680
                : 1200,
            alignSelf: 'center',
            gap: spacing.md,
          }}>
          {section === 'analytics' ? (
            <AnalyticsAdmin wide={wide} />
          ) : section === 'revenue' ? (
            <RevenueAdmin wide={wide} />
          ) : section === 'members' ? (
            <MembersAdmin wide={wide} />
          ) : section === 'feedback' ? (
            <FeedbackAdmin wide={wide} />
          ) : section === 'moderation' ? (
            <ModerationAdmin wide={wide} />
          ) : section === 'push' ? (
            <BroadcastAdmin wide={wide} />
          ) : section === 'season' ? (
            <>
              <SeasonAdmin wide={wide} />
              <RulesCard admin />
            </>
          ) : section === 'setup' ? (
            <View style={{ maxWidth: 720, gap: spacing.md }}>
              <SetupCheck />
            </View>
          ) : (
            <View style={{ maxWidth: 620, gap: spacing.md }}>
              <ChatLevelsAdmin />
            </View>
          )}
        </View>
      </Screen>
    );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: colors.background }}>
      <Head>
        <title>Kagainz Panel</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      {/* Bilgisayarda üst başlık (ve geri oku) yok: menü solda. */}
      <Stack.Screen options={{ headerShown: !wide }} />
      {wide ? (
        <View
          style={{
            width: 280,
            borderRightWidth: 1,
            borderRightColor: colors.border,
            padding: spacing.md,
            paddingTop: spacing.lg,
            gap: 4,
          }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text, marginBottom: spacing.sm }}>
            KAGAINZ PANEL
          </Text>
          {nav}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: spacing.sm, padding: spacing.md, paddingBottom: spacing.sm }}>
          {nav}
        </ScrollView>
      )}
      <View style={{ flex: 1 }}>
        <LiveBar wide={wide} />
        <View style={{ flex: 1 }}>{body}</View>
      </View>
    </View>
  );
}
