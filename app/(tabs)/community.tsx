import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ChannelList } from '@/components/ChannelList';
import { CommunityFeed } from '@/components/CommunityFeed';
import { OnlineStrip } from '@/components/OnlineStrip';
import { ProfileButton } from '@/components/ProfileButton';
import { StandingStrip } from '@/components/StandingStrip';
import { Body, Button, Card, Heading, IconBox, Reveal, Row, Screen, ScreenHeader, Segmented } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useJoinStep } from '@/lib/auth';
import { tx } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

type Tab = 'channels' | 'feed';

export default function CommunityScreen() {
  const colors = useColors();
  const join = useJoinStep();
  const [tab, setTab] = useState<Tab>('channels');

  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader
          eyebrow="Kagainz"
          title="Topluluk"
          right={<ProfileButton />}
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
            <StandingStrip />
          </Reveal>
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

