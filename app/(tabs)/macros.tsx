import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { Text } from '@/components/T';
import { ProfileButton } from '@/components/ProfileButton';

import { MacroBar, MacroLine, WaterTracker } from '@/components/bits';
import { FoodSheet } from '@/components/FoodSheet';
import {
  Body,
  Button,
  Card,
  Chip,
  Heading,
  Icon,
  IconBox,
  Input,
  Label,
  Mono,
  PressScale,
  Reveal,
  Ring,
  Row,
  Screen,
  ScreenHeader,
  Segmented,
  Sheet,
  Stat,
  type IconName,
} from '@/components/ui';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { MEAL_ORDER, MEALS, mealForNow, totalOf, useDaily, type LogEntry, type MealSlot } from '@/lib/daily';
import { dayKey, daysAgo, readItem } from '@/lib/store';
import { searchLocal, type FoodResult } from '@/lib/foodsearch';
import { parseMeal, sumMacros } from '@/lib/macros';
import { makeStyles, useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { locale, tx } from '@/lib/i18n';
import { useAdaptiveTarget, type Proposal } from '@/lib/adaptive';
import { remainingOf, suggestFoods } from '@/lib/suggest';

const QUICK = ['2 yumurta', '100g yulaf', '150g tavuk göğsü', '200g pilav', '1 muz', '1 ölçek whey', '1 kase mercimek çorbası', '1 lahmacun'];

// Makro hesaplama ücretsiz ama hesap gerektiriyor.
export default function MacrosScreen() {
  const { session, loading } = useAuth();
  if (loading) return <Screen>{null}</Screen>;
  return session ? <MacroCalculator /> : <MacrosLocked />;
}

function MacrosLocked() {
  const colors = useColors();
  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader eyebrow="Ücretsiz" title="Beslenme" right={<ProfileButton />} />
      </Reveal>
      <Reveal index={1}>
        <Card glow>
          <Row gap={spacing.lg}>
            <Ring value={0.68} size={104} stroke={10}>
              <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={26} />
            </Ring>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Heading>Önce hesabını oluştur</Heading>
              <Body muted style={{ fontSize: 14 }}>
                30 saniyede ücretsiz kayıt ol, yediklerinin makrolarını anında gör.
              </Body>
            </View>
          </Row>
          <Row gap={spacing.sm}>
            <Stat label="Protein" value="— g" color={colors.protein} />
            <Stat label="Karbonhidrat" value="— g" color={colors.carb} />
            <Stat label="Yağ" value="— g" color={colors.fat} />
          </Row>
          <Button title="Ücretsiz kayıt ol" arrow onPress={() => router.push('/auth?reason=macros')} />
        </Card>
      </Reveal>
      <Reveal index={2}>
        <Body muted style={{ textAlign: 'center', fontSize: 13 }}>
          Google, e-posta ya da telefonla saniyeler içinde kayıt ol.
        </Body>
      </Reveal>
    </Screen>
  );
}

const MEAL_OPTIONS = MEAL_ORDER.map((m) => ({ value: m, label: MEALS[m].label }));

