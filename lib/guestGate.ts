import { useEffect, useState } from 'react';

// Misafir hesap gerektiren bir şeye dokununca kayıt ekranına atılmaz: önce kısa bir pencere
// "Kullanmak için ücretsiz hesap oluştur" der, kişi isterse kayda geçer (components/AccountPrompt.tsx).
export type GateReason = 'macros' | 'workout' | 'account';

export const GATE_REASONS: Record<GateReason, string> = {
  macros: 'Makro hesaplamayı kullanmak için ücretsiz hesap oluştur.',
  workout: 'Antrenmanını kaydetmek için ücretsiz hesap oluştur.',
  account: 'Bu bölüm için ücretsiz hesap oluştur. 30 saniye sürer.',
};

let current: GateReason | null = null;
const listeners = new Set<(r: GateReason | null) => void>();

function emit(r: GateReason | null) {
  current = r;
  listeners.forEach((l) => l(r));
}

export function askAccount(reason: GateReason = 'account') {
  emit(reason);
}

export function closeAccountPrompt() {
  emit(null);
}

export function useAccountPrompt() {
  const [reason, setReason] = useState(current);
  useEffect(() => {
    listeners.add(setReason);
    return () => {
      listeners.delete(setReason);
    };
  }, []);
  return reason;
}
