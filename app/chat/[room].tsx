import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { useHeaderHeight } from 'expo-router/react-navigation';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { ActivityIndicator, Animated as RNAnimated, AppState, FlatList, KeyboardAvoidingView, PanResponder, Platform, ScrollView, Switch, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDivisions } from '@/lib/competition';
import { DIVISION_COLORS, DIVISIONS } from '@/lib/league';
import { TIER_RANK, type Tier } from '@/lib/tiers';
import { hasProfanity, PROFANITY_MESSAGE } from '@/lib/profanity';
import {
  Avatar,
  Body,
  Button,
  Chip,
  ErrorState,
  Heading,
  Icon,
  IconBox,
  type IconName,
  Input,
  Label,
  PressScale,
  Row,
  Sheet,
  SkeletonList,
  Tag,
  tap,
} from '@/components/ui';
import { BACKDROPS, ChatBackdrop, type BackdropId } from '@/components/ChatBackdrop';
import { ChatLockSheet, useChatLocks, useUnlockCelebration } from '@/components/ChatLock';
import { formatMs, VoicePlayer, VoiceRecordButton, voiceMime } from '@/components/Voice';
import { fonts, radius, readable, spacing } from '@/constants/theme';
import { useAuth, useJoinStep } from '@/lib/auth';
import {
  applyMention,
  buildRows,
  canEdit,
  isNetworkError,
  mentionQuery,
  newClientId,
  type Row as ChatRow,
  type SendStatus,
  splitMentions,
  statusOf,
  suggestUsernames,
  typingLabel,
} from '@/lib/chat';
import { canWriteChannel, channelById, channelTitle } from '@/lib/channels';
import { type ChatFeature, hasMention, isStaff } from '@/lib/chatLocks';
import { parseMeal, sumMacros, type Macros } from '@/lib/macros';
import { pickImage, uploadBase64, uploadFile, useSignedUrl } from '@/lib/media';
import { reportProfanity, scanPhoto } from '@/lib/moderation';
import { useProgress } from '@/lib/progress';
import { readItem, useStored, writeItem } from '@/lib/store';
import { isSupabaseConfigured, PUBLIC_PROFILE, supabase } from '@/lib/supabase';
import { type NotifyMode, refreshUnread, setRoomLocal, useUnread } from '@/lib/unread';
import { makeStyles, useColors } from '@/lib/theme';
import type { WorkoutMeta } from '@/lib/workouts';
import { plausibleMinutes } from '@/lib/duration';
import { locale, tx } from '@/lib/i18n';
import { track } from '@/lib/analytics';
import { plansFor } from '@/lib/routes';
import { userError } from '@/lib/userError';

type Kind = 'text' | 'meal' | 'workout' | 'activity' | 'photo';
type Message = {
  id: number;
  body: string;
  kind: Kind;
  macros: Macros | null;
  meta: WorkoutMeta | null;
  image_path: string | null;
  reply_to: number | null;
  pinned: boolean;
  hidden: boolean;
  created_at: string;
  user_id: string;
  profiles: { username: string | null; role: string | null; avatar_url?: string | null; xp?: number; tier?: Tier } | null;
  // Sesli mesaj (0009).
  audio_path?: string | null;
  audio_ms?: number | null;
  // 0021: düzenleme, herkesten silme ve tekrar göndermede çift kaydı önleyen kimlik.
  room_id?: string;
  edited_at?: string | null;
  deleted_at?: string | null;
  client_id?: string | null;
  // Sadece uygulamada: henüz sunucuya yazılmamış mesajın durumu.
  status?: 'sending' | 'queued' | 'failed';
  errorText?: string;
};
type Reaction = { message_id: number; user_id: string; emoji: string };

// * : 0009 çalışmadan da (ses sütunları yokken) chat açılsın.
const SELECT = `*, profiles:profiles!messages_user_id_fkey(${PUBLIC_PROFILE})`;
const PAGE = 50;
const EMOJIS = ['💪', '🔥', '👏', '❤️', '😂'];

const KINDS: { kind: Kind; label: string; icon: IconName; placeholder: string }[] = [
  { kind: 'text', label: 'Mesaj', icon: { ios: 'text.bubble', android: 'chat', web: 'chat' }, placeholder: 'Bir şey paylaş...' },
  {
    kind: 'meal',
    label: 'Öğün',
    icon: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
    placeholder: 'ör. 3 yumurta, 100g yulaf',
  },
  {
    kind: 'workout',
    label: 'Antrenman',
    icon: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
    placeholder: 'ör. Göğüs günü, bench 4x8 80kg',
  },
  {
    kind: 'activity',
    label: 'Aktivite',
    icon: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
    placeholder: 'ör. 12.000 adım, 30 dk koşu',
  },
];


const EDITABLE_KINDS: Kind[] = ['text', 'meal', 'workout', 'activity', 'photo'];
const NOTIFY_OPTIONS: { mode: NotifyMode; label: string; hint: string }[] = [
  { mode: 'all', label: 'Tüm mesajlar', hint: 'Her yeni mesajda bildirim (10 dakikada en fazla 1).' },
  { mode: 'mentions', label: 'Bahsetme ve yanıtlar', hint: 'Sadece senden bahsedilince veya mesajın yanıtlanınca.' },
  { mode: 'none', label: 'Sessiz', hint: 'Bu sohbetten hiç bildirim gelmez.' },
];

