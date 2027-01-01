import { track, useTrack } from '@/lib/analytics';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';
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
import { fonts, radius, readable, spacing, tierColors } from '@/constants/theme';
import { useEffect, useState } from 'react';

import { useAuth } from '@/lib/auth';
import { buy, purchasesEnabled, restore, storePrice, syncTier, trialDays, type StorePrice } from '@/lib/purchases';
import { supabase } from '@/lib/supabase';
import { billingPeriod, hasFeature, MAX_GROUPS, PRICES, TIER_INFO, TIER_RANK, YEARLY_MONTHS, type Feature, type Tier } from '@/lib/tiers';
import { LegalLinks } from '@/components/LegalLinks';
import { makeStyles, useColors } from '@/lib/theme';
import { locale, tx } from '@/lib/i18n';

// Tarayıcıda mağaza ödemesi yok (RevenueCat yalnız iOS ve Android'de): paketler gösterilir, satın alma telefona bırakılır.
const onWeb = Platform.OS === 'web';
const ALL_PLANS: Tier[] = ['free', 'pro', 'plus', 'max'];
const POPULAR: Tier = 'pro';
type Paid = Exclude<Tier, 'free'>;
const PAID: Paid[] = ['pro', 'plus', 'max'];

// Paket karşılaştırma tablosu: satır başına bir özellik, sütun başına bir paket.
// Sağdaki değer bir özellik ya da (sunucu kuralı olup özellik listesinde olmayanlarda) en düşük paket.
const COMPARE: [string, Feature | Tier][] = [
  ['Makro hesaplama', 'macros'],
  ['Antrenman programı', 'training_programs'],
  ['Yemek planı', 'meal_plans'],
  ['Haftalık güncellenen kalori hedefi', 'adaptive_kcal'],
  ['Tüm hareket kütüphanesi', 'full_library'],
  ['Sınırsız barkod tarama', 'unlimited_scans'],
  ['Tüm antrenman geçmişi', 'full_history'],
  ['Sınırsız düello', 'pro'],
  ['Pro kanalı', 'pro_chat'],
  ['Plus kanalı', 'plus_chat'],
  ['Ayda 1 lig kalkanı', 'plus'],
  ['Koça sor kanalında soru sorma', 'ask_coach'],
  ['Ayda bir check-in ve koç yorumu', 'checkin'],
  ['Ayda bir form check', 'form_check'],
  ['Önce / sonra karşılaştırması', 'before_after'],
  ['Koçun günlük görevleri', 'habits'],
];

const unlocks = (tier: Tier, f: Feature | Tier) => (f in TIER_RANK ? TIER_RANK[tier] >= TIER_RANK[f as Tier] : hasFeature(tier, f as Feature));

// Açık temada açık sarı ve turkuaz okunmuyor: yazı ve tiklerde paketin koyu tonu kullanılır.
function useTierInk() {
  const colors = useColors();
  return (t: Tier) => readable(tierColors[t][0], colors);
}

const money = (n: number) => n.toLocaleString(locale(), { maximumFractionDigits: 0 });

