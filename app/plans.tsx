import { track, useTrack } from '@/lib/analytics';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Text } from '@/components/T';

import {
  Body,
  Button,
  Card,
  GradientCard,
  Heading,
  Hero,
  Icon,
  Label,
  PressScale,
  Reveal,
  Row,
  Screen,
  Segmented,
  TierBadge,
} from '@/components/ui';
import { fonts, spacing, tierColors } from '@/constants/theme';
import { useEffect, useRef, useState, type ComponentRef } from 'react';

import { useAuth } from '@/lib/auth';
import { buy, purchasesEnabled, restore, storePrice, syncTier, trialDays, type StorePrice } from '@/lib/purchases';
import { supabase } from '@/lib/supabase';
import { billingPeriod, hasFeature, MAX_GROUPS, PRICES, TIER_INFO, YEARLY_MONTHS, type Feature, type Tier } from '@/lib/tiers';
import { LegalLinks } from '@/components/LegalLinks';
import { makeStyles, useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

const ALL_PLANS: Tier[] = ['free', 'pro', 'plus', 'max'];
const POPULAR: Tier = 'pro';

// Paket karşılaştırma tablosu: satır başına bir özellik, sütun başına bir paket.
const COMPARE: [string, Feature][] = [
  ['Makro hesaplama', 'macros'],
  ['Antrenman programı', 'training_programs'],
  ['Yemek planı', 'meal_plans'],
  ['Haftalık güncellenen kalori hedefi', 'adaptive_kcal'],
  ['Tüm hareket kütüphanesi', 'full_library'],
  ['Koça sor kanalında soru sorma', 'ask_coach'],
  ['Ayda bir check-in ve koç yorumu', 'checkin'],
  ['Ayda bir form check', 'form_check'],
  ['Önce / sonra karşılaştırması', 'before_after'],
  ['Koçun günlük görevleri', 'habits'],
];

const money = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 0 });