function MacroCalculator() {
  const colors = useColors();
  const styles = useStyles();
  const { tier } = useAuth();
  const [text, setText] = useState('');
  const [composerFocused, setComposerFocused] = useState(false);
  // Ana sayfadaki "Sıradaki" kartı hangi öğün için açtıysa o seçili gelir.
  const params = useLocalSearchParams<{ meal?: MealSlot }>();
  const [meal, setMeal] = useState<MealSlot>(params.meal ?? mealForNow());
  useEffect(() => {
    if (params.meal) setMeal(params.meal);
  }, [params.meal]);
  const [shelf, setShelf] = useState<'ideas' | 'recent' | 'favorites' | 'meals'>('ideas');
  const [saving, setSaving] = useState<MealSlot | null>(null);
  const [picked, setPicked] = useState<FoodResult | null>(null);
  const { entries, totals: dayTotals, goals, add, remove, favorites, recent, isFavorite, toggleFavorite, myMeals, saveMeal, removeMeal, addMeal } = useDaily();
  const over = Math.round(dayTotals.kcal - goals.kcal);
  const adaptive = useAdaptiveTarget();
  const lines = useMemo(() => parseMeal(text), [text]);
  const total = useMemo(() => sumMacros(lines), [lines]);
  const known = lines.filter((l) => l.food);
  // Yazılan son parça için veritabanından öneriler: dokununca gramıyla eklenir.
  const fragment = text.split(/\n|,(?!\d)|\+|\bve\b/i).pop()?.trim() ?? '';
  const query = fragment.replace(/^[\d.,]+\s*(g|gr|gram|ml|kg|adet)?\s*/i, '');
  const suggestions = useMemo(() => (query.length >= 2 ? searchLocal(query, 4) : []), [query]);
  const ideas = useMemo(() => suggestFoods(remainingOf(goals, dayTotals), 3, meal), [goals, dayTotals, meal]);
  // Öneri yoksa (kalan kalori az) sekme kendiliğinden "Son yenenler"e düşer.
  const tab = shelf === 'ideas' && ideas.length === 0 ? 'recent' : shelf;
  const shelfItems = tab === 'recent' ? recent : tab === 'favorites' ? favorites : [];

  const [kcalOpen, setKcalOpen] = useState(false);
  const [yesterday, setYesterday] = useState<LogEntry[]>([]);
  useEffect(() => {
    readItem<LogEntry[]>(`log:${dayKey(daysAgo(1))}`, []).then(setYesterday);
  }, []);

  // Dünün bütün kayıtlarını aynı öğünlerine bugüne ekler.
  function copyYesterday() {
    yesterday.forEach((e) => add(e.text, e.macros, { meal: e.meal, source: e.source }));
    setYesterday([]);
  }

  function addQuick(q: string) {
    setText((t) => (t.trim() ? `${t.trim().replace(/,$/, '')}, ${q}` : q));
  }

  return (
    <Screen>
      <Reveal index={0}>
        <ScreenHeader
          title="Beslenme"
          right={
            <Row gap={spacing.sm}>
              <PressScale onPress={() => router.push('/goals')} style={styles.goalBtn}>
                <Icon name={{ ios: 'target', android: 'my_location', web: 'my_location' }} size={16} color={colors.accentBright} />
                <Text style={styles.goalBtnText}>Hedef</Text>
              </PressScale>
              <ProfileButton />
            </Row>
          }
        />
      </Reveal>

      {adaptive.proposal && (
        <Reveal index={1}>
          <TargetUpdate {...adaptive} proposal={adaptive.proposal} />
        </Reveal>
      )}

      {/* Günün özeti */}
      <Reveal index={1}>
        <Card glow>
          <Row gap={spacing.lg}>
            {/* Hedef aşılınca uyarı rengi yok: bir günlük fazla haftalık ortalamada kaybolur. */}
            <Ring value={dayTotals.kcal / goals.kcal} size={96} stroke={9} color={colors.accent}>
              <Text style={styles.ringKcal}>{over > 0 ? `+${Math.round(over).toLocaleString(locale())}` : Math.max(0, Math.round(goals.kcal - dayTotals.kcal)).toLocaleString(locale())}</Text>
              <Label>{over > 0 ? 'hedefin üstü' : 'kaldı'}</Label>
            </Ring>
            <View style={{ flex: 1, gap: spacing.sm }}>
              <MacroBar label="Protein" value={dayTotals.protein} goal={goals.protein} color={colors.protein} />
              <MacroBar label="Karbonhidrat" value={dayTotals.carb} goal={goals.carb} color={colors.carb} />
              <MacroBar label="Yağ" value={dayTotals.fat} goal={goals.fat} color={colors.fat} />
            </View>
          </Row>
          {over > 0 && (
            <Body muted style={{ fontSize: 13 }}>
              Bir gün fazla olması sorun değil. Önemli olan haftalık ortalaman.
            </Body>
          )}
          {/* "Hedef" ne demek: kullanıcılar sordu, kartın altında kısa açıklama */}
          <PressScale onPress={() => router.push('/goals')} style={styles.goalInfo}>
            <Icon name={{ ios: 'info.circle', android: 'info', web: 'info' }} size={16} color={colors.textMuted} />
            <Text style={styles.goalInfoText}>
              {tx('Günlük hedefin {0} kcal ve {1} g protein. Boyuna, kilona ve amacına göre hesaplanır; dokunup değiştirebilirsin.', [Math.round(goals.kcal).toLocaleString(locale()), goals.protein])}
            </Text>
            <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} color={colors.textDim} />
          </PressScale>
        </Card>
      </Reveal>

      <Reveal index={3}>
        <Segmented options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
      </Reveal>

      {/* Tek giriş kutusu: yazınca hem hesaplar hem veritabanında arar; yanında barkod */}
      <Reveal index={4}>
        <View style={[styles.composer, composerFocused && styles.composerFocused]}>
          <Row gap={spacing.sm}>
            <IconBox name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} color={colors.accentBright} bg={colors.accentSoft} size={30} />
            <Text style={styles.composerTitle}>Ne yedin?</Text>
          </Row>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={tx('ör. 3 yumurta, 1 dilim ekmek')}
            placeholderTextColor={colors.textDim}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            style={styles.composerInput}
          />
          <Row style={styles.composerFoot}>
            <Text style={styles.composerHint} numberOfLines={2}>
              Miktarı yazarsan daha doğru hesaplarım: 200 g, 2 adet, 1 kase
            </Text>
            <PressScale accessibilityLabel="Barkod okut" onPress={() => router.push({ pathname: '/food/scan', params: { meal } })} style={styles.scanBtn}>
              <Icon name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }} size={16} color={colors.text} />
              <Text style={styles.scanText}>Barkod</Text>
            </PressScale>
          </Row>
        </View>
      </Reveal>

      {text.trim().length === 0 ? (
        <Reveal index={5}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {yesterday.length > 0 && <Chip label={tx('Dünü kopyala ({0})', [yesterday.length])} onPress={copyYesterday} />}
            <Chip label="Sadece kalori" onPress={() => setKcalOpen(true)} />
            {QUICK.map((q) => (
              <Chip key={q} label={`+ ${tx(q)}`} onPress={() => addQuick(tx(q))} />
            ))}
          </ScrollView>
        </Reveal>
      ) : (
        <View style={{ gap: spacing.xs }}>
          {suggestions.map((f) => (
            <PressScale key={f.id} onPress={() => setPicked(f)} style={styles.suggestion}>
              <Icon name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={15} color={colors.textMuted} />
              <Text style={styles.suggestionName} numberOfLines={1}>
                {f.name}
              </Text>
              <Mono style={{ fontSize: 12, color: colors.textMuted }}>{tx('{0} kcal/100g', [f.per100g.kcal])}</Mono>
              <Icon name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }} size={20} color={colors.accentBright} />
            </PressScale>
          ))}
          {query.length >= 3 && (
            <PressScale onPress={() => router.push({ pathname: '/food/search', params: { q: query, meal } })}>
              <Text style={[styles.link, { paddingVertical: 4 }]}>{tx('Paketli ürünlerde "{0}" ara →', [query])}</Text>
            </PressScale>
          )}
        </View>
      )}

      {text.trim().length > 0 && (
        <Reveal index={0}>
          <Card>
            <Row gap={spacing.lg}>
              <Ring value={total.kcal / goals.kcal} size={92} stroke={9}>
                <Text style={styles.ringKcal}>{total.kcal}</Text>
                <Label>kcal</Label>
              </Ring>
              <View style={{ flex: 1, gap: spacing.sm }}>
                <Heading style={{ fontSize: 20 }}>{tx('{0} için', [tx(MEALS[meal].label)])}</Heading>
                <Body muted style={{ fontSize: 13 }}>
                  {known.length
                    ? tx('{0} yiyecek · günlük hedefin %{1}\'i', [known.length, Math.round((total.kcal / goals.kcal) * 100)])
                    : 'Tanıdığım bir yiyecek yaz ya da Ara ile seç'}
                </Body>
                <View style={styles.split}>
                  <View style={{ flex: total.protein * 4 || 0.001, backgroundColor: colors.protein }} />
                  <View style={{ flex: total.carb * 4 || 0.001, backgroundColor: colors.carb }} />
                  <View style={{ flex: total.fat * 9 || 0.001, backgroundColor: colors.fat }} />
                </View>
              </View>
            </Row>
            {lines.map((l, i) => (
              <Row key={`${l.input}-${i}`} style={styles.line}>
                {l.food ? (
                  <>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineName}>{l.food.name}</Text>
                      <MacroLine p={l.macros.protein} c={l.macros.carb} f={l.macros.fat} />
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Mono>{tx('{0} kcal', [l.macros.kcal])}</Mono>
                      <Mono style={{ color: colors.textDim, fontSize: 12 }}>{Math.round(l.grams)} g</Mono>
                    </View>
                  </>
                ) : (
                  <>
                    <Icon name={{ ios: 'questionmark.circle', android: 'help', web: 'help' }} size={16} color={colors.danger} />
                    <Body style={{ flex: 1 }}>{l.input}</Body>
                    <PressScale onPress={() => router.push({ pathname: '/food/search', params: { q: l.input, meal } })}>
                      <Text style={[styles.link, { color: colors.danger }]}>Ara →</Text>
                    </PressScale>
                  </>
                )}
              </Row>
            ))}
            <Button
              title="Günlüğe ekle"
              icon={{ ios: 'plus', android: 'add', web: 'add' }}
              onPress={() => {
                add(text.trim(), total, { meal, source: 'text' });
                setText('');
              }}
              disabled={!known.length}
            />
          </Card>
        </Reveal>
      )}

      {/* Favoriler ve son yenenler: tek dokunuşla tekrar ekle */}
      {(ideas.length > 0 || recent.length > 0 || favorites.length > 0 || myMeals.length > 0) && (
        <Reveal index={6}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={spacing.sm}>
                {ideas.length > 0 && <Chip label="Öneri" active={tab === 'ideas'} onPress={() => setShelf('ideas')} />}
                <Chip label="Son yenenler" active={tab === 'recent'} onPress={() => setShelf('recent')} />
                <Chip
                  label={tx('Favoriler{0}', [favorites.length ? ` · ${favorites.length}` : ''])}
                  active={tab === 'favorites'}
                  onPress={() => setShelf('favorites')}
                />
                <Chip label="Öğünlerim" active={tab === 'meals'} onPress={() => setShelf('meals')} />
              </Row>
            </Row>
            {tab === 'ideas' ? (
              <>
                <Body muted style={{ fontSize: 13 }}>
                  {tx('{0} g protein ve {1} kcal kaldı. Şunlardan biri işini görür:', [Math.round(Math.max(0, goals.protein - dayTotals.protein)), Math.round(Math.max(0, goals.kcal - dayTotals.kcal)).toLocaleString(locale())])}
                </Body>
                {ideas.map((i) => (
                  <View key={i.food.key} style={styles.shelfRow}>
                    <Row gap={spacing.md}>
                      <Body numberOfLines={1} style={styles.itemName}>
                        {`${i.label} ${tx(i.food.name)}`}
                      </Body>
                      <Text style={styles.itemKcal}>{tx('{0} kcal', [i.macros.kcal])}</Text>
                      <PressScale accessibilityLabel="Ekle" onPress={() => add(`${i.label} ${i.food.name}`, i.macros, { meal, source: 'search' })} style={styles.addBtn}>
                        <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.primaryText} />
                      </PressScale>
                    </Row>
                    <MacroLine p={i.macros.protein} c={i.macros.carb} f={i.macros.fat} />
                  </View>
                ))}
              </>
            ) : tab === 'meals' ? (
              myMeals.length === 0 ? (
                <Body muted style={{ fontSize: 13 }}>
                  Günlükte iki ya da daha fazla yiyeceği olan bir öğünün altındaki "Öğünü kaydet"e dokun, burada tek dokunuşla eklensin.
                </Body>
              ) : (
                myMeals.slice(0, 8).map((m) => {
                  const t = totalOf(m.items);
                  return (
                    <View key={m.id} style={styles.shelfRow}>
                      <Row gap={spacing.md}>
                        <PressScale accessibilityLabel="Sil" onPress={() => removeMeal(m.id)} style={{ padding: 4 }}>
                          <Icon name={{ ios: 'xmark', android: 'close', web: 'close' }} size={14} color={colors.textDim} />
                        </PressScale>
                        <Body numberOfLines={1} style={styles.itemName}>
                          {m.name}
                        </Body>
                        <Text style={styles.itemKcal}>{tx('{0} kcal', [t.kcal])}</Text>
                        <PressScale accessibilityLabel="Ekle" onPress={() => addMeal(m, meal)} style={styles.addBtn}>
                          <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.primaryText} />
                        </PressScale>
                      </Row>
                      <MacroLine p={t.protein} c={t.carb} f={t.fat} />
                    </View>
                  );
                })
              )
            ) : shelfItems.length === 0 ? (
              <Body muted style={{ fontSize: 13 }}>
                Günlükteki bir öğünün yanındaki yıldıza dokun, burada dursun.
              </Body>
            ) : (
              shelfItems.slice(0, 6).map((s) => (
                <View key={s.id} style={styles.shelfRow}>
                  <Row gap={spacing.md}>
                    <Body numberOfLines={1} style={styles.itemName}>
                      {s.text}
                    </Body>
                    <Text style={styles.itemKcal}>{tx('{0} kcal', [s.macros.kcal])}</Text>
                    <PressScale accessibilityLabel="Ekle" onPress={() => add(s.text, s.macros, { meal, source: 'favorite' })} style={styles.addBtn}>
                      <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={16} color={colors.primaryText} />
                    </PressScale>
                  </Row>
                  <MacroLine p={s.macros.protein} c={s.macros.carb} f={s.macros.fat} />
                </View>
              ))
            )}
          </Card>
        </Reveal>
      )}

      {/* Öğün başlıklarına göre günlük */}
      <Reveal index={7}>
        <View style={{ gap: spacing.sm }}>
          {MEAL_ORDER.map((slot) => {
            const items = entries.filter((e) => (e.meal ?? 'snack') === slot);
            const t = totalOf(items);
            return (
              <Card key={slot} style={{ gap: spacing.sm }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={spacing.sm}>
                    <IconBox name={MEALS[slot].icon as IconName} color={colors.accentBright} bg={colors.accentSoft} size={32} />
                    <Heading style={{ fontSize: 18 }}>{MEALS[slot].label}</Heading>
                  </Row>
                  <Row gap={spacing.sm}>
                    <Mono style={{ color: items.length ? colors.text : colors.textDim }}>{tx('{0} kcal', [t.kcal])}</Mono>
                    <PressScale accessibilityLabel="Ekle"
                      onPress={() => {
                        setMeal(slot);
                        router.push({ pathname: '/food/search', params: { meal: slot } });
                      }}
                      style={styles.slotAdd}>
                      <Icon name={{ ios: 'plus', android: 'add', web: 'add' }} size={14} />
                    </PressScale>
                  </Row>
                </Row>
                {items.map((e) => (
                  <View key={e.id} style={styles.entry}>
                    <Row gap={spacing.md}>
                      <Body numberOfLines={1} style={styles.itemName}>
                        {e.text}
                      </Body>
                      <Text style={styles.itemKcal}>{tx('{0} kcal', [e.macros.kcal])}</Text>
                      <PressScale accessibilityLabel="Favorilere ekle" onPress={() => toggleFavorite(e.text, e.macros)}>
                        <Icon
                          name={isFavorite(e.text) ? { ios: 'star.fill', android: 'star', web: 'star' } : { ios: 'star', android: 'star_outline', web: 'star_outline' }}
                          size={18}
                          color={isFavorite(e.text) ? colors.fat : colors.textDim}
                        />
                      </PressScale>
                      <PressScale accessibilityLabel="Kaldır" onPress={() => remove(e.id)}>
                        <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={18} color={colors.textDim} />
                      </PressScale>
                    </Row>
                    <MacroLine p={e.macros.protein} c={e.macros.carb} f={e.macros.fat} />
                  </View>
                ))}
                {items.length >= 2 && (
                  <PressScale onPress={() => setSaving(slot)} style={{ alignSelf: 'flex-start' }}>
                    <Text style={styles.link}>Öğünü kaydet</Text>
                  </PressScale>
                )}
              </Card>
            );
          })}
        </View>
      </Reveal>
      <SaveMealSheet
        slot={saving}
        onClose={() => setSaving(null)}
        onSave={(name) => {
          if (!saving) return;
          saveMeal(
            name,
            entries.filter((e) => (e.meal ?? 'snack') === saving).map((e) => ({ id: e.id, text: e.text, macros: e.macros })),
          );
          setSaving(null);
          setShelf('meals');
        }}
      />

      <Reveal index={8}>
        <Card>
          <WaterTracker />
        </Card>
      </Reveal>

      <Reveal index={9}>
        <PressScale onPress={() => router.push('/meal-plan')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <IconBox name={{ ios: 'list.bullet.rectangle.fill', android: 'menu_book', web: 'menu_book' }} color={colors.accentBright} bg={colors.accentSoft} />
            <View style={{ flex: 1 }}>
              <Heading style={{ fontSize: 18 }}>Haftalık yemek planı</Heading>
              <Body muted style={{ fontSize: 13 }}>
                Hedefine göre menü ve alışveriş listesi.
              </Body>
            </View>
            {hasFeature(tier, 'meal_plans') ? (
              <Icon name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={18} color={colors.textMuted} />
            ) : (
              <Icon name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={16} color={colors.textMuted} />
            )}
          </Card>
        </PressScale>
      </Reveal>
      <FoodSheet food={picked} meal={meal} source="search" onClose={() => setPicked(null)} onAdded={() => setText('')} />
      <KcalSheet visible={kcalOpen} onClose={() => setKcalOpen(false)} onAdd={(kcal, name) => add(name || tx('{0} kcal', [kcal]), { kcal, protein: 0, carb: 0, fat: 0 }, { meal })} />
    </Screen>
  );
}

