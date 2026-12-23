import { useEffect, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';

// İlk giriş turu: beş küçük görev. Ekran kararır, yalnız sıradaki tuş aydınlık kalır ve üye ona dokunarak ilerler.
// Dokunuş gerçek tuşun işini yapar, bu yüzden tur bitince üye uygulamayı bir kez kullanmış olur.
export type TourStop = 'macros' | 'training' | 'progress' | 'community' | 'profile';

export const TOUR: { stop: TourStop; title: string; body: string }[] = [
  { stop: 'macros', title: 'Beslenme’ye dokun', body: 'Yediğini yaz, kalan kalorini gör.' },
  { stop: 'training', title: 'Antrenman’a dokun', body: 'Programını aç, setlerini işaretle.' },
  { stop: 'progress', title: 'İlerleme’ye dokun', body: 'Kilonu ve rekorlarını takip et.' },
  { stop: 'community', title: 'Topluluk’a dokun', body: 'Sohbet et, ligindeki yerini gör.' },
  { stop: 'profile', title: 'Profil’e dokun', body: 'Fotoğrafını ekle, rekorlarını göster.' },
];

const NEW_DAYS = 7;
export function isNewMember(createdAt: string | null | undefined, now = Date.now()) {
  return !!createdAt && now - new Date(createdAt).getTime() < NEW_DAYS * 86400000;
}

// Alt çubuktaki tuşlar kendilerini buraya yazar; tur yerlerini ölçer ve aynı işi çalıştırır.
type Node = ComponentRef<typeof View>;
const targets = new Map<string, { node: Node; press: () => void }>();

export function tourTarget(name: string, press: () => void) {
  return (node: Node | null) => {
    if (node) targets.set(name, { node, press });
    else targets.delete(name);
  };
}

export function pressTarget(name: TourStop) {
  targets.get(name)?.press();
}

export type Rect = { x: number; y: number; width: number; height: number };

export function measureTarget(name: TourStop): Promise<Rect | null> {
  return new Promise((resolve) => {
    const node = targets.get(name)?.node;
    if (!node) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve(width > 0 ? { x, y, width, height } : null));
  });
}

// Ayarlar'daki "Kısa turu göster" satırı turu yeniden açar.
let asked = false;
const listeners = new Set<(v: boolean) => void>();

export function askTour(open = true) {
  asked = open;
  listeners.forEach((l) => l(open));
}

export function useTourAsked() {
  const [value, setValue] = useState(asked);
  useEffect(() => {
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
