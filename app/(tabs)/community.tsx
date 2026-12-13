import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ChannelList } from '@/components/ChannelList';
import { CommunityFeed } from '@/components/CommunityFeed';
import { OnlineStrip } from '@/components/OnlineStrip';
import { ProfileButton } from '@/components/ProfileButton';
import { Body, Button, Card, Heading, Icon, IconBox, PressScale, Reveal, Row, Screen, ScreenHeader, Segmented } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAuth, useJoinStep } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { hasFeature } from '@/lib/tiers';
import { makeStyles, useColors } from '@/lib/theme';

type Tab = 'channels' | 'feed';

// Sağ üstteki Mesajlar düğmesi: koça koç paneli, Max üyeye koç sohbeti, diğerlerine paketler.
function MessagesButton() {
  const colors = useColors();
  const styles = useStyles();
  const { tier, isCoach } = useAuth();
  const dmOpen = hasFeature(tier, 'coach_dm') || isCoach;
  return (
    <PressScale
      accessibilityLabel={tx(isCoach ? 'Koç paneli' : 'Mesajlar')}
      onPress={() => router.push(isCoach ? '/coach' : dmOpen ? '/dm/me' : '/plans')}
      style={styles.msgBtn}>
      <Icon name={{ ios: 'bubble.left.and.bubble.right.fill', android: 'forum', web: 'forum' }} size={18} color={colors.text} />
      {!dmOpen && (
        <View style={styles.msgLock}>
          <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={9} color={colors.textMuted} />
        </View>
      )}
    </PressScale>
  );
}

export default function CommunityScreen() {
  const colors = useColors();
  const join = useJoinStep();
  const [tab, setTab] = useState<Tab>('channels');

  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader
          eyebrow="KAGAINZ"
          title="Topluluk"
          right={
            <Row gap={spacing.sm}>
              <MessagesButton />
              <ProfileButton />
            </Row>
          }
        />
      </Reveal>

      <Reveal index={1}>
        <Segmented<Tab>
          options={[
            { value: 'channels', label: tx('Kanallar') },
            { value: 'feed', label: tx('Akış') },
          ]}
          value={tab}
          onChange={setTab}
        />
      </Reveal>

      {join && (
        <Reveal index={1}>
          <Card style={{ borderColor: colors.accent }}>
            <Row gap={spacing.md}>
              <IconBox
                name={{ ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' }}
                color={colors.accentBright}
                bg={colors.accentSoft}
              />
              <View style={{ flex: 1 }}>
                <Heading style={{ fontSize: 18 }}>Sohbete katıl</Heading>
                <Body muted style={{ fontSize: 13 }}>
                  {join.hint}
                </Body>
              </View>
            </Row>
            <Button title={join.title} arrow onPress={() => router.push(join.href)} />
          </Card>
        </Reveal>
      )}

      {tab === 'channels' ? (
        <>
          <Reveal index={2}>
            <OnlineStrip />
          </Reveal>
          <Reveal index={3}>
            <ChannelList />
          </Reveal>
        </>
      ) : (
        <Reveal index={2}>
          <CommunityFeed />
        </Reveal>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  msgBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgLock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
