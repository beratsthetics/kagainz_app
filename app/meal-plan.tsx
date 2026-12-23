import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { MacroLine } from '@/components/bits';
import { Emoji } from '@/components/Emoji';
import { MealPicture, WeekTable } from '@/components/nutrition/WeekTable';
import {
  Body,
  Button,
  Card,
  Chip,
  Heading,
  Icon,
  Label,
  LockedCard,
  Mono,
  PressScale,
  Reveal,
  Row,
  Screen,
  Segmented,
} from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { weekId } from '@/lib/challenges';
import { MEALS, useDaily } from '@/lib/daily';
import { foodArt, mealArt } from '@/lib/foodArt';
import { generateDay, shoppingList } from '@/lib/mealplan';
import { WEEKDAYS } from '@/lib/program';
import { useStored } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { tablePlan, todayIndex, type WeekTable as WeekTableData } from '@/lib/weekTable';
import { locale, tx } from '@/lib/i18n';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

const FRESH_SEEDS = [1, 2, 3, 4, 5, 6, 7];

export default function MealPlanScreen() {
  const colors = useColors();
  const { tier } = useAuth();
  const { goals, hasCustomGoals, add } = useDaily();
  const week = weekId().id;
  const [seeds, setSeeds] = useStored<{ week: string; seeds: number[] }>('mealplan', { week, seeds: FRESH_SEEDS });
  const todayIdx = todayIndex();
  const [day, setDay] = useState(todayIdx);
  // Bu oturumda günlüğe eklenen öğünler (gün-öğün): ikinci dokunuş aynı öğünü iki kez eklemesin.
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<'table' | 'menu' | 'list'>('table');
  const [listDays, setListDays] = useState(7);
  const base = Number(week.replace('-W', ''));
  const daySeeds = seeds.week === week ? seeds.seeds : FRESH_SEEDS;
  const plan = useMemo(() => daySeeds.map((s, i) => generateDay(goals, base + s * 31 + i)), [daySeeds, goals, base]);
  // Alışveriş listesi bugünden başlar ("Bugün" = bugünün menüsü, "3 gün" = bugün ve sonraki 2 gün).
  // Üye kendi tablosunu yazdıysa liste ondan çıkar; isterse hazır menününkine geçer.
  const [table] = useStored<WeekTableData>('week-meals', {});
  const [pickedSource, setSource] = useState<'table' | 'menu' | null>(null);
  const hasTable = Object.keys(table).length > 0;
  const source = hasTable ? (pickedSource ?? 'table') : 'menu';
  const { list, unknown } = useMemo(() => {
    const own = source === 'table' ? tablePlan(table) : null;
    const days = Array.from({ length: listDays }, (_, k) => (todayIdx + k) % 7);
    return { list: shoppingList(days.map((d) => (own ? own.days : plan)[d])), unknown: own ? [...new Set(days.flatMap((d) => own.unknown[d]))] : [] };
  }, [source, table, plan, listDays, todayIdx]);
  const current = plan[day];

  if (!hasFeature(tier, 'meal_plans')) {
    return (
      <Screen>
        <Body muted>Haftanın her günü için öğünlerini kendin yaz ya da hedefine göre hazır menüyü kullan. Alışveriş listen kendiliğinden çıkar.</Body>
        <LockedCard
          tier="pro"
          title="Haftalık öğün tablosu"
          body="Pro ile kendi haftalık tablonu yaz, alışveriş listen hazır olsun."
          preview={[['Kahvaltı', '520 kcal'], ['Öğle', '680 kcal'], ['Akşam', '610 kcal']]}
          onPress={() => router.push('/plans')}
        />
      </Screen>
    );
  }

  function regenerate() {
    const next = [...daySeeds];
    next[day] = next[day] + 7;
    setSeeds({ week, seeds: next });
    setAdded((prev) => new Set([...prev].filter((k) => !k.startsWith(`${day}-`))));
  }

  return (
    <Screen>
      <Reveal index={0}>
        <Segmented
          options={[
            { value: 'table', label: 'Tablom' },
            { value: 'menu', label: 'Hazır menü' },
            { value: 'list', label: 'Alışveriş' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </Reveal>

      {tab === 'table' && <WeekTable plan={plan} />}

      {tab === 'menu' && !hasCustomGoals && (
        <PressScale onPress={() => router.push('/goals')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Icon name={{ ios: 'target', android: 'my_location', web: 'my_location' }} size={20} color={colors.accentBright} />
            <Body style={{ flex: 1, fontSize: 14 }}>Plan varsayılan hedefe göre. Kendi hedefini hesapla →</Body>
          </Card>
        </PressScale>
      )}

      {tab === 'menu' && (
        <>
          {/* Yedi gün telefonda tek satıra sığsın, kaydırma gerekmesin. */}
          <Row gap={6}>
            {ORDER.map((wd, i) => (
              <Chip key={wd} fill label={WEEKDAYS[wd].short} active={i === day} onPress={() => setDay(i)} />
            ))}
          </Row>

          <Card glow>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>{WEEKDAYS[ORDER[day]].day}</Label>
              <PressScale onPress={regenerate}>
                <Row gap={8}>
                  <Icon name={{ ios: 'arrow.triangle.2.circlepath', android: 'refresh', web: 'refresh' }} size={14} color={colors.accentBright} />
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.accentBright }}>Yenile</Text>
                </Row>
              </PressScale>
            </Row>
            <Text style={{ fontFamily: fonts.display, fontSize: 40, color: colors.text }}>
              {current.totals.kcal.toLocaleString(locale())}
              <Text style={{ fontSize: 16, color: colors.textMuted }}>{` ${tx('/ {0} kcal', [goals.kcal.toLocaleString(locale())])}`}</Text>
            </Text>
            <MacroLine p={current.totals.protein} c={current.totals.carb} f={current.totals.fat} />
          </Card>

          {current.meals.map((m) => (
            <Card key={m.slot}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={spacing.sm}>
                  <MealPicture art={mealArt(m.items.map((i) => i.label).join(', '))} size={40} />
                  <Heading style={{ fontSize: 18 }}>{MEALS[m.slot].label}</Heading>
                </Row>
                <Mono>{tx('{0} kcal', [m.macros.kcal])}</Mono>
              </Row>
              {m.items.map((it) => (
                <Row key={it.key} gap={spacing.sm}>
                  <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textDim }} />
                  <Body style={{ fontSize: 14 }}>{it.label}</Body>
                </Row>
              ))}
              {/* Makrolar ve "Günlüğe ekle" ayrı satırda: telefonda yan yana sığmayıp kesiliyordu. */}
              <MacroLine p={m.macros.protein} c={m.macros.carb} f={m.macros.fat} />
              {added.has(`${day}-${m.slot}`) ? (
                <Text style={{ alignSelf: 'flex-end', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.success }}>Günlüğe eklendi ✓</Text>
              ) : (
                <Button
                  title="Günlüğe ekle"
                  variant="outline"
                  icon={{ ios: 'plus', android: 'add', web: 'add' }}
                  onPress={() => {
                    add(m.items.map((i) => i.label).join(', '), m.macros, { meal: m.slot, source: 'plan' });
                    setAdded((prev) => new Set(prev).add(`${day}-${m.slot}`));
                  }}
                />
              )}
            </Card>
          ))}

        </>
      )}

      {tab === 'list' && (
        <>
          {hasTable && (
            <Row gap={spacing.sm}>
              <Chip label="Tablomdan" active={source === 'table'} onPress={() => setSource('table')} />
              <Chip label="Hazır menüden" active={source === 'menu'} onPress={() => setSource('menu')} />
            </Row>
          )}
          <Row gap={spacing.sm}>
            {[1, 3, 7].map((n) => (
              <Chip key={n} label={n === 1 ? 'Bugün' : tx('{0} gün', [n])} active={listDays === n} onPress={() => setListDays(n)} />
            ))}
          </Row>
          <Card>
            {list.length + unknown.length === 0 && <Body muted>Bu günler için tablonda öğün yok.</Body>}
            {[...list, ...unknown.map((name) => ({ key: name, name, amount: '' }))].map((i, idx, all) => (
              <Row key={i.key} style={{ justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: idx === all.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                <Row gap={spacing.sm} style={{ flexShrink: 1 }}>
                  <Emoji char={foodArt(i.key)} size={26} />
                  <Body style={{ fontSize: 15, flexShrink: 1 }}>{i.name}</Body>
                </Row>
                <Mono>{i.amount}</Mono>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
