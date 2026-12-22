// Sekme ekranlarının sağ üstü: bildirim zili (üyede) ve profil düğmesi. Misafiri girişe götürür.
import { router } from 'expo-router';

import { InboxBell } from '@/components/InboxBell';
import { Avatar, Row } from '@/components/ui';
import { AvatarRing } from '@/components/BadgeMedal';
import { PressScale } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { askAccount } from '@/lib/guestGate';
import { translate } from '@/lib/i18n';
import { shownXp } from '@/lib/levels';

export function ProfileButton() {
  const { session, profile, tier } = useAuth();
  const button = (
    <PressScale
      onPress={() => (session ? router.push('/profile') : askAccount())}
      accessibilityRole="button"
      accessibilityLabel={translate(session ? 'Profil ve ayarlar' : 'Giriş yap')}>
      <AvatarRing tier={session ? tier : null} xp={shownXp(profile?.xp, profile?.role)} size={42}>
        <Avatar name={profile?.username ?? 'K'} path={profile?.avatar_url} size={42} />
      </AvatarRing>
    </PressScale>
  );
  if (!session) return button;
  return (
    <Row gap={10}>
      <InboxBell />
      {button}
    </Row>
  );
}
