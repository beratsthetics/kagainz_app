// Ayarlar: profildeki dişliden açılır. Hedefler, hatırlatmalar, tercihler, üyelik ve hesap.
import { router } from 'expo-router';

import { Card, Reveal, Screen } from '@/components/ui';
import { DeleteAccount, HealthRow, MembershipCard, Preferences, SignOutButton } from '@/components/AccountSettings';
import { LegalLinks } from '@/components/LegalLinks';
import { Group, LinkRow } from '@/components/LinkList';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDaily } from '@/lib/daily';
import { locale, tx } from '@/lib/i18n';
import { askTour } from '@/lib/tour';

function showTour() {
  router.dismissAll();
  router.navigate('/');
  askTour();
}

export default function SettingsScreen() {
  const { isCoach } = useAuth();
  const { goals } = useDaily();
  return (
    <Screen edges={[]}>
      {isCoach && (
        <Reveal index={0}>
          <Card style={{ gap: 0, paddingVertical: spacing.xs }}>
            <LinkRow
              icon={{ ios: 'person.badge.key.fill', android: 'shield_person', web: 'shield_person' }}
              label="Yönetim paneli"
              href="/panel?s=inbox"
              last
            />
          </Card>
        </Reveal>
      )}

      <Reveal index={1}>
        <Group title="Hedefler ve hatırlatmalar">
          <LinkRow
            icon={{ ios: 'target', android: 'target', web: 'target' }}
            label="Hedeflerim"
            sub={tx('{0} kcal · {1} g protein', [goals.kcal.toLocaleString(locale()), goals.protein])}
            href="/goals"
          />
          <HealthRow />
          <LinkRow
            icon={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
            label="Hatırlatmalar"
            href="/reminders"
            last
          />
        </Group>
      </Reveal>

      <Reveal index={2}>
        <Group title="Tercihler">
          <Preferences />
        </Group>
      </Reveal>

      <Reveal index={3}>
        <Group title="Yardım">
          <LinkRow
            icon={{ ios: 'hand.tap.fill', android: 'touch_app', web: 'touch_app' }}
            label="Uygulama turunu göster"
            sub={tx('Tuşların ne işe yaradığını 15 saniyede gör')}
            onPress={showTour}
          />
          <LinkRow
            icon={{
              ios: 'bubble.left.and.exclamationmark.bubble.right.fill',
              android: 'rate_review',
              web: 'rate_review',
            }}
            label="Geri bildirim gönder"
            sub={tx('Öneri, hata ya da şikayetini bize yaz')}
            href="/feedback"
            last
          />
        </Group>
      </Reveal>

      <Reveal index={4}>
        <MembershipCard />
      </Reveal>

      <Reveal index={5}>
        <SignOutButton />
        <DeleteAccount />
        <LegalLinks />
      </Reveal>
    </Screen>
  );
}
