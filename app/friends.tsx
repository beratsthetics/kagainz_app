import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { StoriesStrip } from '@/components/Social';
import { Avatar, Body, Button, Card, EmptyState, Input, Label, PressScale, Reveal, Screen, SectionHeader, Segmented, SkeletonList, TierBadge } from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { relationOf, splitFriends, type Relation } from '@/lib/friendship';
import { useFriendSuggestions } from '@/lib/posts';
import { searchUsers, setFollowing, useFollowList, type UserRow } from '@/lib/social';
import { useColors } from '@/lib/theme';
import { tx } from '@/lib/i18n';

type Tab = 'friends' | 'requests' | 'sent';

// Satırdaki küçük düğmenin metni; profildeki büyük düğmeden kısa.
const SHORT: Record<Relation, string> = { friends: 'Arkadaşsınız', requested: 'İstek gitti', incoming: 'Kabul et', none: 'Ekle' };

export default function FriendsScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { session, profile } = useAuth();
  const me = session?.user.id;
  const [tab, setTab] = useState<Tab>(params.tab === 'requests' ? 'requests' : 'friends');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<UserRow[] | null>(null);
  const following = useFollowList(me, 'following');
  const followers = useFollowList(me, 'followers');
  const { data: suggestions, setData: setSuggestions } = useFriendSuggestions(!!me);
  const [out, setOut] = useState<Set<string> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Eklediklerin: listeden başlar, düğmelerle anında güncellenir.
  useEffect(() => {
    if (following.rows) setOut(new Set(following.rows.map((u) => u.id)));
  }, [following.rows]);
  const inc = useMemo(() => new Set((followers.rows ?? []).map((u) => u.id)), [followers.rows]);
  const groups = useMemo(() => splitFriends(following.rows ?? [], followers.rows ?? []), [following.rows, followers.rows]);

  useEffect(() => {
    if (q.trim().length < 2) return setFound(null);
    const t = setTimeout(() => searchUsers(q).then((r) => setFound(r.filter((u) => u.id !== me))), 300);
    return () => clearTimeout(t);
  }, [q, me]);

  if (!me || !profile?.username) {
    return (
      <Screen edges={[]}>
        <EmptyState icon={{ ios: 'person.2.fill', android: 'group', web: 'group' }} title="Arkadaşlarını bul" body="Arkadaş eklemek için giriş yap ve kullanıcı adı seç." />
        <Button title={me ? 'Kullanıcı adı seç' : 'Giriş yap'} arrow onPress={() => router.push(me ? '/auth/username' : '/auth')} />
      </Screen>
    );
  }

  const relation = (id: string) => relationOf(out?.has(id) ?? false, inc.has(id));

  async function toggle(u: { id: string; username: string }) {
    // Arkadaşlıktan çıkarmak profilden, onaylı yapılır.
    if (relation(u.id) === 'friends') return router.push({ pathname: '/u/[username]', params: { username: u.username } });
    const next = !(out?.has(u.id) ?? false);
    const err = await setFollowing(me!, u.id, next);
    if (err) return setNotice(err);
    setNotice(null);
    setOut((prev) => {
      const s = new Set(prev);
      if (next) s.add(u.id);
      else s.delete(u.id);
      return s;
    });
    if (next && suggestions) setSuggestions(suggestions.filter((x) => x.id !== u.id));
  }

  const loading = following.rows == null || followers.rows == null || out == null;
  // Sekme listeleri ilk yüklemeye göre durur; düğmeye basınca satır kaybolmaz, yalnız düğmesi değişir.
  const list = found ?? (tab === 'friends' ? groups.friends : tab === 'requests' ? groups.requests : groups.sent);
  const error = following.error ?? followers.error;

  return (
    <Screen edges={[]}>
      <Reveal index={0} style={{ gap: spacing.sm }}>
        <Label>Hikayeler</Label>
        <StoriesStrip me={me} myName={profile.username} myAvatar={profile.avatar_url ?? null} />
      </Reveal>

      <Reveal index={1}>
        <Input value={q} onChangeText={setQ} placeholder="Kullanıcı adıyla ara" autoCapitalize="none" autoCorrect={false} prefix={<Text style={{ color: colors.textMuted, fontFamily: fonts.bodyBold }}>@</Text>} />
      </Reveal>
      {!found && (
        <Reveal index={2}>
          <Segmented
            options={[
              { value: 'friends', label: tx('Arkadaşlar {0}', [groups.friends.length]) },
              { value: 'requests', label: groups.requests.length ? tx('İstekler {0}', [groups.requests.length]) : tx('İstekler') },
              { value: 'sent', label: tx('Gönderilen') },
            ]}
            value={tab}
            onChange={setTab}
          />
        </Reveal>
      )}
      {(notice || error) && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>{notice ?? error}</Text>}

      {loading && !found ? (
        <SkeletonList count={5} />
      ) : list.length === 0 ? (
        found ? (
          <EmptyState icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} title="Kimse bulunamadı" body="Kullanıcı adının başını yazmayı dene." />
        ) : (
          <EmptyState
            icon={tab === 'requests' ? { ios: 'tray.fill', android: 'inbox', web: 'inbox' } : { ios: 'person.2.fill', android: 'group', web: 'group' }}
            title={tab === 'friends' ? 'Henüz arkadaşın yok' : tab === 'requests' ? 'Bekleyen istek yok' : 'Gönderdiğin istek yok'}
            body={
              tab === 'friends'
                ? 'Birini eklediğinde ona istek gider; o da seni eklerse arkadaş olursunuz. Arkadaşların sıralamada ayrı listelenir.'
                : tab === 'requests'
                  ? 'Seni ekleyenler burada görünür. Kabul edince arkadaş olursunuz.'
                  : 'Eklediğin ama henüz seni geri eklemeyen kişiler burada görünür.'
            }
          />
        )
      ) : (
        <View style={{ gap: spacing.xs }}>
          {list.map((u) => (
            <PersonRow key={u.id} user={u} relation={relation(u.id)} onToggle={() => toggle(u)} />
          ))}
        </View>
      )}

      {!found && !!suggestions?.length && (
        <Reveal index={3} style={{ gap: spacing.sm }}>
          <SectionHeader title="Tanıyor olabileceklerin" />
          <View style={{ gap: spacing.xs }}>
            {suggestions.map((u) => (
              <PersonRow key={u.id} user={u} relation={relation(u.id)} note={tx('{0} ortak arkadaş', [u.mutuals])} onToggle={() => toggle(u)} />
            ))}
          </View>
        </Reveal>
      )}

      <Reveal index={4}>
        <Card>
          <Label>Arkadaşını getir</Label>
          <Body muted style={{ fontSize: 14 }}>
            Davet kodunla katılan biri ücretli pakete geçerse sana 1 hafta Pro hediye.
          </Body>
          <Button title="Davet kodumu paylaş" variant="outline" arrow onPress={() => router.push('/invite')} />
        </Card>
      </Reveal>
    </Screen>
  );
}

function PersonRow({ user, relation, note, onToggle }: { user: UserRow; relation: Relation; note?: string; onToggle: () => void }) {
  const colors = useColors();
  const filled = relation === 'none' || relation === 'incoming';
  return (
    <PressScale onPress={() => router.push({ pathname: '/u/[username]', params: { username: user.username } })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
        <Avatar name={user.username} path={user.avatar_url} size={40} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text raw numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text }}>
            @{user.username}
          </Text>
          {note ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.textMuted }}>{note}</Text>
          ) : (
            user.tier !== 'free' && <TierBadge tier={user.tier} />
          )}
        </View>
        <PressScale onPress={onToggle} accessibilityLabel={SHORT[relation]}>
          <View
            style={{
              minWidth: 96,
              alignItems: 'center',
              paddingVertical: 8,
              paddingHorizontal: 14,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: filled ? colors.primary : colors.borderStrong,
              backgroundColor: filled ? colors.primary : 'transparent',
            }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: filled ? colors.primaryText : colors.text }}>{SHORT[relation]}</Text>
          </View>
        </PressScale>
      </View>
    </PressScale>
  );
}
