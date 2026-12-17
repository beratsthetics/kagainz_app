// Topluluk kanalları: hangi kanal hangi grupta, kim okur, kim yazar.
// Sunucudaki karşılığı supabase/migrations/0037_community_channels.sql (can_read_room, can_write_room).
// Buradaki kurallar sadece ekranı şekillendirir; erişim her zaman sunucuda (RLS) zorunlu.
import { TIER_RANK, type Tier } from './tiers';

export type ChannelGroup = 'public' | 'pro' | 'max';

export type Channel = {
  id: string; // chat_rooms.id
  name: string; // ekranda gösterilen ad: büyük harfle başlar, başında # yok
  description: string;
  group: ChannelGroup;
  readTier: Tier;
  writeTier?: Tier; // boşsa readTier
  staffOnly?: boolean; // sadece koç ve moderatör yazar
  hideWhenLocked?: boolean; // okuyamayana listede hiç görünmez
};

export const CHANNELS: Channel[] = [
  { id: 'duyurular', name: 'Duyurular', description: 'Koçtan duyurular.', group: 'public', readTier: 'free', staffOnly: true },
  { id: 'genel', name: 'Genel', description: 'Gününü paylaş, sohbet et.', group: 'public', readTier: 'free' },
  { id: 'ogunler', name: 'Öğünler', description: 'Öğünlerini paylaş, fikir al.', group: 'public', readTier: 'free' },
  { id: 'antrenmanlar', name: 'Antrenmanlar', description: 'Antrenmanlar, rekorlar, form videoları.', group: 'public', readTier: 'free' },
  { id: 'koca-sor', name: 'Koça sor', description: 'Koça soru sor. Herkes okur, Pro ve üstü yazar.', group: 'public', readTier: 'free', writeTier: 'pro' },
  { id: 'pro', name: 'Pro salon', description: 'Program takip eden Pro üyeler.', group: 'pro', readTier: 'pro' },
  // Eski Plus Kulüp: mesajları korunsun diye duruyor, sadece okuyabilenlere görünür.
  { id: 'plus', name: 'Plus kulüp', description: 'Plus üyelerin eski odası.', group: 'pro', readTier: 'plus', hideWhenLocked: true },
  { id: 'max', name: 'Max salonu', description: 'Koçla canlı soru-cevap, Max üyelerle aynı odada.', group: 'max', readTier: 'max' },
];

export const GROUP_ORDER: ChannelGroup[] = ['public', 'pro', 'max'];
const GROUP_TIER: Record<ChannelGroup, Tier> = { public: 'free', pro: 'pro', max: 'max' };

export function channelById(id: string | undefined): Channel | undefined {
  return CHANNELS.find((c) => c.id === id);
}

// Sohbet ekranının başlığı: kanalın adı; bilinmeyen oda için ilk harfi büyük kimlik (Türkçe İ/ı ile).
export function channelTitle(id: string | undefined): string {
  const c = channelById(id);
  if (c) return c.name;
  const raw = (id ?? 'sohbet').replace(/-/g, ' ');
  return raw.charAt(0).toLocaleUpperCase('tr-TR') + raw.slice(1);
}

export function canReadChannel(c: Channel, tier: Tier, staff = false) {
  return staff || TIER_RANK[tier] >= TIER_RANK[c.readTier];
}

export function canWriteChannel(c: Channel, tier: Tier, staff = false) {
  if (staff) return true;
  if (c.staffOnly) return false;
  return TIER_RANK[tier] >= TIER_RANK[c.writeTier ?? c.readTier];
}

export type GroupState = 'open' | 'member' | 'locked';
export type ChannelSection = { group: ChannelGroup; state: GroupState; channels: Channel[] };

// Kanalları gruplara ayırır. Herkese açık grup hep "open"; Pro ve Max grupları üyeyse "member", değilse "locked".
export function channelSections(tier: Tier, staff = false, channels: Channel[] = CHANNELS): ChannelSection[] {
  return GROUP_ORDER.map((group) => {
    const list = channels.filter((c) => c.group === group && (!c.hideWhenLocked || canReadChannel(c, tier, staff)));
    const state: GroupState =
      group === 'public' ? 'open' : staff || TIER_RANK[tier] >= TIER_RANK[GROUP_TIER[group]] ? 'member' : 'locked';
    return { group, state, channels: list };
  }).filter((s) => s.channels.length > 0);
}

// Okunmamış rozeti: 0 ise gösterilmez, 99 üstü "99+".
export function unreadBadge(n: number | undefined): string | null {
  if (!n || n <= 0) return null;
  return n > 99 ? '99+' : String(n);
}

export type RoomPreview = {
  room_id: string;
  last_at: string | null;
  last_kind: string | null;
  last_body: string | null;
  last_user: string | null;
  pinned_body: string | null;
};

// Satırın ikinci satırı: "kaan: Bugün kimler bacak yapıyor?" ya da "elif bir öğün paylaştı".
// t: çeviri (ekranda tx verilir); varsayılan Türkçe metni {0} yerine koyarak döner.
type Translate = (text: string, vars?: readonly unknown[]) => string;
const fillTr: Translate = (text, vars) => text.replace(/\{(\d+)\}/g, (_, i) => String(vars?.[Number(i)] ?? ''));

export function previewLine(p: RoomPreview | undefined, t: Translate = fillTr): string | null {
  if (!p || !p.last_at) return null;
  const who = p.last_user ?? t('anonim');
  const shared: Record<string, string> = {
    meal: '{0} bir öğün paylaştı',
    workout: '{0} bir antrenman paylaştı',
    activity: '{0} bir aktivite paylaştı',
    photo: '{0} bir fotoğraf paylaştı',
  };
  const body = p.last_body?.trim();
  if (p.last_kind && shared[p.last_kind] && !body) return t(shared[p.last_kind], [who]);
  if (!body) return t('{0} bir mesaj gönderdi', [who]);
  return `${who}: ${body}`;
}

// Son mesajın zamanı: bugünse saat, dünse "dün", bu hafta içindeyse gün adı yerine tarih.
export function previewTime(iso: string | null, now: Date = new Date()): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days <= 0) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (days === 1) return 'dün';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
}