export default function PlansScreen() {
  const colors = useColors();
  const styles = useStyles();
  const ink = useTierInk();
  const { tier, profile, session, refreshProfile } = useAuth();
  useTrack('plans');
  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [busy, setBusy] = useState<Tier | 'restore' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  // Fiyatı belli olmayan paket satılamaz; mağaza incelemesinde eksik özellik sayılmasın diye gösterilmez.
  // Koçun elle verdiği paket fiyatsız olsa da üyeye kendi kartı görünür.
  // Onboarding'in sonunda açılan paywall: "Ücretsiz devam et" ile kapanır.
  // tier: Plus/Max kilidinden gelindiyse o paketin kartı da gösterilir (satışta değilse "çok yakında").
  const { from, tier: wanted } = useLocalSearchParams<{ from?: string; tier?: string }>();
  const paid = PAID.filter((t) => PRICES[t] != null || t === tier || t === wanted);
  const paywall = from === 'onboarding';
  // Açılışta seçili paket: kilitten gelindiyse o, değilse üyenin bir üstü.
  const next = PAID.find((t) => TIER_RANK[t] > TIER_RANK[tier]) ?? 'max';
  const [choice, setChoice] = useState<Paid | null>(null);
  const selected: Paid = choice ?? paid.find((t) => t === wanted) ?? (paid.includes(next) ? next : paid[0]);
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

  const current = selected === tier;
  const t = selected;
  const price = PRICES[t];
  const billed = billingPeriod(t, period);
  const total = prices[t]?.price ?? (price != null ? `${money(billed === 'year' ? price * YEARLY_MONTHS : price)} TL` : null);
  const canBuy = purchasesEnabled && price != null;

  // Satın alma düğmesi ekranın altında sabit: hangi paket seçiliyse onu alır.
  const footer = (
    <>
      {notice && <Body raw muted style={{ textAlign: 'center', fontSize: 13 }}>{notice}</Body>}
      {current ? (
        <Button title={tx('Paketin')} icon={{ ios: 'checkmark', android: 'check', web: 'check' }} disabled variant="outline" />
      ) : canBuy ? (
        <Button
          title={trials[t] ? tx('{0} gün ücretsiz', [trials[t]]) : tx('{0} paketine geç', [TIER_INFO[t].name])}
          onPress={() => run(t)}
          loading={busy === t}
          disabled={!!busy}
        />
      ) : onWeb ? (
        <Button title={tx('{0} paketi telefondaki uygulamada', [TIER_INFO[t].name])} disabled />
      ) : (
        <Button title={tx('{0} paketine geç · çok yakında', [TIER_INFO[t].name])} disabled />
      )}
      {!current && total != null && (
        <Body muted raw style={{ fontSize: 12, textAlign: 'center' }}>
          {trials[t]
            ? tx('Sonra {0} / {1}, otomatik yenilenir.', [total, billed === 'year' ? tx('yıl') : tx('ay')])
            : tx('{0} / {1}. İstediğin zaman iptal et.', [total, billed === 'year' ? tx('yıl') : tx('ay')])}
        </Body>
      )}
      {paywall && <Button title={tx('Ücretsiz devam et')} variant="ghost" onPress={close} />}
    </>
  );

  return (
    <Screen
      glow
      edges={['top', 'bottom']}
      footer={footer}
      header={
        <Row style={{ justifyContent: 'flex-end' }}>
          <PressScale accessibilityLabel="Kapat" onPress={close} style={styles.close}>
            <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={18} />
          </PressScale>
        </Row>
      }>
      <Reveal index={0}>
        <Hero lines={paywall ? ['Planın', 'hazır'] : ['Paketini', 'seç']} size={40} />
      </Reveal>
      <Body muted>
        {anyTrial
          ? tx('İlk {0} gün ücretsiz. Deneme bitmeden iptal edersen hiç ödeme yapmazsın.', [anyTrial])
          : purchasesEnabled
            ? 'İstediğin zaman iptal et.'
            : onWeb
              ? 'Web’de satın alma yok. Paketler telefondaki uygulamadan, App Store ya da Google Play ile alınır.'
              : 'Ödeme sistemi çok yakında aktif olacak.'}
      </Body>
      <Segmented
        options={[
          { value: 'month', label: 'Aylık' },
          { value: 'year', label: tx('Yıllık · 2 ay bedava') },
        ]}
        value={period}
        onChange={setPeriod}
      />

      {/* Üç paket yan yana yalnız adı ve fiyatıyla; içeriği seçilenin altında tam genişlikte. */}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {paid.map((p) => {
          const on = p === selected;
          const monthly = PRICES[p];
          const per = billingPeriod(p, period);
          const shown =
            prices[p] && (per === 'month' || prices[p]!.perMonth)
              ? per === 'year'
                ? prices[p]!.perMonth!
                : prices[p]!.price
              : monthly != null
                ? `${money(per === 'year' ? (monthly * YEARLY_MONTHS) / 12 : monthly)} TL`
                : null;
          return (
            <PressScale
              key={p}
              flex
              onPress={() => setChoice(p)}
              style={[styles.tile, on && { borderColor: ink(p), backgroundColor: `${tierColors[p][1]}26` }]}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: ink(p) }}>{TIER_INFO[p].name}</Text>
              <Text raw numberOfLines={1} adjustsFontSizeToFit style={styles.tilePrice}>
                {shown ?? '—'}
              </Text>
              <Text numberOfLines={1} style={styles.tileSub}>
                {shown == null ? 'çok yakında' : period === 'year' && per === 'month' ? 'yalnız aylık' : '/ ay'}
              </Text>
              {p === tier ? <Text style={styles.tileTag}>Paketin</Text> : p === POPULAR ? <Text style={styles.tileTag}>★ En popüler</Text> : <Text style={styles.tileTag}> </Text>}
            </PressScale>
          );
        })}
      </View>

      <GradientCard vivid colors={tierColors[t]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Heading style={styles.planName}>{TIER_INFO[t].name}</Heading>
          <TierBadge tier={t} />
        </Row>
        <Body muted style={{ fontSize: 13 }}>{TIER_INFO[t].tagline}</Body>
        {period === 'year' && billed === 'year' && price != null && !prices[t] && (
          <Body muted raw style={{ fontSize: 13 }}>
            {tx('Yılda {0}, {1} TL yerine', [`${money(price * YEARLY_MONTHS)} TL`, money(price * 12)])}
          </Body>
        )}
        {period === 'year' && billed === 'month' && <Body muted style={{ fontSize: 13 }}>Yalnız aylık, koçun haftası sınırlı</Body>}
        {t === 'max' ? (
          <MaxFeatures />
        ) : (
          <View style={{ gap: 8 }}>
            {TIER_INFO[t].perks.map((perk) => (
              <Row key={perk} gap={8} style={{ alignItems: 'flex-start' }}>
                <Icon name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={18} color={ink(t)} />
                <Body style={{ flex: 1, fontSize: 14 }}>{perk}</Body>
              </Row>
            ))}
          </View>
        )}
      </GradientCard>

      <Card>
        <PressScale onPress={() => setCompare((c) => !c)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
          <Label>Paketleri karşılaştır</Label>
          <Icon name={compare ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} size={16} color={colors.textMuted} />
        </PressScale>
        {compare && (
          <>
            <Row>
              <View style={{ flex: 1 }} />
              {ALL_PLANS.map((p) => (
                <Text key={p} numberOfLines={1} adjustsFontSizeToFit style={[styles.col, { fontFamily: fonts.bodyBold, color: p === 'free' ? colors.textMuted : ink(p) }]}>
                  {TIER_INFO[p].name}
                </Text>
              ))}
            </Row>
            {COMPARE.map(([label, f]) => (
              <Row key={f} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Body style={{ flex: 1, fontSize: 13 }}>{label}</Body>
                {ALL_PLANS.map((p) => (
                  <View key={p} style={styles.col}>
                    {unlocks(p, f) ? (
                      <Icon name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={16} color={p === 'free' ? colors.text : ink(p)} />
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
  const gold = useTierInk()('max');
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
  tile: { alignItems: 'center', gap: 2, paddingVertical: spacing.md, paddingHorizontal: 4, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface },
  tilePrice: { fontFamily: fonts.display, fontSize: 24, lineHeight: 32, color: colors.text },
  tileSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  tileTag: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.accentBright },
}));
