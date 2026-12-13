// Bildirimlerden gelen eski adresler. Koç DM'i (0038'de kaldırıldı) telefonda bekleyen eski bildirimlerde
// hâlâ '/dm/me' ve '/dm/<üye>' olarak durabilir; bunlar artık var olmayan ekrana gitmesin.
export function legacyRoute(route: string): string {
  const path = route.split('?')[0];
  if (path === '/dm/me' || path === '/dm') return '/chat/koca-sor';
  const member = /^\/dm\/([0-9a-f-]{36})$/i.exec(path);
  if (member) return `/coach/member/${member[1]}`;
  return route;
}

// Paket sayfasına belirli paketle gitmek için (Plus ve Max satışta olmasa da kartı gösterilir).
export type UpsellTier = 'pro' | 'plus' | 'max';
export function plansFor(tier?: UpsellTier | null) {
  return tier && tier !== 'pro' ? ({ pathname: '/plans', params: { tier } } as const) : ('/plans' as const);
}