export default function PlansScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { tier, profile, session, refreshProfile } = useAuth();
  useTrack('plans');
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [busy, setBusy] = useState<Tier | 'restore' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [open, setOpen] = useState<Tier | null>(null);
  const [compare, setCompare] = useState(false);
  // Fiyatı belli olmayan paket satılamaz; mağaza incelemesinde eksik özellik sayılmasın diye gösterilmez.
  // Koçun elle verdiği paket fiyatsız olsa da üyeye kendi kartı görünür.
  // Onboarding'in sonunda açılan paywall: "Ücretsiz devam et" ile kapanır.
  // tier: Plus/Max kilidinden gelindiyse o paketin kartı da gösterilir (satışta değilse "çok yakında").
  const { from, tier: wanted } = useLocalSearchParams<{ from?: string; tier?: string }>();
  const PLANS = ALL_PLANS.filter((t) => t === 'free' || PRICES[t] != null || t === tier || t === wanted);
  const paywall = from === 'onboarding';
  // Kilitten (ör. "Max ile aç") gelindiyse telefonda o kart ekranın altında kalmasın: bir kez ona kaydırılır.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);
  function focusCard(t: Tier, y: number) {
    if (t !== wanted || t === 'pro' || t === 'plus' || scrolled.current) return;
    scrolled.current = true;
    setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true }), 350);
  }
  const [trials, setTrials] = useState<Partial<Record<Tier, number>>>({});
  // Mağazanın gerçek fiyatı (para birimi dahil); gelmezse kartta koddaki fiyat kalır.
  const [prices, setPrices] = useState<Partial<Record<Tier, StorePrice>>>({});
  useEffect(() => {
    if (!purchasesEnabled) return;
    let live = true;
    Promise.all((['pro', 'plus', 'max'] as const).map(async (t) => [t, await trialDays(t, billingPeriod(t, period))] as const)).then((list) => {
      if (live) setTrials(Object.fromEntries(list.filter(([, d]) => d != null)));
    });
    Promise.all((['pro', 'plus', 'max'] as const).map(async (t) => [t, await storePrice(t, billingPeriod(t, period))] as const)).then((list) => {
      if (live) setPrices(Object.fromEntries(list.filter(([, p]) => p != null)));
    });
    return () => {
      live = false;
    };
  }, [period]);
  const anyTrial = Object.values(trials).find((d) => d != null);

  // Paketi mağaza onayından sonra sunucu açar: önce uygulama sunucudan hemen yazdırmayı dener,
  // olmazsa RevenueCat webhook'u beklenir ve paket yarım dakika boyunca birkaç kez kontrol edilir.
  const userId = session?.user.id;
  async function serverTier(): Promise<string | null> {
    if (!userId) return null;
    const { data } = await supabase.from('profiles').select('tier').eq('id', userId).maybeSingle();
    return (data as { tier?: string } | null)?.tier ?? null;
  }
  async function run(target: Tier | 'restore') {
    if (busy) return;
    if (target !== 'restore') track('purchase');
    setBusy(target);
    setNotice(null);
    const before = profile?.tier ?? 'free';
    const err = target === 'restore' ? await restore() : await buy(target as Exclude<Tier, 'free'>, billingPeriod(target as Exclude<Tier, 'free'>, period));
    if (err === 'cancelled') return setBusy(null);
    if (err) {
      setBusy(null);
      return setNotice(tx(err));
    }
    setNotice(target === 'restore' ? tx('Satın almaların kontrol ediliyor…') : tx('Teşekkürler! Paketin açılıyor…'));
    await syncTier();
    let now = await serverTier();
    for (let i = 0; i < 8 && (now == null || now === before) && target !== 'restore'; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      now = await serverTier();
    }
    await refreshProfile();
    setBusy(null);
    const changed = now != null && now !== before;
    if (target === 'restore') setNotice(changed ? tx('Satın almaların geri yüklendi.') : tx('Geri yüklenecek aktif bir abonelik bulunamadı.'));
    else if (changed) setNotice(tx('Teşekkürler! Paketin açıldı.'));
    else setNotice(tx('Ödemen alındı ama paketin henüz açılmadı. Birkaç dakika sonra "Satın almaları geri yükle"ye dokun.'));
  }

  // Linkten doğrudan açılınca geri gidilecek sayfa yoktur; o zaman ana sayfaya dönülür.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen
      glow
      scrollRef={scrollRef}
      edges={['top', 'bottom']}
      header={
        <Row style={{ justifyContent: 'flex-end' }}>
          <PressScale accessibilityLabel="Kapat" onPress={close} style={styles.close}>
            <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={18} />
          </PressScale>
        </Row>
      }>
      <Reveal index={0}>
        <Hero lines={paywall ? ['Planın', 'hazır'] : ['Seviyeni', 'seç']} size={40} />
      </Reveal>
      <Reveal index={1}>
        <Body muted>
          {anyTrial
            ? tx('İlk {0} gün ücretsiz. Deneme bitmeden iptal edersen hiç ödeme yapmazsın.', [anyTrial])
            : purchasesEnabled
              ? 'İstediğin zaman iptal et.'
              : 'İstediğin zaman iptal et. Ödeme sistemi çok yakında aktif olacak.'}
        </Body>
      </Reveal>
      <Reveal index={1}>
        <Segmented
          options={[
            { value: 'month', label: 'Aylık' },
            { value: 'year', label: tx('Yıllık · 2 ay bedava') },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </Reveal>

      {(() => {
        // Ücretli paketler: ilk ikisi yan yana, üçüncüsü altta tam genişlikte. Ücretsiz paket paywall'da gösterilmez.
        const card = (t: Tier, i: number, compact: boolean) => {
          const current = t === tier;
          const perks = TIER_INFO[t].perks.slice(0, open === t ? undefined : compact ? 3 : 4);
          const body = (
            <>
              {/* Yan yana kartlar aynı hizada dursun: rozet satırı, başlık, açıklama ve fiyat her kartta aynı yükseklikte. */}
              <Row style={{ justifyContent: 'space-between', gap: 4, minHeight: 24 }}>
                <TierBadge tier={t} />
                {current && t === 'free' && <Label style={{ color: colors.success }}>Mevcut paketin</Label>}
                {t === POPULAR && !current && (
                  <Text numberOfLines={1} style={styles.popular}>
                    {tx('★ En popüler')}
                  </Text>
                )}
              </Row>
              <View style={{ gap: 2 }}>
                <Heading style={styles.planName}>{TIER_INFO[t].name}</Heading>
                <Body muted style={{ fontSize: 13 }} numberOfLines={1}>
                  {TIER_INFO[t].tagline}
                </Body>
              </View>
              {t !== 'free' && <Price monthly={PRICES[t]} store={prices[t]} period={billingPeriod(t, period)} monthlyOnly={period === 'year' && billingPeriod(t, period) === 'month'} compact={compact} assigned={current} />}
              {t === 'max' && !compact ? (
                <MaxFeatures />
              ) : (
              <View style={{ gap: 6, flexGrow: 1 }}>
                {perks.map((p) => (
                  <Row key={p} gap={6} style={{ alignItems: 'flex-start' }}>
                    <Icon
                      name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                      size={16}
                      color={t === 'free' ? colors.textMuted : tierColors[t][0]}
                    />
                    <Body style={{ flex: 1, fontSize: compact ? 13 : 14 }}>{p}</Body>
                  </Row>
                ))}
                {TIER_INFO[t].perks.length > perks.length && (
                  <PressScale onPress={() => setOpen(t)}>
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright }}>
                      {tx('+{0} özellik daha', [TIER_INFO[t].perks.length - perks.length])}
                    </Text>
                  </PressScale>
                )}
              </View>
              )}
              {/* Mevcut paketin kartında da aynı yerde bir düğme durur, kartların altı hizalı kalsın. */}
              {t !== 'free' && current && (
                <View style={{ marginTop: spacing.sm }}>
                  <Button title={tx('Paketin')} icon={{ ios: 'checkmark', android: 'check', web: 'check' }} disabled variant="outline" />
                </View>
              )}
              {t !== 'free' && !current && (
                <View style={{ marginTop: spacing.sm }}>
                  {purchasesEnabled && PRICES[t] != null ? (
                    <>
                      <Button
                        title={trials[t] ? tx('{0} gün ücretsiz', [trials[t]]) : compact ? tx('Seç') : tx('{0} paketine geç', [TIER_INFO[t].name])}
                        onPress={() => run(t)}
                        loading={busy === t}
                        disabled={!!busy}
                        variant={t === POPULAR || trials[t] ? 'primary' : 'outline'}
                      />
                      {trials[t] != null && PRICES[t] != null && (
                        <Body muted style={{ fontSize: 11.5, textAlign: 'center', marginTop: 4 }}>
                          {tx('Sonra {0} / {1}, otomatik yenilenir.', [
                            prices[t]?.price ?? `${money(billingPeriod(t, period) === 'year' ? PRICES[t]! * YEARLY_MONTHS : PRICES[t]!)} TL`,
                            billingPeriod(t, period) === 'year' ? tx('yıl') : tx('ay'),
                          ])}
                        </Body>
                      )}
                    </>
                  ) : (
                    <Button title={compact ? tx('Yakında') : tx('{0} paketine geç · çok yakında', [TIER_INFO[t].name])} disabled variant={t === POPULAR ? 'primary' : 'outline'} />
                  )}
                </View>
              )}
            </>
          );
          return (
            <Reveal key={t} index={2 + i} style={compact ? { flex: 1 } : undefined}>
              {t === 'free' ? (
                <Card>{body}</Card>
              ) : (
                <GradientCard vivid colors={tierColors[t]} style={compact ? { flex: 1 } : undefined} innerStyle={compact ? { flex: 1, padding: spacing.md - 2 } : undefined}>
                  {body}
                </GradientCard>
              )}
            </Reveal>
          );
        };
        const paid = PLANS.filter((t) => t !== 'free');
        return (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' }}>
              {paid.slice(0, 2).map((t, i) => (
                <View key={t} style={{ flex: 1 }}>
                  {card(t, i, true)}
                </View>
              ))}
            </View>
            {paid.slice(2).map((t, i) => (
              <View key={t} onLayout={(e) => focusCard(t, e.nativeEvent.layout.y)}>
                {card(t, 2 + i, false)}
              </View>
            ))}
            {paywall ? (
              <Button title={tx('Ücretsiz devam et')} variant="ghost" onPress={close} />
            ) : (
              card('free', 4, false)
            )}
          </>
        );
      })()}

      <Reveal index={6}>
        <Card>
          <PressScale onPress={() => setCompare((c) => !c)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
            <Label>Paketleri karşılaştır</Label>
            <Icon name={compare ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={16} color={colors.textMuted} />
          </PressScale>
          {compare && (
          <>
          <Row>
            <View style={{ flex: 1 }} />
            {ALL_PLANS.map((t) => (
              <Text key={t} numberOfLines={1} adjustsFontSizeToFit style={[styles.col, { fontFamily: fonts.bodyBold, color: t === 'free' ? colors.textMuted : tierColors[t][0] }]}>
                {TIER_INFO[t].name}
              </Text>
            ))}
          </Row>
          {COMPARE.map(([label, f]) => (
            <Row key={f} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
              <Body style={{ flex: 1, fontSize: 13 }}>{label}</Body>
              {ALL_PLANS.map((t) => (
                <View key={t} style={styles.col}>
                  {hasFeature(t, f) ? (
                    <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={16} color={t === 'free' ? colors.text : tierColors[t][0]} />
                  ) : (
                    <Text raw style={{ color: colors.textDim }}>–</Text>
                  )}
                </View>
              ))}
            </Row>
          ))}
          </>
          )}
        </Card>
      </Reveal>

      {notice && <Body raw muted style={{ textAlign: 'center' }}>{notice}</Body>}
      {purchasesEnabled && (
        <Button title={tx('Satın almaları geri yükle')} variant="ghost" onPress={() => run('restore')} loading={busy === 'restore'} disabled={!!busy} />
      )}
      <LegalLinks />
    </Screen>
  );
}