const MEAL_NAME: Record<MealSlot, string> = { breakfast: 'Kahvaltım', lunch: 'Öğle yemeğim', dinner: 'Akşam yemeğim', snack: 'Ara öğünüm' };

function SaveMealSheet({ slot, onClose, onSave }: { slot: MealSlot | null; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (slot) setName(tx(MEAL_NAME[slot]));
  }, [slot]);
  return (
    <Sheet visible={slot != null} onClose={onClose} title="Öğünü kaydet">
      <Body muted style={{ fontSize: 14 }}>
        Bu öğündeki yiyecekler tek isim altında kaydedilir. Sonra tek dokunuşla hepsini eklersin.
      </Body>
      <Input value={name} onChangeText={setName} placeholder="ör. Antrenman sonrası" maxLength={40} />
      <Button title="Kaydet" disabled={!name.trim()} onPress={() => onSave(name.trim())} />
    </Sheet>
  );
}

// Haftalık hedef güncellemesi: son 2 haftanın kalorisi ve kilo trendinden yeni hedef önerisi.
function TargetUpdate({ proposal, apply, skip }: { proposal: Proposal; apply: () => void; skip: () => void }) {
  const colors = useColors();
  const n = (v: number) => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
  const change =
    Math.abs(proposal.rate) < 0.1
      ? tx('kilon sabit kaldı')
      : tx(proposal.rate < 0 ? 'haftada {0} kg verdin' : 'haftada {0} kg aldın', [n(Math.abs(proposal.rate))]);
  return (
    <Card style={{ borderColor: colors.accent }}>
      <Row gap={spacing.sm}>
        <Icon name={{ ios: 'arrow.triangle.2.circlepath', android: 'autorenew', web: 'autorenew' }} size={18} color={colors.accentBright} />
        <Heading style={{ fontSize: 18, flex: 1 }}>Haftalık hedef güncellemesi</Heading>
      </Row>
      <Body muted style={{ fontSize: 14 }}>
        {tx('Son 2 haftada günde ortalama {0} kcal yedin ve {1}.', [n(proposal.avgKcal), change])}
      </Body>
      <Text raw style={{ fontFamily: fonts.mono, fontSize: 20, color: colors.text }}>
        {`${n(proposal.from)} → ${n(proposal.to)} kcal`}
      </Text>
      <Row gap={spacing.sm}>
        <View style={{ flex: 1 }}>
          <Button title="Güncelle" onPress={apply} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Bu hafta değil" variant="outline" onPress={skip} />
        </View>
      </Row>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  ringKcal: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.text },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  goalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
  },
  goalInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  goalInfoText: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 17, color: colors.textMuted },
  goalBtnText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright },
  tool: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toolText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.text },
  split: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 4, marginTop: spacing.xs },
  line: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  lineName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text, marginBottom: 4 },
  shelfRow: { gap: 2, paddingVertical: spacing.xs },
  itemName: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.text },
  itemKcal: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composer: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  composerFocused: { borderColor: colors.accent },
  composerTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.text },
  composerInput: {
    minHeight: 56,
    paddingVertical: spacing.xs,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : null),
  },
  composerFoot: {
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composerHint: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scanText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.text },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionName: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.text },
  slotAdd: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entry: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 },
}));

// Sadece kalori girerek hızlı ekleme: makrosu bilinmeyen bir yemek için (ör. dışarıda yenen bir tabak).
function KcalSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (kcal: number, name: string) => void }) {
  const [kcal, setKcal] = useState('');
  const [name, setName] = useState('');
  const value = Math.round(Number(kcal.replace(',', '.')));
  const valid = value > 0 && value <= 5000;
  return (
    <Sheet visible={visible} onClose={onClose} title="Sadece kalori ekle">
      <Input value={kcal} onChangeText={setKcal} keyboardType="number-pad" placeholder="Kalori, ör. 450" accessibilityLabel={tx('Kalori')} />
      <Input value={name} onChangeText={setName} placeholder="Ne yedin? (isteğe bağlı)" />
      <Button
        title="Ekle"
        disabled={!valid}
        onPress={() => {
          onAdd(value, name.trim());
          setKcal('');
          setName('');
          onClose();
        }}
      />
    </Sheet>
  );
}
