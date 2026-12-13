// Topluluk > Kanallar: kanallar Herkese açık / Pro / Max diye gruplu, her satırda ikon, son mesaj
// ve tek tip okunmamış rozeti. Kilitli Max kanalı önizleme ve "Max'a geç" sunar; mesajlar gösterilmez.
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/T';
import { Body, Button, Card, Icon, PressScale, Row, Sheet, type IconName } from '@/components/ui';
import { fonts, radius, spacing, tierColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import {
  canReadChannel,
  channelSections,
  previewLine,
  previewTime,
  unreadBadge,
  type Channel,
  type ChannelGroup,
  type GroupState,
} from '@/lib/channels';
import { isStaff } from '@/lib/chatLocks';
import { tx } from '@/lib/i18n';
import { useOnlineNow } from '@/lib/presence';
import { useRoomPreviews } from '@/lib/roomPreviews';
import { makeStyles, useColors } from '@/lib/theme';
import { useUnread } from '@/lib/unread';
import { plansFor } from '@/lib/routes';

// Her kanalın kendi ikonu ve rengi: liste bir bakışta okunsun.
const CHANNEL_LOOK: Record<string, { icon: IconName; tint: string }> = {
  duyurular: { icon: { ios: 'megaphone.fill', android: 'campaign', web: 'campaign' }, tint: '#FBBF24' },
  genel: { icon: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum', web: 'forum' }, tint: '#60A5FA' },
  ogunler: { icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }, tint: '#4ADE80' },
  antrenmanlar: { icon: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }, tint: '#FB923C' },
  'koca-sor': { icon: { ios: 'questionmark.bubble.fill', android: 'contact_support', web: 'contact_support' }, tint: '#22D3EE' },
  pro: { icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' }, tint: tierColors.pro[0] },
  plus: { icon: { ios: 'crown.fill', android: 'workspace_premium', web: 'workspace_premium' }, tint: tierColors.plus[0] },
  max: { icon: { ios: 'diamond.fill', android: 'diamond', web: 'diamond' }, tint: tierColors.max[0] },
};
const FALLBACK_ICON: IconName = { ios: 'bubble.left.fill', android: 'chat', web: 'chat' };
const LOCK: IconName = { ios: 'lock.fill', android: 'lock', web: 'lock' };

const GROUP_TITLE: Record<ChannelGroup, string> = { public: 'HERKESE AÇIK', pro: 'PRO', max: 'MAX' };

function groupNote(group: ChannelGroup, state: GroupState): string | null {
  if (group === 'public') return null;
  if (state === 'member') return 'Üyesin';
  return group === 'max' ? 'Kilitli · önizleme açık' : 'Kilitli';
}

// Kanal ikonu: kanalın renginde yumuşak zemin, ince kenar ve aynı renkte ikon. Kilitliyse gri.
function ChannelIcon({ id, open }: { id: string; open: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const look = CHANNEL_LOOK[id];
  const tint = open ? (look?.tint ?? colors.accentBright) : colors.textMuted;
  return (
    <View style={[styles.icon, { backgroundColor: open ? tint + '24' : colors.surfaceAlt, borderColor: open ? tint + '40' : colors.border }]}>
      <Icon name={look?.icon ?? FALLBACK_ICON} size={19} color={tint} />
    </View>
  );
}

export function ChannelList() {
  const colors = useColors();
  const styles = useStyles();
  const { tier, isCoach, profile } = useAuth();
  const staff = isCoach || isStaff(profile?.role);
  const { rooms: unreadRooms } = useUnread();
  const { previews } = useRoomPreviews();
  const { connected, count } = useOnlineNow();
  const [preview, setPreview] = useState<Channel | null>(null);

  const sections = channelSections(tier, staff);

  return (
    <View style={{ gap: spacing.md }}>
      {sections.map((section) => {
        const note = groupNote(section.group, section.state);
        return (
          <View key={section.group} style={{ gap: spacing.xs }}>
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.xs }}>
              <Text style={styles.groupTitle}>{section.group === 'public' ? tx('Herkese açık').toLocaleUpperCase() : GROUP_TITLE[section.group]}</Text>
              {section.group === 'public' && connected && count > 0 ? (
                <Row gap={6}>
                  <View style={styles.dot} />
                  <Text style={[styles.groupNote, { color: colors.success }]}>{tx('{0} kişi çevrimiçi', [count])}</Text>
                </Row>
              ) : note ? (
                <Text style={[styles.groupNote, section.state === 'member' && { color: colors.success }]}>{tx(note)}</Text>
              ) : null}
            </Row>
            <Card style={{ paddingVertical: spacing.xs, paddingHorizontal: 0, gap: 0 }}>
              {section.channels.map((c, i) => {
                const open = canReadChannel(c, tier, staff);
                const p = previews[c.id];
                const badge = open ? unreadBadge(unreadRooms[c.id]?.unread) : null;
                const muted = unreadRooms[c.id]?.notify === 'none';
                const line = open ? previewLine(p) : (p?.pinned_body ?? null);
                const time = open ? previewTime(p?.last_at ?? null) : null;
                const lockedMax = !open && c.group === 'max';
                return (
                  <View key={c.id} style={[styles.row, i > 0 && styles.divider]}>
                    <PressScale
                      accessibilityRole="button"
                      accessibilityLabel={tx(c.name)}
                      onPress={() => (open ? router.push(`/chat/${c.id}`) : lockedMax ? setPreview(c) : router.push(plansFor(c.readTier === 'free' ? null : c.readTier)))}>
                      <Row gap={spacing.md}>
                        <ChannelIcon id={c.id} open={open} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
                            <Text numberOfLines={1} style={[styles.name, !open && { color: colors.textMuted }]}>
                              {c.name}
                            </Text>
                            {time ? <Text style={styles.time}>{time}</Text> : !open ? <Icon name={LOCK} size={13} color={colors.textMuted} /> : null}
                          </Row>
                          <Row style={{ justifyContent: 'space-between' }} gap={spacing.sm}>
                            <Text raw={line != null} numberOfLines={1} style={[styles.line, badge && !muted ? { color: colors.text } : null]}>
                              {line ?? tx(c.description)}
                            </Text>
                            {badge && (
                              <View style={[styles.badge, muted && { backgroundColor: colors.surfaceHigh }]}>
                                <Text style={[styles.badgeText, muted && { color: colors.textMuted }]}>{badge}</Text>
                              </View>
                            )}
                          </Row>
                        </View>
                      </Row>
                    </PressScale>
                    {lockedMax && (
                      <Row gap={spacing.sm} style={{ marginTop: spacing.sm, marginLeft: 40 + spacing.md }}>
                        <PressScale onPress={() => setPreview(c)} style={styles.ghostBtn}>
                          <Text style={styles.ghostText}>{tx('Önizlemeye göz at')}</Text>
                        </PressScale>
                        <PressScale onPress={() => router.push(plansFor('max'))} style={styles.primaryBtn}>
                          <Text style={styles.primaryText}>{tx("Max'a geç")}</Text>
                        </PressScale>
                      </Row>
                    )}
                  </View>
                );
              })}
            </Card>
          </View>
        );
      })}

      <Sheet visible={preview != null} onClose={() => setPreview(null)} title={preview ? tx(preview.name) : undefined}>
        {preview && (
          <View style={{ gap: spacing.md }}>
            <Body muted>{tx(preview.description)}</Body>
            {previews[preview.id]?.pinned_body ? (
              <Card style={{ gap: spacing.xs }}>
                <Row gap={6}>
                  <Icon name={{ ios: 'pin.fill', android: 'push_pin', web: 'push_pin' }} size={12} color={colors.accentBright} />
                  <Text style={styles.groupNote}>{tx('Koçun sabitlediği mesaj')}</Text>
                </Row>
                <Body raw>{previews[preview.id]!.pinned_body!}</Body>
              </Card>
            ) : null}
            <Body muted style={{ fontSize: 13 }}>
              {tx('Max üyeler bu kanalda koçla birlikte yazar. Mesajları görmek ve katılmak için Max’a geç.')}
            </Body>
            <Button
              title={tx("Max'a geç")}
              arrow
              onPress={() => {
                setPreview(null);
                router.push(plansFor('max'));
              }}
            />
          </View>
        )}
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  groupTitle: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 1, color: colors.textMuted },
  groupNote: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  row: { paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  line: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  badge: { minWidth: 22, height: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 11, color: '#fff' },
  ghostBtn: { paddingHorizontal: spacing.md, height: 34, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  ghostText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  primaryBtn: { paddingHorizontal: spacing.md, height: 34, borderRadius: radius.sm, backgroundColor: colors.primary, justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primaryText },
}));