// Max kartı: uygulamanın tüm özellikleri dört grupta. Her grubun başında ikonlu başlık,
// gruplar arasında ince çizgi; uzun liste kalabalık değil düzenli görünsün.
const GROUP_ICONS = {
  coach: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  training: { ios: 'dumbbell.fill', android: 'fitness_center', web: 'fitness_center' },
  nutrition: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  community: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
} as const;
function MaxFeatures() {
  const colors = useColors();
  const gold = tierColors.max[0];
  return (
    <View style={{ flexGrow: 1, marginTop: 2 }}>
      {MAX_GROUPS.map((g, i) => (
        <View
          key={g.key}
          style={{ gap: 7, paddingVertical: spacing.sm + 2, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: `${gold}2E`, paddingTop: i === 0 ? 0 : spacing.sm + 2 }}>
          <Row gap={8} style={{ alignItems: 'center' }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: `${gold}24` }}>
              <Icon name={GROUP_ICONS[g.key]} size={15} color={gold} />
            </View>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: gold }}>{g.title}</Text>
          </Row>
          {g.items.map((item) => (
            <Row key={item} gap={8} style={{ alignItems: 'flex-start', paddingLeft: 4 }}>
              <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={15} color={gold} />
              <Body style={{ flex: 1, fontSize: 14, color: colors.text }}>{item}</Body>
            </Row>
          ))}
        </View>
      ))}
    </View>
  );
}