export default function ChatRoomScreen() {
  const colors = useColors();
  const styles = useStyles();
  const headerHeight = useHeaderHeight();
  const { room } = useLocalSearchParams<{ room: string }>();
  const { session, profile, canPost, isCoach, tier, refreshProfile } = useAuth();
  const { lock } = useChatLocks();
  const photoLock = lock('photo');
  const [locked, setLocked] = useState<ChatFeature | null>(null);
  useUnlockCelebration();
  const { bump } = useProgress();
  const join = useJoinStep();
  const me = session?.user.id;
  const staff = isStaff(profile?.role);
  // Kanalın yazma kuralı (0037 can_write_room): #duyurular sadece koç, #koça-sor Pro ve üstü.
  const channel = channelById(room);
  const writable = !channel || canWriteChannel(channel, tier, staff);
  const [messages, setMessages] = useState<Message[]>([]);
  const profiles = useRef(new Map<string, NonNullable<Message['profiles']>>());
  useEffect(() => {
    for (const m of messages) if (m.profiles) profiles.current.set(m.user_id, m.profiles);
  }, [messages]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [hiddenForMe, setHiddenForMe] = useState<number[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('text');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [photo, setPhoto] = useState<{ base64: string; uri: string; mime: string } | null>(null);
  const [action, setAction] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [recMs, setRecMs] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Okundu: odaya girerken son okuduğun mesaj (okunmamış çizgisi için) ve başkalarının okuduğu en son mesaj.
  const [unreadAfter, setUnreadAfter] = useState<number | null>(null);
  const [seenUpto, setSeenUpto] = useState(0);
  const [typing, setTyping] = useState<Record<string, { name: string; at: number }>>({});
  const [online, setOnline] = useState<string[]>([]);
  const [showOnline, setShowOnline] = useStored('chat:showOnline', true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [backdrop, setBackdrop] = useStored<BackdropId>('chat:backdrop', 'room');
  const [searchOpen, setSearchOpen] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const { rooms } = useUnread();
  const notify: NotifyMode = rooms[room ?? '']?.notify ?? 'mentions';
  const list = useRef<FlatList<ChatRow<Message>>>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const atBottom = useRef(true);
  const markedUpto = useRef(0);
  const lastTypingSent = useRef(0);
  const preview = useMemo(() => sumMacros(parseMeal(text)), [text]);
  const mutedUntil = profile?.muted_until ? new Date(profile.muted_until) : null;
  const muted = mutedUntil != null && mutedUntil > new Date();
  const outboxKey = `chat:outbox:${room}:${me}`;

  const visible = useMemo(
    () => messages.filter((m) => !blocked.includes(m.user_id) && !hiddenForMe.includes(m.id)),
    [messages, blocked, hiddenForMe],
  );
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const pinned = useMemo(() => [...visible].reverse().find((m) => m.pinned && !m.deleted_at), [visible]);
  const rows = useMemo(() => buildRows(visible, { me, unreadAfter, locale: locale() }), [visible, me, unreadAfter]);
  const reactionsById = useMemo(() => {
    const map = new Map<number, Reaction[]>();
    for (const r of reactions) map.set(r.message_id, [...(map.get(r.message_id) ?? []), r]);
    return map;
  }, [reactions]);
  const queued = messages.filter((m) => m.status === 'queued').length;
  const typingNames = Object.values(typing).map((t) => t.name);
  const typingText = typingLabel(typingNames);
  const subtitle = typingText
    ? tx(typingText.key, typingText.args)
    : showOnline && online.length > 1
      ? tx('{0} çevrimiçi', [online.length])
      : null;
  const authorIds = useMemo(() => [...new Set(visible.map((m) => m.user_id))].sort(), [visible]);
  const divisions = useDivisions(authorIds);
  const mentionQ = lock('reply').open ? mentionQuery(text) : null;
  const suggestions = useMemo(
    () => (mentionQ == null ? [] : suggestUsernames(mentionQ, [...visible].reverse().map((m) => m.profiles?.username), profile?.username)),
    [mentionQ, visible, profile?.username],
  );

  const loadReactions = useCallback(async (ids: number[]) => {
    if (!ids.length) return;
    const { data } = await supabase.from('message_reactions').select('message_id, user_id, emoji').in('message_id', ids);
    if (data) setReactions((prev) => [...prev.filter((r) => !ids.includes(r.message_id)), ...(data as Reaction[])]);
  }, []);

  // Sunucudan gelen satırı yerleştir: aynı client_id'li bekleyen mesajın yerine geçer.
  const upsert = useCallback((m: Message) => {
    setMessages((prev) => {
      if (prev.some((x) => x.id === m.id)) return prev.map((x) => (x.id === m.id ? m : x));
      const i = m.client_id ? prev.findIndex((x) => x.client_id === m.client_id) : -1;
      if (i >= 0) return prev.map((x, j) => (j === i ? m : x));
      return [...prev, m];
    });
  }, []);

  const saveOutbox = useCallback(
    (all: Message[]) => {
      writeItem(outboxKey, all.filter((m) => m.status === 'queued').map(({ profiles: _p, ...m }) => m), false);
    },
    [outboxKey],
  );

  // Metin mesajını gönderir: başarılıysa sunucu satırı, bağlantı yoksa kuyruk, diğer hatada "gönderilemedi".
  const deliver = useCallback(
    async (p: Message) => {
      track('chat');
      setMessages((prev) => prev.map((x) => (x.client_id === p.client_id ? { ...x, status: 'sending', errorText: undefined } : x)));
      const { data, error: err } = await supabase
        .from('messages')
        .insert({ room_id: p.room_id, user_id: p.user_id, body: p.body, kind: p.kind, macros: p.macros, reply_to: p.reply_to, client_id: p.client_id })
        .select(SELECT)
        .single();
      let row = data as unknown as Message | null;
      // Önceki deneme aslında yazılmış (yanıt yolda kaybolmuş): kaydı getir.
      if (err && 'code' in err && err.code === '23505') {
        const { data: again } = await supabase.from('messages').select(SELECT).eq('user_id', p.user_id).eq('client_id', p.client_id!).single();
        row = again as unknown as Message | null;
      }
      setMessages((prev) => {
        const next = row
          ? prev.map((x) => (x.client_id === p.client_id ? row! : x))
          : prev.map((x) =>
              x.client_id === p.client_id
                ? isNetworkError(err)
                  ? { ...x, status: 'queued' as const }
                  : { ...x, status: 'failed' as const, errorText: describeError(err) }
                : x,
            );
        saveOutbox(next);
        return next;
      });
      if (row) bump('posts');
    },
    [bump, saveOutbox],
  );

  const flush = useCallback(() => {
    setMessages((prev) => {
      prev.filter((m) => m.status === 'queued').forEach((m) => deliver(m));
      return prev;
    });
  }, [deliver]);

  useEffect(() => {
    if (!isSupabaseConfigured || !room) return;
    setLoaded(false);
    atBottom.current = true;

    Promise.all([
      supabase.from('messages').select(SELECT).eq('room_id', room).order('created_at', { ascending: false }).limit(PAGE),
      me ? supabase.from('chat_reads').select('last_read_id').eq('room_id', room).eq('user_id', me).maybeSingle() : null,
      me ? supabase.rpc('room_seen_upto', { room }) : null,
      me ? readItem<Message[]>(outboxKey, []) : [],
    ]).then(([res, read, seen, outbox]) => {
      if (res.error) return setLoadError(describeError(res.error));
      setLoadError(null);
      const rows = ((res.data ?? []) as unknown as Message[]).reverse();
      const pending = (outbox as Message[]).map((m) => ({ ...m, status: 'queued' as const, profiles: null }));
      setMessages([...rows, ...pending]);
      setLoaded(true);
      setHasMore(rows.length === PAGE);
      loadReactions(rows.map((m) => m.id));
      setSeenUpto(Number(seen?.data ?? 0));
      const lastRead = read?.data ? Number(read.data.last_read_id) : null;
      const firstUnread = lastRead == null ? undefined : rows.find((m) => m.id > lastRead && m.user_id !== me);
      setUnreadAfter(firstUnread ? lastRead : null);
      // Okunmamış varsa en alta değil, okunmamış çizgisine gidilir.
      if (firstUnread) atBottom.current = false;
      if (pending.length) pending.forEach((m) => deliver(m));
      // Taraması yarıda kalmış kendi fotoğrafların yeniden denenir (sunucu bekleyen değilse dokunmaz).
      rows.filter((m) => m.user_id === me && m.hidden && m.image_path).forEach((m) => scanPhoto({ message: m.id }));
    });

    if (me) {
      supabase
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', me)
        .then(({ data }) => setBlocked((data ?? []).map((b) => b.blocked_id as string)));
      supabase
        .from('message_hides')
        .select('message_id')
        .eq('user_id', me)
        .limit(1000)
        .then(({ data }) => setHiddenForMe((data ?? []).map((h) => Number(h.message_id))));
    }

    const fetchOne = async (id: number) => {
      const { data } = await supabase.from('messages').select(SELECT).eq('id', id).single();
      return data as unknown as Message | null;
    };

    const channel = supabase
      .channel(`room:${room}`, { config: { presence: { key: me ?? 'guest' } } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room}` }, async (p) => {
        // Yazarı ekranda olan kişiyse profili yeniden istenmez: kalabalık kanalda her mesaj her telefondan bir sorguydu.
        const known = profiles.current.get(p.new.user_id as string);
        const m = known ? ({ ...p.new, profiles: known } as Message) : await fetchOne(p.new.id as number);
        if (!m) return;
        upsert(m);
        setTyping((t) => {
          const { [m.user_id]: _, ...rest } = t;
          return rest;
        });
        if (!atBottom.current && m.user_id !== me) setNewBelow((n) => n + 1);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `room_id=eq.${room}` }, (p) => {
        const n = p.new as Partial<Message> & { id: number; scan?: string | null };
        // Taramadan geçen fotoğraf başkalarına ilk kez güncelleme olarak gelir.
        if (n.scan === 'ok' && !n.hidden && Date.now() - new Date(n.created_at!).getTime() < 10 * 60_000) {
          fetchOne(n.id).then((m) => m && upsert(m));
        }
        setMessages((prev) =>
          prev.map((x) =>
            x.id === n.id
              ? {
                  ...x,
                  body: n.body ?? x.body,
                  pinned: Boolean(n.pinned),
                  hidden: Boolean(n.hidden),
                  edited_at: n.edited_at ?? null,
                  deleted_at: n.deleted_at ?? null,
                  image_path: n.image_path ?? null,
                  audio_path: n.audio_path ?? null,
                  macros: n.deleted_at ? null : x.macros,
                  meta: n.deleted_at ? null : x.meta,
                }
              : x,
          ),
        );
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (p) => {
        setMessages((prev) => prev.filter((x) => x.id !== p.old.id));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reactions', filter: `room_id=eq.${room}` }, (p) => {
        const r = p.new as Reaction;
        setReactions((prev) =>
          prev.some((x) => x.message_id === r.message_id && x.user_id === r.user_id && x.emoji === r.emoji) ? prev : [...prev, r],
        );
      })
      // Silme olayları filtrelenemiyor; anahtar (mesaj, kullanıcı, emoji) olduğu için tamamı gelir.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'message_reactions' }, (p) => {
        const r = p.old as Partial<Reaction>;
        setReactions((prev) => prev.filter((x) => !(x.message_id === r.message_id && x.user_id === r.user_id && x.emoji === r.emoji)));
      })
      // Yazıyor ve okundu bilgisi veritabanına yazılmaz, sadece odadakilere yayınlanır.
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!payload?.uid || payload.uid === me) return;
        setTyping((t) => ({ ...t, [payload.uid]: { name: String(payload.name ?? ''), at: Date.now() } }));
      })
      .on('broadcast', { event: 'read' }, ({ payload }) => {
        if (payload?.uid !== me && typeof payload?.id === 'number') setSeenUpto((s) => Math.max(s, payload.id));
      })
      .on('presence', { event: 'sync' }, () => {
        setOnline(Object.keys(channel.presenceState()));
      })
      .subscribe((status) => {
        // Bağlantı geri gelince kuyruktaki mesajlar gönderilir.
        if (status === 'SUBSCRIBED') flush();
      });
    channelRef.current = channel;

    const sub = AppState.addEventListener('change', (s) => s === 'active' && flush());
    const timer = setInterval(() => {
      setTyping((t) => {
        const now = Date.now();
        const live = Object.fromEntries(Object.entries(t).filter(([, v]) => now - v.at < 5000));
        return Object.keys(live).length === Object.keys(t).length ? t : live;
      });
    }, 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
      channelRef.current = null;
      supabase.removeChannel(channel);
      refreshUnread();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, me, loadReactions, attempt]);

  // Çevrimiçi görünmeyi kapatan kendini yayınlamaz (ve başkalarını da görmez).
  useEffect(() => {
    const ch = channelRef.current;
    if (!ch || !me) return;
    if (showOnline) ch.track({ name: profile?.username ?? '' }).catch(() => {});
    else ch.untrack().catch(() => {});
  }, [showOnline, me, profile?.username, loaded]);

  // Kuyrukta mesaj varken 15 saniyede bir yeniden dene.
  useEffect(() => {
    if (!queued) return;
    const t = setInterval(flush, 15_000);
    return () => clearInterval(t);
  }, [queued, flush]);

  // En alttayken görülen son mesajı okundu say.
  const markRead = useCallback(() => {
    if (!me || !room || !atBottom.current) return;
    const last = [...visible].reverse().find((m) => m.id > 0);
    if (!last || last.id <= markedUpto.current) return;
    markedUpto.current = last.id;
    supabase.rpc('mark_read', { room, last_id: last.id }).then(() => {});
    channelRef.current?.send({ type: 'broadcast', event: 'read', payload: { uid: me, id: last.id } });
    setRoomLocal(room, { unread: 0, lastReadId: last.id });
  }, [me, room, visible]);

  useEffect(() => {
    const t = setTimeout(markRead, 600);
    return () => clearTimeout(t);
  }, [markRead]);

  // İlk açılışta okunmamış çizgisine kaydır.
  useEffect(() => {
    if (!loaded || unreadAfter == null) return;
    const index = rows.findIndex((r) => r.type === 'unread');
    if (index >= 0) setTimeout(() => list.current?.scrollToIndex({ index, viewPosition: 0.1, animated: false }), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  async function loadOlder() {
    const first = messages.find((m) => m.id > 0);
    if (!first || loadingMore || !hasMore) return 0;
    setLoadingMore(true);
    const { data } = await supabase
      .from('messages')
      .select(SELECT)
      .eq('room_id', room)
      .lt('created_at', first.created_at)
      .order('created_at', { ascending: false })
      .limit(PAGE);
    const older = ((data ?? []) as unknown as Message[]).reverse();
    setMessages((prev) => [...older, ...prev]);
    setHasMore(older.length === PAGE);
    setLoadingMore(false);
    loadReactions(older.map((m) => m.id));
    return older.length;
  }

  function onType(value: string) {
    setText(value);
    const now = Date.now();
    if (value.trim() && now - lastTypingSent.current > 3000) {
      lastTypingSent.current = now;
      channelRef.current?.send({ type: 'broadcast', event: 'typing', payload: { uid: me, name: profile?.username ?? '' } });
    }
  }

  async function attach(camera: boolean) {
    if (!lock('photo').open) return setLocked('photo');
    const asset = await pickImage(camera);
    if (asset?.base64) setPhoto({ base64: asset.base64, uri: asset.uri, mime: asset.mimeType ?? 'image/jpeg' });
  }

  async function send() {
    const body = text.trim();
    if ((!body && !photo) || !session || !room) return;
    // Sunucu da reddeder; burada önce kilit ekranını gösterelim.
    if ((replyTo || hasMention(body)) && !lock('reply').open) return setLocked('reply');
    // Sunucu da reddeder (0041); burada önce uyarı çıksın, yazılan metin kutuda kalsın.
    if (hasProfanity(body)) {
      setError(tx(PROFANITY_MESSAGE));
      if (await reportProfanity(body)) {
        setError(tx('Tekrarlanan küfür yüzünden susturuldun.'));
        refreshProfile();
      }
      return;
    }
    setError(null);

    if (editing) {
      setSending(true);
      const { error: err } = await supabase.rpc('edit_message', { mid: editing.id, new_body: body });
      setSending(false);
      if (err) return setError(describeError(err));
      setMessages((prev) => prev.map((x) => (x.id === editing.id ? { ...x, body, edited_at: new Date().toISOString() } : x)));
      setEditing(null);
      setText('');
      return;
    }

    // Öğün paylaşımında makrolar otomatik hesaplanıp mesaja eklenir.
    const macros = kind === 'meal' && body ? sumMacros(parseMeal(body)) : null;

    if (!photo) {
      // Metin: hemen ekranda "gönderiliyor" olarak görünür, bağlantı yoksa kuyruğa girer.
      const pending: Message = {
        id: -Date.now(),
        client_id: newClientId(),
        room_id: room,
        user_id: session.user.id,
        body,
        kind,
        macros,
        meta: null,
        image_path: null,
        reply_to: replyTo?.id ?? null,
        pinned: false,
        hidden: false,
        created_at: new Date().toISOString(),
        profiles: profile ? { username: profile.username, role: profile.role ?? null, avatar_url: profile.avatar_url, xp: profile.xp, tier: profile.tier } : null,
        status: 'sending',
      };
      setMessages((prev) => [...prev, pending]);
      tap();
      atBottom.current = true;
      setText('');
      setReplyTo(null);
      deliver(pending);
      return;
    }

    setSending(true);
    try {
      const ext = photo.mime.includes('png') ? 'png' : 'jpg';
      const image_path = await uploadBase64('chat', `${room}/${session.user.id}/${Date.now()}.${ext}`, photo.base64, photo.mime);
      const { data: sent, error: err } = await supabase
        .from('messages')
        .insert({
          room_id: room,
          user_id: session.user.id,
          body: body || '📷',
          kind: kind === 'text' ? 'photo' : kind,
          macros,
          image_path,
          reply_to: replyTo?.id ?? null,
          client_id: newClientId(),
        })
        .select(SELECT)
        .single();
      if (err) throw err;
      const row = sent as unknown as Message;
      upsert(row);
      if (row.hidden) checkPhoto(row.id);
      atBottom.current = true;
      bump('posts');
      setText('');
      setPhoto(null);
      setReplyTo(null);
    } catch (e) {
      // Fotoğraf yazı alanında kalır: tekrar göndere basmak yeniden dener.
      setError(isNetworkError(e) ? tx('Bağlantı yok. Fotoğraf duruyor, bağlanınca tekrar gönder.') : describeError(e));
    } finally {
      setSending(false);
    }
  }

  // Gizli yazılan fotoğraf taramadan geçince herkese açılır; geçmezse gönderene nedeni söylenir.
  async function checkPhoto(id: number) {
    const result = await scanPhoto({ message: id });
    if (result === 'ok') upsert({ ...(await supabase.from('messages').select(SELECT).eq('id', id).single()).data } as unknown as Message);
    else if (result === 'blocked') refreshProfile();
    else if (result === 'review') setNotice(tx('Fotoğraf yayınlanmadı. Koç inceleyebilir.'));
    else if (result === 'error') setNotice(tx('Fotoğraf şu an kontrol edilemedi, şimdilik sadece sen görüyorsun.'));
  }

  async function sendVoice(uri: string, ms: number) {
    if (!session || !room) return;
    setSending(true);
    setError(null);
    try {
      const mime = voiceMime(uri);
      const audio_path = await uploadFile('chat', `${room}/${session.user.id}/${Date.now()}.${mime === 'audio/webm' ? 'webm' : 'm4a'}`, uri, mime);
      const { data: sent, error: err } = await supabase
        .from('messages')
        .insert({ room_id: room, user_id: session.user.id, body: '🎤', kind: 'text', audio_path, audio_ms: ms, reply_to: replyTo?.id ?? null, client_id: newClientId() })
        .select(SELECT)
        .single();
      if (err) throw err;
      upsert(sent as unknown as Message);
      atBottom.current = true;
      bump('posts');
      setReplyTo(null);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setSending(false);
    }
  }

  async function toggleReaction(m: Message, emoji: string) {
    if (!me || !canPost || m.id < 0) return;
    const mine = reactions.find((r) => r.message_id === m.id && r.user_id === me && r.emoji === emoji);
    // Ekranda hemen değişir; sunucu reddederse (bağlantı, izin) geri alınır.
    if (mine) {
      setReactions((prev) => prev.filter((r) => r !== mine));
      const { error: err } = await supabase.from('message_reactions').delete().match({ message_id: m.id, user_id: me, emoji });
      if (err) setReactions((prev) => [...prev, mine]);
    } else {
      const r = { message_id: m.id, user_id: me, emoji };
      setReactions((prev) => [...prev, r]);
      const { error: err } = await supabase.from('message_reactions').insert({ ...r, room_id: room });
      if (err && !('code' in err && err.code === '23505')) setReactions((prev) => prev.filter((x) => x !== r));
    }
  }

  // Mesaj işlemleri: yanıt, düzenle, kopyala, şikayet, engelle; koç için sabitle, sustur.
  async function run(what: 'reply' | 'edit' | 'copy' | 'report' | 'block' | 'pin' | 'unhide' | 'mute', m: Message) {
    setAction(null);
    if (!me) return;
    if (what === 'reply') return lock('reply').open ? setReplyTo(m) : setLocked('reply');
    if (what === 'edit') {
      setEditing(m);
      setReplyTo(null);
      setPhoto(null);
      setText(m.body === '📷' ? '' : m.body);
      return;
    }
    if (what === 'copy') {
      await Clipboard.setStringAsync(m.body);
      return setNotice(tx('Kopyalandı.'));
    }
    let err: { message: string } | null = null;
    if (what === 'report') {
      ({ error: err } = await supabase.from('reports').insert({ message_id: m.id, reporter_id: me, reason: 'uygunsuz' }));
      // Aynı mesajı ikinci kez şikayet etmek hata değil.
      if (err && 'code' in err && err.code === '23505') err = null;
      if (!err) setNotice('Şikayetin moderatörlere iletildi. Teşekkürler.');
    } else if (what === 'block') {
      ({ error: err } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: m.user_id }));
      // Zaten engelliyse (başka ekrandan) hata değil.
      if (err && 'code' in err && err.code === '23505') err = null;
      if (!err) {
        setBlocked((b) => [...b, m.user_id]);
        setNotice(tx('@{0} engellendi. Mesajlarını artık görmeyeceksin.', [m.profiles?.username ?? 'kullanıcı']));
      }
    } else if (what === 'pin') {
      ({ error: err } = await supabase.from('messages').update({ pinned: !m.pinned }).eq('id', m.id));
      if (!err) setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, pinned: !m.pinned } : x)));
    } else if (what === 'unhide') {
      ({ error: err } = await supabase.from('messages').update({ hidden: false }).eq('id', m.id));
      if (!err) setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, hidden: false } : x)));
    } else if (what === 'mute') {
      ({ error: err } = await supabase.rpc('mute_user', { target: m.user_id, minutes: 60 * 24 }));
      if (!err) setNotice(tx('@{0} 24 saat susturuldu.', [m.profiles?.username ?? 'kullanıcı']));
    }
    if (err) setNotice(userError(err.message));
  }

  async function remove(m: Message, forAll: boolean) {
    setDeleting(null);
    if (!me) return;
    // Gönderilemeyen mesaj sadece yerelde durur.
    if (m.id < 0) {
      setMessages((prev) => {
        const next = prev.filter((x) => x.client_id !== m.client_id);
        saveOutbox(next);
        return next;
      });
      return;
    }
    if (!forAll) {
      const { error: err } = await supabase.from('message_hides').insert({ user_id: me, message_id: m.id });
      if (err && !('code' in err && err.code === '23505')) return setNotice(describeError(err));
      setHiddenForMe((h) => [...h, m.id]);
      return;
    }
    // Kendi dosyanı depodan da sil (başkasının dosyasını koç 5. aşamadaki temizlikle siler).
    const files = [m.image_path, m.audio_path].filter((p): p is string => !!p && m.user_id === me);
    if (files.length) await supabase.storage.from('chat').remove(files);
    const { error: err } = await supabase.rpc('delete_message', { mid: m.id });
    if (err) return setNotice(describeError(err));
    setMessages((prev) =>
      prev.map((x) =>
        x.id === m.id ? { ...x, deleted_at: new Date().toISOString(), body: '—', image_path: null, audio_path: null, macros: null, meta: null, pinned: false } : x,
      ),
    );
  }

  async function setNotify(mode: NotifyMode) {
    if (!room) return;
    setRoomLocal(room, { notify: mode });
    const { error: err } = await supabase.rpc('set_room_notify', { room, mode });
    if (err) setNotice(describeError(err));
  }

  function rowIndexOf(id: number) {
    return rows.findIndex((r) => r.type === 'msg' && r.message.id === id);
  }

  function scrollTo(id: number) {
    const index = rowIndexOf(id);
    if (index >= 0) list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: true });
    return index >= 0;
  }

  // Aramada bulunan eski mesaja git: yüklü değilse eski sayfaları yükleyerek bulur (en fazla 20 sayfa).
  async function jumpTo(id: number) {
    setSearchOpen(false);
    atBottom.current = false;
    if (byId.has(id)) return setTimeout(() => scrollTo(id), 50);
    for (let i = 0; i < 20; i++) {
      const got = await loadOlder();
      if (!got) break;
      const { data } = await supabase.from('messages').select('id').eq('room_id', room).eq('id', id).maybeSingle();
      if (!data) break;
      const first = await new Promise<number>((resolve) => setMessages((prev) => (resolve(prev.find((m) => m.id > 0)?.id ?? 0), prev)));
      if (first <= id) break;
    }
    setTimeout(() => scrollTo(id), 150);
  }

  function toBottom() {
    atBottom.current = true;
    setNewBelow(0);
    setAwayFromBottom(false);
    list.current?.scrollToEnd({ animated: true });
  }

  // Liste satırlarının her render'da değişmeyen işleyicileri (MessageBubble memo'su bozulmasın).
  const latest = useRef({ toggleReaction, setAction, scrollTo, deliver, run });
  latest.current = { toggleReaction, setAction, scrollTo, deliver, run };
  const handlers = useMemo(
    () => ({
      react: (m: Message, e: string) => latest.current.toggleReaction(m, e),
      longPress: (m: Message) => latest.current.setAction(m),
      replyPress: (m: Message) => m.reply_to && latest.current.scrollTo(m.reply_to),
      retry: (m: Message) => latest.current.deliver(m),
      // Sağa kaydırınca yanıtla, çift dokununca 💪.
      swipeReply: (m: Message) => latest.current.run('reply', m),
      doubleTap: (m: Message) => latest.current.toggleReaction(m, '💪'),
      // İsme ya da fotoğrafa dokununca kişinin profili açılır.
      openProfile: (m: Message) => {
        const username = m.profiles?.username;
        if (username) router.push({ pathname: '/u/[username]', params: { username } });
      },
    }),
    [],
  );

  const canSend = (text.trim().length > 0 || photo != null) && !sending;
  const editable = (m: Message) => m.user_id === me && m.id > 0 && EDITABLE_KINDS.includes(m.kind) && canEdit(m);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatBackdrop room={room ?? ''} look={backdrop} />
      <Stack.Screen
        options={{
          headerTransparent: false,
          headerTitle: () => (
            <View style={{ alignItems: Platform.OS === 'ios' ? 'center' : 'flex-start' }}>
              <Text style={styles.headerTitle}>{channelTitle(room)}</Text>
              {subtitle && (
                <Text numberOfLines={1} style={[styles.headerSub, typingText && { color: colors.accentBright }]}>
                  {subtitle}
                </Text>
              )}
            </View>
          ),
          headerRight: () => (
            <Row gap={spacing.md}>
              <PressScale accessibilityLabel="Mesajlarda ara" onPress={() => setSearchOpen(true)}>
                <Icon name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={20} color={colors.text} />
              </PressScale>
              {me && (
                <PressScale accessibilityLabel="Bildirim ayarı" onPress={() => setMenuOpen(true)}>
                  <Icon
                    name={
                      notify === 'none'
                        ? { ios: 'bell.slash.fill', android: 'notifications_off', web: 'notifications_off' }
                        : { ios: 'bell.fill', android: 'notifications', web: 'notifications' }
                    }
                    size={20}
                    color={colors.text}
                  />
                </PressScale>
              )}
            </Row>
          ),
        }}
      />
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
        {/* Android uçtan uca (edge-to-edge) olduğu için iki platformda da padding gerekir. */}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight}>
          {pinned && (
            <PressScale onPress={() => scrollTo(pinned.id)} style={styles.pinned}>
              <Icon name={{ ios: 'pin.fill', android: 'push_pin', web: 'push_pin' }} size={15} color={colors.gold} />
              <View style={{ flex: 1 }}>
                <Label style={{ color: colors.gold }}>Sabitlenmiş</Label>
                <Text numberOfLines={1} style={styles.pinnedText}>
                  {pinned.body}
                </Text>
              </View>
            </PressScale>
          )}
          <FlatList
            ref={list}
            data={rows}
            keyExtractor={(r) => (r.type === 'msg' && r.message.client_id && r.message.id < 0 ? `c${r.message.client_id}` : r.key)}
            contentContainerStyle={{ padding: spacing.md, flexGrow: 1 }}
            initialNumToRender={20}
            maxToRenderPerBatch={12}
            windowSize={11}
            removeClippedSubviews={Platform.OS === 'android'}
            // Eski mesajlar üste eklenince görünen yer kaymasın.
            maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
            onScrollToIndexFailed={(info) => {
              list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
              setTimeout(() => list.current?.scrollToIndex({ index: info.index, viewPosition: 0.2, animated: false }), 100);
            }}
            onScroll={(e) => {
              const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
              const bottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 120;
              atBottom.current = bottom;
              if (bottom !== !awayFromBottom) setAwayFromBottom(!bottom);
              if (bottom) {
                if (newBelow) setNewBelow(0);
                markRead();
              }
              // Üste yaklaşınca eski mesajlar kendiliğinden yüklenir.
              if (contentOffset.y < 200 && hasMore && !loadingMore && loaded) loadOlder();
            }}
            scrollEventThrottle={64}
            onContentSizeChange={() => atBottom.current && list.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={
              hasMore ? (
                <View style={{ alignItems: 'center', paddingBottom: spacing.md }}>
                  {loadingMore ? (
                    <ActivityIndicator color={colors.textMuted} />
                  ) : (
                    <Chip label="Daha eski mesajlar" icon={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }} onPress={loadOlder} />
                  )}
                </View>
              ) : undefined
            }
            ListFooterComponent={typingNames.length > 0 ? <TypingBubble /> : undefined}
            ListEmptyComponent={
              !loaded && isSupabaseConfigured && !loadError ? (
                <SkeletonList variant="chat" count={6} />
              ) : loadError ? (
                // Yüklenemediyse "ilk paylaşımı sen yap" denmesin; hata ve tekrar dene.
                <ErrorState title="Mesajlar yüklenemedi" body={loadError} onRetry={() => {
                    setLoadError(null);
                    setAttempt((n) => n + 1);
                  }} />
              ) : (
                <View style={styles.empty}>
                  <IconBox
                    name={{ ios: 'bubble.left.and.bubble.right.fill', android: 'forum', web: 'forum' }}
                    color={colors.accentBright}
                    bg={colors.accentSoft}
                    size={64}
                  />
                  <Heading style={{ textAlign: 'center' }}>{isSupabaseConfigured ? 'İlk paylaşımı sen yap' : 'Bağlantı bekleniyor'}</Heading>
                  <Body muted style={{ textAlign: 'center', maxWidth: 280 }}>
                    {isSupabaseConfigured
                      ? 'Bugün ne yedin, nasıl antrenman yaptın? Topluluğa anlat.'
                      : 'Sunucu bağlantısı henüz ayarlanmadı.'}
                  </Body>
                </View>
              )
            }
            renderItem={({ item }) =>
              item.type === 'date' ? (
                <View style={styles.dateRow}>
                  <Text style={styles.dateText}>{tx(item.label)}</Text>
                </View>
              ) : item.type === 'unread' ? (
                <View style={styles.unreadRow}>
                  <View style={styles.unreadLine} />
                  <Text style={styles.unreadText}>{tx('Okunmamış mesajlar')}</Text>
                  <View style={styles.unreadLine} />
                </View>
              ) : (
                <MessageBubble
                  message={item.message}
                  first={item.first}
                  last={item.last}
                  mine={item.message.user_id === me}
                  online={showOnline && online.includes(item.message.user_id)}
                  division={divisions[item.message.user_id]}
                  status={item.message.user_id === me ? statusOf(item.message, seenUpto) : null}
                  reply={item.message.reply_to ? (byId.get(item.message.reply_to) ?? null) : null}
                  reactions={reactionsById.get(item.message.id)}
                  me={me}
                  handlers={handlers}
                />
              )
            }
          />

          {(newBelow > 0 || awayFromBottom) && loaded && (
            <PressScale onPress={toBottom} style={styles.toBottom}>
              {newBelow > 0 && <Text style={styles.toBottomText}>{tx('{0} yeni', [newBelow])}</Text>}
              <Icon name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={18} color={colors.text} />
            </PressScale>
          )}

          {queued > 0 && (
            <View style={styles.notice}>
              <Icon name={{ ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' }} size={14} color={colors.textMuted} />
              <Body style={{ flex: 1, fontSize: 13 }}>{tx('{0} mesaj bağlantı bekliyor, bağlanınca gönderilecek.', [queued])}</Body>
            </View>
          )}

          {notice && (
            <PressScale onPress={() => setNotice(null)} style={styles.notice}>
              <Body style={{ flex: 1, fontSize: 13 }}>{notice}</Body>
              <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={14} color={colors.textMuted} />
            </PressScale>
          )}

          {canPost && !muted && writable ? (
            <View style={styles.composer}>
              {(replyTo || editing) && (
                <Row gap={spacing.sm} style={styles.replyBar}>
                  <View style={{ flex: 1 }}>
                    <Label style={{ color: colors.accentBright }}>
                      {editing ? tx('Mesajı düzenliyorsun') : tx('@{0} yanıtlanıyor', [replyTo!.profiles?.username ?? 'anonim'])}
                    </Label>
                    <Text numberOfLines={1} style={styles.replyText}>
                      {(editing ?? replyTo)!.body}
                    </Text>
                  </View>
                  <PressScale
                    onPress={() => {
                      if (editing) setText('');
                      setEditing(null);
                      setReplyTo(null);
                    }}>
                    <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={18} color={colors.textMuted} />
                  </PressScale>
                </Row>
              )}
              {photo && (
                <Row gap={spacing.sm}>
                  <Image source={{ uri: photo.uri }} style={{ width: 64, height: 64, borderRadius: radius.md }} contentFit="cover" />
                  <Body muted style={{ flex: 1, fontSize: 13 }}>
                    Fotoğraf eklendi. İstersen açıklama yaz.
                  </Body>
                  <PressScale onPress={() => setPhoto(null)}>
                    <Icon name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={18} color={colors.danger} />
                  </PressScale>
                </Row>
              )}
              {suggestions.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.xs }}>
                  {suggestions.map((u) => (
                    <Chip key={u} label={`@${u}`} onPress={() => setText((t) => applyMention(t, u))} />
                  ))}
                </ScrollView>
              )}
              {kind !== 'text' && !editing && (
                <Row gap={spacing.xs}>
                  <Chip label={KINDS.find((k) => k.kind === kind)?.label ?? ''} icon={KINDS.find((k) => k.kind === kind)?.icon} active onPress={() => setKind('text')} />
                  <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={16} color={colors.textMuted} />
                </Row>
              )}
              {kind === 'meal' && preview.kcal > 0 && !editing && (
                <Text raw style={{ fontFamily: fonts.body, color: colors.textMuted, fontSize: 12 }}>
                  ≈ {preview.kcal} kcal · <Text style={{ color: readable(colors.protein, colors) }}>{tx('Protein')} {preview.protein} g</Text> ·{' '}
                  <Text style={{ color: readable(colors.carb, colors) }}>{tx('Karbonhidrat')} {preview.carb} g</Text> · <Text style={{ color: readable(colors.fat, colors) }}>{tx('Yağ')} {preview.fat} g</Text>
                </Text>
              )}
              <View style={styles.capsule}>
                {!editing && (
                  <PressScale onPress={() => setAddOpen(true)} style={styles.attach}>
                    <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={22} color={colors.text} />
                  </PressScale>
                )}
                <View style={{ flex: 1 }}>
                  {recMs != null ? (
                    <Row gap={spacing.sm} style={styles.recording}>
                      <View style={styles.recDot} />
                      <Text raw style={{ fontFamily: fonts.bodyBold, color: colors.text }}>{formatMs(recMs)}</Text>
                      <Body muted style={{ flex: 1, fontSize: 13 }}>
                        Bırakınca gönderilir
                      </Body>
                    </Row>
                  ) : (
                    <TextInput
                      value={text}
                      onChangeText={onType}
                      placeholder={tx(editing ? 'Mesajı düzenle' : (KINDS.find((k) => k.kind === kind)?.placeholder ?? ''))}
                      placeholderTextColor={colors.textDim}
                      multiline
                      // Web'de çok satırlı alan varsayılan 2 satır açılıyor.
                      numberOfLines={Platform.OS === 'web' ? 1 : undefined}
                      maxLength={2000}
                      style={styles.input}
                    />
                  )}
                </View>
                {!canSend && !sending && !text.trim() && !photo && !editing ? (
                  lock('voice').open ? (
                    <VoiceRecordButton style={styles.send} onDone={sendVoice} onTick={setRecMs} onError={setError} />
                  ) : (
                    // Sesli mesaj seviyeyle açılır (0020): kilitli mikrofon, dokununca ne zaman açılacağı.
                    <PressScale onPress={() => setLocked('voice')} style={[styles.send, { opacity: 0.4 }]}>
                      <Icon name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }} size={20} color={colors.onAccent} />
                      <LockDot />
                    </PressScale>
                  )
                ) : (
                  <PressScale onPress={send} disabled={!canSend} style={[styles.send, !canSend && { opacity: 0.4 }]}>
                    {sending ? (
                      <ActivityIndicator color={colors.onAccent} />
                    ) : (
                      <Icon
                        name={editing ? { ios: 'checkmark', android: 'check', web: 'check' } : { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
                        size={20}
                        color={colors.onAccent}
                      />
                    )}
                  </PressScale>
                )}
              </View>
              {error && <Label style={{ color: colors.danger }}>{error}</Label>}
            </View>
          ) : !writable && !muted ? (
            <View style={styles.composer}>
              <Row gap={spacing.sm}>
                <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={colors.textMuted} />
                <Body muted style={{ flex: 1, fontSize: 14 }}>
                  {channel?.staffOnly ? tx('Bu kanala sadece koç yazar. Okuyabilir ve tepki verebilirsin.') : tx('Bu kanalda soru sormak Pro ve üstü üyelere açık. Okumak herkese serbest.')}
                </Body>
              </Row>
              {!channel?.staffOnly && <Button title={tx("Pro'ya geç")} arrow onPress={() => router.push('/plans')} />}
            </View>
          ) : (
            <View style={styles.composer}>
              <Row gap={spacing.sm}>
                <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={colors.textMuted} />
                <Body muted style={{ flex: 1, fontSize: 14 }}>
                  {muted
                    ? tx('Bir moderatör seni {0} saatine kadar susturdu.', [mutedUntil!.toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })])
                    : join?.hint}
                </Body>
              </Row>
              {!muted && <Button title={join?.title ?? ''} arrow onPress={() => join && router.push(join.href)} />}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <ChatLockSheet feature={locked} onClose={() => setLocked(null)} />

      <Sheet visible={action != null} onClose={() => setAction(null)}>
        {action && (
          <>
            {canPost && action.id > 0 && !action.deleted_at && (
              <Row style={{ justifyContent: 'space-around' }}>
                {EMOJIS.map((e) => (
                  <PressScale
                    key={e}
                    onPress={() => {
                      toggleReaction(action, e);
                      setAction(null);
                    }}
                    style={styles.emojiBtn}>
                    <Text style={{ fontSize: 26 }}>{e}</Text>
                  </PressScale>
                ))}
              </Row>
            )}
            <View>
              {canPost && action.id > 0 && !action.deleted_at && (
                <ActionRow icon={lock('reply').open ? { ios: 'arrowshape.turn.up.left.fill', android: 'reply', web: 'reply' } : { ios: 'lock.fill', android: 'lock', web: 'lock' }} label="Yanıtla" onPress={() => run('reply', action)} />
              )}
              {editable(action) && !action.deleted_at && (
                <ActionRow icon={{ ios: 'pencil', android: 'edit', web: 'edit' }} label="Düzenle" onPress={() => run('edit', action)} />
              )}
              {!action.deleted_at && action.body !== '📷' && action.body !== '🎤' && (
                <ActionRow icon={{ ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' }} label="Kopyala" onPress={() => run('copy', action)} />
              )}
              {staff && action.id > 0 && !action.deleted_at && (
                <>
                  <ActionRow
                    icon={{ ios: 'pin.fill', android: 'push_pin', web: 'push_pin' }}
                    label={action.pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'}
                    onPress={() => run('pin', action)}
                  />
                  {action.hidden && (
                    <ActionRow icon={{ ios: 'eye.fill', android: 'visibility', web: 'visibility' }} label="Gizlemeyi kaldır" onPress={() => run('unhide', action)} />
                  )}
                  {action.user_id !== me && (
                    <ActionRow icon={{ ios: 'speaker.slash.fill', android: 'volume_off', web: 'volume_off' }} label="24 saat sustur" onPress={() => run('mute', action)} />
                  )}
                </>
              )}
              <ActionRow
                icon={{ ios: 'trash.fill', android: 'delete', web: 'delete' }}
                label="Sil"
                danger
                onPress={() => {
                  setDeleting(action);
                  setAction(null);
                }}
              />
              {action.user_id !== me && action.profiles?.username && (
                <ActionRow
                  icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
                  label="Profilini gör"
                  onPress={() => {
                    const username = action.profiles!.username!;
                    setAction(null);
                    router.push({ pathname: '/u/[username]', params: { username } });
                  }}
                />
              )}
              {action.user_id !== me && !action.deleted_at && (
                <>
                  <ActionRow icon={{ ios: 'flag.fill', android: 'flag', web: 'flag' }} label="Şikayet et" danger onPress={() => run('report', action)} />
                  <ActionRow icon={{ ios: 'hand.raised.fill', android: 'block', web: 'block' }} label="Kullanıcıyı engelle" danger onPress={() => run('block', action)} />
                </>
              )}
            </View>
          </>
        )}
      </Sheet>

      <Sheet visible={deleting != null} onClose={() => setDeleting(null)} title="Mesajı sil">
        {deleting && (
          <View>
            {deleting.id > 0 && (deleting.user_id === me || staff) && !deleting.deleted_at && (
              <ActionRow icon={{ ios: 'trash.fill', android: 'delete_forever', web: 'delete_forever' }} label="Herkesten sil" danger onPress={() => remove(deleting, true)} />
            )}
            {deleting.id > 0 && (
              <ActionRow icon={{ ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }} label="Benden sil" onPress={() => remove(deleting, false)} />
            )}
            {deleting.id < 0 && (
              <ActionRow icon={{ ios: 'trash', android: 'delete', web: 'delete' }} label="Gönderilmeyen mesajı sil" danger onPress={() => remove(deleting, true)} />
            )}
            <ActionRow icon={{ ios: 'xmark', android: 'close', web: 'close' }} label="Vazgeç" onPress={() => setDeleting(null)} />
          </View>
        )}
      </Sheet>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title="Sohbet ayarları">
        <View style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <Label>Bildirimler</Label>
            {/* Kısa, gruplanmış liste: sadece seçili seçeneğin açıklaması görünür, panel içeriği kadar açılır. */}
            <View style={styles.group}>
              {NOTIFY_OPTIONS.map((o, i) => {
                const on = notify === o.mode;
                return (
                  <PressScale key={o.mode} onPress={() => setNotify(o.mode)} style={[styles.groupRow, i > 0 && styles.groupLine]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.optionTitle}>{o.label}</Text>
                      {on && (
                        <Text style={styles.groupHint} numberOfLines={2}>
                          {o.hint}
                        </Text>
                      )}
                    </View>
                    <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                  </PressScale>
                );
              })}
            </View>
          </View>
          <View style={styles.group}>
            <Row gap={spacing.md} style={styles.groupRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.optionTitle}>Çevrimiçi görün</Text>
                <Text style={styles.groupHint} numberOfLines={2}>
                  Kapatırsan çevrimiçi olduğun görünmez, sen de başkalarınınkini görmezsin.
                </Text>
              </View>
              <Switch value={showOnline} onValueChange={setShowOnline} />
            </Row>
          </View>
          <View style={{ gap: spacing.xs }}>
            <Label>Arka plan</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
              {BACKDROPS.map((b) => {
                const open = !b.tier || isCoach || TIER_RANK[tier] >= TIER_RANK[b.tier];
                return (
                  <Chip
                    key={b.id}
                    label={b.label}
                    icon={open ? undefined : { ios: 'lock.fill', android: 'lock', web: 'lock' }}
                    active={backdrop === b.id}
                    onPress={() => {
                      if (open) return setBackdrop(b.id);
                      setMenuOpen(false);
                      router.push(plansFor(b.tier === 'free' ? null : b.tier));
                    }}
                  />
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Sheet>

      <Sheet visible={addOpen} onClose={() => setAddOpen(false)} title="Paylaş">
        <View style={styles.attachGrid}>
          <AttachTile
            icon={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
            label="Kamera"
            lockLevel={photoLock.open ? undefined : photoLock.level}
            onPress={() => {
              setAddOpen(false);
              attach(true);
            }}
          />
          <AttachTile
            icon={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }}
            label="Galeri"
            lockLevel={photoLock.open ? undefined : photoLock.level}
            onPress={() => {
              setAddOpen(false);
              attach(false);
            }}
          />
          {KINDS.filter((k) => k.kind !== 'text').map((k) => (
            <AttachTile
              key={k.kind}
              icon={k.icon}
              label={k.label}
              tint={k.kind === 'meal' ? colors.carb : k.kind === 'workout' ? colors.accentBright : colors.gold}
              onPress={() => {
                setKind(k.kind);
                setAddOpen(false);
              }}
            />
          ))}
        </View>
      </Sheet>

      <ChatSearchSheet visible={searchOpen} room={room ?? ''} onClose={() => setSearchOpen(false)} onPick={jumpTo} />
    </View>
  );
}

// Sohbette arama: metinde geçen kelimeyle eski mesajları bulur, dokununca oraya gider.
function ChatSearchSheet({ visible, room, onClose, onPick }: { visible: boolean; room: string; onClose: () => void; onPick: (id: number) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Message[] | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setResults(null);
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('messages')
        .select(SELECT)
        .eq('room_id', room)
        .is('deleted_at', null)
        .ilike('body', `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`)
        .order('created_at', { ascending: false })
        .limit(30);
      setResults((data ?? []) as unknown as Message[]);
    }, 300);
    return () => clearTimeout(t);
  }, [q, room]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Sohbette ara">
      <View style={{ gap: spacing.md }}>
        <Input value={q} onChangeText={setQ} placeholder="Kelime yaz" autoFocus returnKeyType="search" />
        {results && results.length === 0 && <Body muted>Sonuç yok.</Body>}
        <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
          {results?.map((m) => (
            <PressScale key={m.id} onPress={() => onPick(m.id)} style={styles.searchRow}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={styles.username}>@{m.profiles?.username ?? 'anonim'}</Text>
                <Text style={[styles.time, { color: colors.textDim }]}>
                  {new Date(m.created_at).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}
                </Text>
              </Row>
              <Text raw numberOfLines={2} style={styles.replyText}>
                {m.body}
              </Text>
            </PressScale>
          ))}
        </ScrollView>
      </View>
    </Sheet>
  );
}

// Supabase hatalarını okunur hale getirir.
function describeError(e: unknown) {
  const message = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : 'Bir hata oldu';
  if (/row-level security/i.test(message)) return 'Bu odaya yazma iznin yok. Kullanıcı adı seçtiğinden emin ol.';
  return userError(message);
}

// Kilitli düğmenin köşesindeki küçük kilit.
function LockDot() {
  const colors = useColors();
  return (
    <View style={{ position: 'absolute', right: -2, bottom: -2, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={10} color={colors.text} />
    </View>
  );
}

function ActionRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <PressScale onPress={onPress} style={styles.actionRow}>
      <Icon name={icon} size={18} color={danger ? colors.danger : colors.text} />
      <Text style={[styles.actionText, danger && { color: colors.danger }]}>{label}</Text>
    </PressScale>
  );
}

// Ekle menüsündeki kare kutucuk; kilitliyse köşede kilit ve gereken seviye görünür.
function AttachTile({ icon, label, onPress, tint, lockLevel }: { icon: IconName; label: string; onPress: () => void; tint?: string; lockLevel?: number }) {
  const colors = useColors();
  const styles = useStyles();
  const locked = lockLevel != null;
  return (
    <PressScale onPress={onPress} style={styles.attachTile}>
      <View style={[styles.attachIcon, locked && { opacity: 0.45 }]}>
        <Icon name={icon} size={24} color={tint ?? colors.text} />
      </View>
      {locked && (
        <View style={styles.attachLock}>
          <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={9} color={colors.text} />
          <Text raw style={styles.attachLockText}>{`Lv${lockLevel}`}</Text>
        </View>
      )}
      <Text style={[styles.attachLabel, locked && { color: colors.textMuted }]}>{label}</Text>
    </PressScale>
  );
}

type BubbleHandlers = {
  react: (m: Message, emoji: string) => void;
  longPress: (m: Message) => void;
  replyPress: (m: Message) => void;
  retry: (m: Message) => void;
  swipeReply: (m: Message) => void;
  doubleTap: (m: Message) => void;
  openProfile: (m: Message) => void;
};

const MessageBubble = memo(function MessageBubble({
  message,
  first,
  last,
  mine,
  online,
  division,
  status,
  reply,
  reactions,
  me,
  handlers,
}: {
  message: Message;
  first: boolean;
  last: boolean;
  mine: boolean;
  online: boolean;
  division: number | undefined;
  status: SendStatus | null;
  reply: Message | null;
  reactions?: Reaction[];
  me?: string;
  handlers: BubbleHandlers;
}) {
  const colors = useColors();
  const styles = useStyles();
  const meta = KINDS.find((k) => k.kind === message.kind);
  const coach = message.profiles?.role === 'coach';
  const time = new Date(message.created_at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
  const deleted = message.deleted_at != null;
  const name = message.profiles?.username ? `@${message.profiles.username}` : '@anonim';
  const grouped = EMOJIS.map((e) => ({
    emoji: e,
    count: reactions?.filter((r) => r.emoji === e).length ?? 0,
    mine: reactions?.some((r) => r.emoji === e && r.user_id === me) ?? false,
  })).filter((g) => g.count > 0);

  // Sağa kaydırınca yanıtla (WhatsApp gibi). Ek paket gerekmesin diye PanResponder.
  const dx = useRef(new RNAnimated.Value(0)).current;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => !deleted && message.id > 0 && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderMove: (_, g) => dx.setValue(Math.max(0, Math.min(72, g.dx))),
        onPanResponderRelease: (_, g) => {
          if (g.dx > 56) {
            tap();
            handlers.swipeReply(message);
          }
          RNAnimated.spring(dx, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
        },
        onPanResponderTerminate: () => RNAnimated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [dx, deleted, message, handlers],
  );
  const lastTap = useRef(0);
  const press = () => {
    if (status === 'failed') return handlers.retry(message);
    const now = Date.now();
    if (now - lastTap.current < 280 && message.id > 0 && !deleted) {
      tap();
      handlers.doubleTap(message);
      lastTap.current = 0;
    } else lastTap.current = now;
  };
  // Yeni gelen mesaj aşağıdan kayarak girer; geçmiş mesajlar hareketsiz yüklenir.
  const fresh = Date.now() - new Date(message.created_at).getTime() < 8000;

  // Balonsuz, topluluk sohbeti düzeni (Slack/Discord gibi): grubun ilk mesajında avatar + isim + saat,
  // sonraki mesajlar aynı hizada sadece yazı. Kendi mesajın da aynı düzende, sola hizalı.
  const body = (
    <Text raw style={styles.text}>
      {splitMentions(message.body).map((p, i) =>
        p.mention ? (
          <Text raw key={i} style={[styles.mention, { color: colors.accentBright }]}>
            {p.text}
          </Text>
        ) : (
          p.text
        ),
      )}
    </Text>
  );
  const kindTag = message.kind !== 'text' && message.kind !== 'photo' && message.kind !== 'workout' && meta && !deleted;
  // Grubun ilk mesajı değilse durum (düzenlendi, gönderiliyor/okundu) satırın sonunda küçük durur.
  const trailing = !first && !deleted && (message.edited_at || status) ? (
    <Row gap={4} style={styles.trailing}>
      {message.edited_at && <Text style={styles.time}>{tx('düzenlendi')}</Text>}
      {status && <StatusMark status={status} />}
    </Row>
  ) : null;

  return (
    <Animated.View entering={fresh ? FadeInDown.duration(220) : undefined}>
    <RNAnimated.View {...swipe.panHandlers} style={{ transform: [{ translateX: dx }] }}>
    <RNAnimated.View pointerEvents="none" style={[styles.swipeIcon, { opacity: dx.interpolate({ inputRange: [0, 56], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
      <Icon name={{ ios: 'arrowshape.turn.up.left.fill', android: 'reply', web: 'reply' }} size={16} color={colors.text} />
    </RNAnimated.View>
    <PressScale
      onLongPress={() => me && handlers.longPress(message)}
      onPress={press}
      delayLongPress={300}
      style={[styles.msgRow, { marginTop: first ? spacing.md : 2 }, message.hidden && { opacity: 0.55 }]}>
      <View style={styles.avatarCol}>
        {first ? (
          <PressScale
            disabled={mine || !message.profiles?.username}
            onPress={() => handlers.openProfile(message)}
            accessibilityLabel="Profilini gör">
            <Avatar name={message.profiles?.username} path={message.profiles?.avatar_url} size={36} />
            {online && !mine && <View style={[styles.onlineDot, { borderColor: colors.background }]} />}
          </PressScale>
        ) : null}
      </View>
      <View style={styles.msgBody}>
        {first && (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            <Text
              raw
              numberOfLines={1}
              style={styles.username}
              onPress={mine || !message.profiles?.username ? undefined : () => handlers.openProfile(message)}>
              {name}
            </Text>
            {coach && (
              <Tag color={colors.primaryText} bg={colors.gold}>
                Koç
              </Tag>
            )}
            {!coach && division != null && (
              <Row gap={3}>
                <Icon name={{ ios: 'trophy.fill', android: 'trophy', web: 'trophy' }} size={12} color={readable(DIVISION_COLORS[division], colors)} />
                <Text style={[styles.league, { color: readable(DIVISION_COLORS[division], colors) }]}>{tx(DIVISIONS[division])}</Text>
              </Row>
            )}
            <Text style={styles.time}>{time}</Text>
            {message.edited_at && !deleted && <Text style={styles.time}>{tx('düzenlendi')}</Text>}
            {status && !deleted && <StatusMark status={status} />}
          </Row>
        )}
        {(message.hidden || message.pinned || kindTag) && (
          <Row gap={6}>
            {message.pinned && <Icon name={{ ios: 'pin.fill', android: 'push_pin', web: 'push_pin' }} size={12} color={colors.gold} />}
            {kindTag && (
              <Tag color={colors.accentBright} bg={colors.accentSoft}>
                {meta.label}
              </Tag>
            )}
            {message.hidden && (
              <Tag color={colors.danger} bg={colors.dangerSoft}>
                {message.image_path ? 'Yayında değil' : 'Şikayetle gizlendi'}
              </Tag>
            )}
          </Row>
        )}
        {deleted ? (
          <Row gap={6}>
            <Icon name={{ ios: 'nosign', android: 'block', web: 'block' }} size={13} color={colors.textMuted} />
            <Text style={[styles.text, styles.deletedText]}>Bu mesaj silindi</Text>
          </Row>
        ) : (
          <>
            {message.reply_to != null && (
              <PressScale onPress={() => handlers.replyPress(message)} style={styles.quote}>
                <Text style={styles.quoteUser}>@{reply?.profiles?.username ?? '...'}</Text>
                <Text raw numberOfLines={2} style={styles.quoteText}>
                  {reply?.deleted_at ? tx('Bu mesaj silindi') : (reply?.body ?? tx('Önceki bir mesaj'))}
                </Text>
              </PressScale>
            )}
            {message.image_path && <ChatImage path={message.image_path} />}
            {message.audio_path ? (
              <View style={[styles.attachCard, { width: 280 }]}>
                <VoicePlayer path={message.audio_path} ms={message.audio_ms ?? null} mine={false} />
              </View>
            ) : message.kind === 'workout' && message.meta ? (
              <View style={styles.attachCard}>
                <WorkoutCard meta={message.meta} />
              </View>
            ) : message.body !== '📷' || !message.image_path ? (
              body
            ) : null}
            {message.macros && (
              <Row gap={8} style={{ flexWrap: 'wrap' }}>
                <MacroPill label="kcal" value={message.macros.kcal} color={colors.text} />
                <MacroPill label="Protein" value={message.macros.protein} color={colors.protein} />
                <MacroPill label="Karbonhidrat" value={message.macros.carb} color={colors.carb} />
                <MacroPill label="Yağ" value={message.macros.fat} color={colors.fat} />
              </Row>
            )}
          </>
        )}
        {trailing}
        {status === 'failed' && (
          <PressScale onPress={() => handlers.retry(message)}>
            <Text style={styles.failed}>{message.errorText ? tx('Gönderilemedi: {0} · Tekrar dene', [message.errorText]) : tx('Gönderilemedi · Tekrar dene')}</Text>
          </PressScale>
        )}
        {grouped.length > 0 && (
          <Row gap={4} style={{ flexWrap: 'wrap', marginTop: 2 }}>
            {grouped.map((g) => (
              <PressScale key={g.emoji} onPress={() => handlers.react(message, g.emoji)} style={[styles.reaction, g.mine && styles.reactionMine]}>
                <Text style={{ fontSize: 13 }}>{g.emoji}</Text>
                <Text style={styles.reactionCount}>{g.count}</Text>
              </PressScale>
            ))}
          </Row>
        )}
      </View>
    </PressScale>
    </RNAnimated.View>
    </Animated.View>
  );
});

// Listenin altında üç noktalı "yazıyor" balonu.
function TypingBubble() {
  const styles = useStyles();
  return (
    <View style={styles.typing}>
      {[0, 1, 2].map((i) => (
        <TypingDot key={i} delay={i * 160} />
      ))}
    </View>
  );
}

function TypingDot({ delay }: { delay: number }) {
  const styles = useStyles();
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(delay, withRepeat(withSequence(withTiming(-3, { duration: 260 }), withTiming(0, { duration: 260 })), -1));
  }, [y, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[styles.typingDot, style]} />;
}

// Kendi mesajında durum: saat (gönderiliyor/kuyrukta), tek tik (gönderildi), çift tik (okundu), ünlem (hata).
function StatusMark({ status }: { status: SendStatus }) {
  const colors = useColors();
  const base = colors.textMuted;
  if (status === 'sending' || status === 'queued') {
    return <Icon name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={11} color={base} />;
  }
  if (status === 'failed') return <Icon name={{ ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' }} size={12} color={colors.danger} />;
  return (
    <Text accessibilityLabel={tx(status === 'read' ? 'Okundu' : 'Gönderildi')} style={{ fontSize: 11, fontFamily: fonts.bodyBold, color: status === 'read' ? colors.accentBright : base, opacity: status === 'read' ? 1 : 0.65 }}>
      {status === 'read' ? '✓✓' : '✓'}
    </Text>
  );
}

function ChatImage({ path }: { path: string }) {
  const colors = useColors();
  const url = useSignedUrl('chat', path);
  return (
    <View style={{ width: 240, maxWidth: '100%', aspectRatio: 1, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceHigh }}>
      {url ? <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="cover" transition={200} /> : <ActivityIndicator style={{ flex: 1 }} color={colors.textMuted} />}
    </View>
  );
}

// Paylaşılan antrenman: uygulamanın koyu kart diliyle (yüzey + ince kenar), okunur etiket ve düzenli istatistikler.
function WorkoutCard({ meta }: { meta: WorkoutMeta }) {
  const colors = useColors();
  const styles = useStyles();
  const minutes = plausibleMinutes(meta.minutes);
  const stats = [
    minutes != null && { label: 'Süre', value: tx('{0} dk', [minutes]) },
    { label: 'Set', value: `${meta.sets}` },
    // 10.000 kg üstü üç kutuya sığmıyor; ton olarak yazılır (profildeki hacim gibi).
    {
      label: 'Hacim',
      value:
        meta.volume >= 1000
          ? tx('{0} t', [(meta.volume / 1000).toLocaleString(locale(), { maximumFractionDigits: 1 })])
          : tx('{0} kg', [meta.volume.toLocaleString(locale())]),
    },
  ].filter(Boolean) as { label: string; value: string }[];
  const shown = meta.exercises.slice(0, 5);
  const more = meta.exercises.length - shown.length;
  return (
    <View style={styles.workout}>
      <Row gap={8}>
        <View style={styles.workoutIcon}>
          <Icon name={{ ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' }} size={14} color={colors.accentBright} />
        </View>
        <Text style={styles.workoutKicker}>Antrenman</Text>
      </Row>
      <Text raw numberOfLines={2} style={styles.workoutTitle}>
        {meta.title}
      </Text>
      <Row gap={spacing.xs}>
        {stats.map((st) => (
          <View key={st.label} style={styles.workoutStat}>
            <Text raw style={styles.workoutStatValue}>
              {st.value}
            </Text>
            <Text style={styles.workoutStatLabel}>{st.label}</Text>
          </View>
        ))}
      </Row>
      {shown.length > 0 && (
        <View style={styles.workoutList}>
          {shown.map((e, i) => (
            <Row key={`${e.name}-${i}`} style={[styles.workoutRow, i > 0 && styles.workoutRowLine]}>
              <Text raw numberOfLines={1} style={styles.workoutExercise}>
                {e.name}
              </Text>
              <Text raw style={styles.workoutBest}>
                {e.best}
              </Text>
            </Row>
          ))}
          {more > 0 && <Text style={styles.workoutMore}>{tx('+{0} hareket daha', [more])}</Text>}
        </View>
      )}
      {meta.prs.map((p) => (
        <Row key={p} gap={6} style={styles.workoutPr}>
          <Text raw style={{ fontSize: 13 }}>🏆</Text>
          <Text raw numberOfLines={1} style={styles.workoutPrText}>
            {p}
          </Text>
        </Row>
      ))}
    </View>
  );
}

function MacroPill({ label, value, color }: { label: string; value: number; color: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.pill}>
      <Text style={[styles.pillText, { color: readable(color, colors) }]}>{label === 'kcal' ? tx('{0} kcal', [value]) : `${tx(label)} ${value} g`}</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xl * 2 },
  // Alt sekme çubuğu gibi zeminden ayrık kapsül.
  composer: {
    paddingHorizontal: spacing.sm,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 6,
  },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.overlay,
  },
  pinnedText: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.border,
  },
  replyBar: { paddingLeft: spacing.sm, borderLeftWidth: 3, borderLeftColor: colors.accent },
  replyText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  attach: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Balonsuz mesaj satırı: solda avatar sütunu, sağda isim/saat ve düz yazı.
  msgRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 2, borderRadius: radius.sm },
  avatarCol: { width: 36 },
  msgBody: { flex: 1, minWidth: 0, gap: 4 },
  trailing: { alignSelf: 'flex-start' },
  // Antrenman ve ses gibi zengin içerik: yazının altında sade koyu kart.
  attachCard: { alignSelf: 'flex-start', maxWidth: 360, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.sm + 4 },
  input: {
    minHeight: 40,
    maxHeight: 120,
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
  },
  swipeIcon: {
    position: 'absolute',
    left: -36,
    top: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    padding: 4,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: spacing.sm, marginLeft: 46, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: colors.surfaceHigh },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textMuted },
  deletedText: { fontStyle: 'italic', color: colors.textMuted, fontSize: 14 },
  mention: { fontFamily: fonts.bodyBold },
  failed: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.danger },
  onlineDot: { position: 'absolute', right: -1, bottom: -1, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.success, borderWidth: 2 },
  headerTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.text, letterSpacing: 0.5 },
  headerSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  dateRow: { alignItems: 'center', marginTop: spacing.md },
  dateText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.overlay,
    overflow: 'hidden',
  },
  unreadRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  unreadLine: { flex: 1, height: 1, backgroundColor: colors.accent },
  unreadText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accentBright },
  toBottom: {
    position: 'absolute',
    right: spacing.md,
    bottom: 180,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toBottomText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  optionTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  group: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 12 },
  groupLine: { borderTopWidth: 1, borderTopColor: colors.border },
  groupHint: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  searchRow: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 4 },
  recording: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  league: { fontFamily: fonts.bodyBold, fontSize: 12 },
  username: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, flexShrink: 1 },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.text, flexShrink: 1 },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  quote: { borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: spacing.sm, gap: 4 },
  quoteUser: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accentBright },
  quoteText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  workout: { gap: 10, minWidth: 236, paddingTop: 2 },
  workoutIcon: { width: 24, height: 24, borderRadius: 8, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  workoutKicker: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accentBright },
  workoutTitle: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text },
  workoutStat: { flex: 1, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh, gap: 2 },
  workoutStatValue: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  workoutStatLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  workoutList: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10 },
  workoutRow: { justifyContent: 'space-between', gap: spacing.md, paddingVertical: 8 },
  workoutRowLine: { borderTopWidth: 1, borderTopColor: colors.border },
  workoutExercise: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text },
  workoutBest: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMuted },
  workoutMore: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, paddingBottom: 8 },
  workoutPr: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh },
  workoutPrText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 13, color: colors.gold },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: colors.surfaceHigh },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 11 },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  reactionMine: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  reactionCount: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.text },
  emojiBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  actionText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  attachGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg, paddingBottom: spacing.sm },
  attachTile: { width: '20%', alignItems: 'center', gap: spacing.xs },
  attachIcon: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  attachLock: { position: 'absolute', top: -6, right: 2, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 5, height: 16, borderRadius: 8, backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.borderStrong },
  attachLockText: { fontFamily: fonts.bodyBold, fontSize: 9, color: colors.text },
  attachLabel: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.text },
}));
