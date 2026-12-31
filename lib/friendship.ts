// Arkadaşlık, hikaye ve gönderi için saf yardımcılar (sunucuya bağlanmaz, testi kolay).
// Arkadaşlık takip tablosunun üstünde durur: ikisi de birbirini eklediyse arkadaştırlar (bkz. 0070).

export type Relation = 'friends' | 'requested' | 'incoming' | 'none';

export function relationOf(isFollowing: boolean, followsMe: boolean): Relation {
  if (isFollowing && followsMe) return 'friends';
  if (isFollowing) return 'requested';
  if (followsMe) return 'incoming';
  return 'none';
}

// Profildeki ana düğmenin metni.
export const RELATION_LABEL: Record<Relation, string> = {
  friends: 'Arkadaşsınız',
  requested: 'İstek gönderildi',
  incoming: 'İsteği kabul et',
  none: 'Arkadaş ekle',
};

// Arkadaşlar: iki yönlü ekleme. İstekler: seni ekleyen ama senin eklemediğin. Gönderdiklerin: henüz geri eklemeyenler.
export function splitFriends<T extends { id: string }>(following: T[], followers: T[]) {
  const out = new Set(following.map((u) => u.id));
  const inc = new Set(followers.map((u) => u.id));
  return {
    friends: following.filter((u) => inc.has(u.id)),
    requests: followers.filter((u) => !out.has(u.id)),
    sent: following.filter((u) => !inc.has(u.id)),
  };
}

// "3 dk", "5 sa", "2 g" gibi kısa süre; hikaye ve gönderi başlığında.
export function shortAgo(iso: string, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'şimdi';
  if (mins < 60) return `${mins} dk`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} g`;
  return `${Math.floor(days / 7)} hf`;
}

export const MAX_VIDEO_SECONDS = 60;
export const MAX_FILE_MB = 50;
export const CAPTION_MAX = 300;
export const STORY_IMAGE_MS = 5000;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];

export type PickedMedia = { type?: string | null; mimeType?: string | null; fileSize?: number | null; duration?: number | null };

// Sunucunun kabul ettiği türe çevirir; uygun değilse hata metni döner.
export function checkMedia(a: PickedMedia): { kind: 'image' | 'video'; mime: string; ext: string } | { error: string } {
  const video = a.type === 'video' || (a.mimeType ?? '').startsWith('video/');
  if (a.fileSize && a.fileSize > MAX_FILE_MB * 1024 * 1024) return { error: `Dosya ${MAX_FILE_MB} MB sınırını aşıyor.` };
  if (video) {
    // expo-image-picker süreyi milisaniye verir.
    if (a.duration && a.duration > (MAX_VIDEO_SECONDS + 1) * 1000) return { error: `Video en fazla ${MAX_VIDEO_SECONDS} saniye olabilir.` };
    const mime = VIDEO_TYPES.includes(a.mimeType ?? '') ? a.mimeType! : 'video/mp4';
    return { kind: 'video', mime, ext: mime === 'video/quicktime' ? 'mov' : 'mp4' };
  }
  const mime = IMAGE_TYPES.includes(a.mimeType ?? '') ? a.mimeType! : 'image/jpeg';
  return { kind: 'image', mime, ext: mime.split('/')[1].replace('jpeg', 'jpg') };
}

// Hikaye ilerleme çubuğu: bu hikayeden önceki parçalar dolu, sonrakiler boş.
export function segmentFill(index: number, current: number, progress: number): number {
  if (index < current) return 1;
  if (index > current) return 0;
  return Math.min(1, Math.max(0, progress));
}