// Fiyat satırı: yıllıkta aylık karşılığı ve yıllık toplam gösterilir. Fiyatı olmayan kartta da aynı
// yükseklikte durur, yan yana kartların özellik listeleri aynı yerden başlar.
const PRICE_HEIGHT = 40;
function Price({ monthly, store, period, compact, assigned, monthlyOnly }: { monthly: number | null; store?: StorePrice; period: 'month' | 'year'; compact?: boolean; assigned?: boolean; monthlyOnly?: boolean }) {
  const colors = useColors();
  // Fiyatsız paket: üyeye elle verildiyse "Sana tanımlı", kilitten gelindiyse henüz satışta değil.
  if (monthly == null)
    return (
      <View style={{ minHeight: PRICE_HEIGHT, justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMuted }}>{assigned ? 'Sana tanımlı paket' : 'Fiyatı çok yakında'}</Text>
      </View>
    );
  const yearly = monthly * YEARLY_MONTHS;
  // Mağaza fiyatı varsa ekranda o yazar (kullanıcı tam olarak bunu öder); yoksa koddaki TL fiyatı.
  // Mağaza yıllık paketin aylık karşılığını vermezse yıllık fiyat "/ ay" diye yazılmasın: koddaki aylık karşılık gösterilir.
  const perMonth =
    store && (period === 'month' || store.perMonth) ? (period === 'year' ? store.perMonth! : store.price) : `${money(period === 'year' ? yearly / 12 : monthly)} TL`;
  const perYear = store ? store.price : `${money(yearly)} TL`;
  return (
    <View style={{ minHeight: PRICE_HEIGHT, justifyContent: 'center' }}>
      <Row gap={6} style={{ alignItems: 'baseline' }}>
        <Text raw style={{ fontFamily: fonts.display, fontSize: compact ? 26 : 30, lineHeight: (compact ? 26 : 30) * 1.3, color: colors.text }}>
          {perMonth}
        </Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>/ ay</Text>
      </Row>
      {period === 'year' && (
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>
          {/* Yan yana dar kartta tek satır kalsın, "yerine" alt satıra kaymasın. */}
          {compact || store ? tx('Yılda {0}', [perYear]) : tx('Yılda {0}, {1} TL yerine', [perYear, money(monthly * 12)])}
        </Text>
      )}
      {/* Yıllık seçiliyken yalnız aylık olan paket: diğer kartlar gibi iki satır, aynı yükseklik. */}
      {monthlyOnly && <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>Yalnız aylık, koçun haftası sınırlı</Text>}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popular: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.accentBright },
  col: { width: 54, alignItems: 'center', textAlign: 'center', fontSize: 12 },
  planName: { fontSize: 24, lineHeight: 30 },
}));
