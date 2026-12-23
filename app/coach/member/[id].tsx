import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { ProgramDaysEditor } from '@/components/ProgramEditor';
import { Avatar, Body, Button, Card, EmptyState, Input, Label, Mono, PressScale, Reveal, Row, Screen, Segmented, SkeletonList, TierBadge } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { DEFAULT_PROGRAM, type Program } from '@/lib/program';
import { type Intake } from '@/lib/programGen';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { hasFeature, higherTier, TIER_INFO, type Tier } from '@/lib/tiers';
import { useHabits } from '@/lib/habits';
import { locale, tx } from '@/lib/i18n';
import { userError } from '@/lib/userError';

// store_tier / coach_tier 0045 ile geldi; çalıştırılmadıysa yoktur.
type Member = {
  id: string;
  username: string | null;
  tier: Tier;
  store_tier?: Tier;
  coach_tier?: Tier;
  role: string | null;
  created_at: string;
  avatar_url?: string | null;
};

export default function CoachMember() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isCoach } = useAuth();
  const [member, setMember] = useState<Member | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [hasAssigned, setHasAssigned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Üye bulunamadı (silinmiş hesap, yanlış link) ya da yüklenemedi: iskelet sonsuza kadar dönmesin.
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isCoach || !isSupabaseConfigured || !id) return;
    // Mağaza ve koç paketi yalnız koça döner (0062); fonksiyon kurulmadıysa tablodan okunur.
    supabase.rpc('coach_profile', { p_user: id }).then(async ({ data }) => {
      const row = (data as Member[] | null)?.[0] ?? (await supabase.from('profiles').select('*').eq('id', id).maybeSingle()).data;
      if (row) setMember(row as Member);
      else setMissing(true);
    });
    supabase
      .from('assigned_programs')
      .select('program')
      .eq('user_id', id)
      .maybeSingle()
      .then(({ data }) => {
        setHasAssigned(Boolean(data));
        setProgram(structuredClone((data?.program as Program | undefined) ?? DEFAULT_PROGRAM));
      });
  }, [id, isCoach]);

  async function setTier(tier: Tier) {
    if (!member) return;
    const { data, error } = await supabase.rpc('set_member_tier', { target: member.id, new_tier: tier });
    if (error) return setNotice(userError(error.message));
    // Geçerli paket, mağaza paketi ile koçun verdiğinden yüksek olanı.
    const effective = (data as Tier | null) ?? (member.store_tier ? higherTier(member.store_tier, tier) : tier);
    setMember({ ...member, tier: effective, coach_tier: tier });
    setNotice(
      effective === tier
        ? tx('Paket {0} yapıldı.', [TIER_INFO[tier].name])
        : tx('Senin verdiğin paket {0} yapıldı. Mağaza aboneliği daha yüksek olduğu için {1} geçerli.', [TIER_INFO[tier].name, TIER_INFO[effective].name]),
    );
  }

  async function save() {
    if (!program || !member) return;
    const clean: Program = { ...program, days: [...program.days].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)) };
    const { error } = await supabase
      .from('assigned_programs')
      .upsert({ user_id: member.id, program: clean, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) return setNotice(userError(error.message));
    setHasAssigned(true);
    setNotice('Program kaydedildi. Üye uygulamayı açınca görecek.');
  }

  async function unassign() {
    if (!member) return;
    const { error } = await supabase.from('assigned_programs').delete().eq('user_id', member.id);
    if (error) return setNotice(userError(error.message));
    setHasAssigned(false);
    setProgram(structuredClone(DEFAULT_PROGRAM));
    setNotice('Atanan program kaldırıldı.');
  }

  if (!isCoach || missing) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon={{ ios: 'person.crop.circle.badge.questionmark', android: 'person_off', web: 'person_off' }}
          title={isCoach ? 'Üye bulunamadı' : 'Sadece koçlar'}
          body={isCoach ? 'Hesap silinmiş ya da link hatalı olabilir.' : 'Bu panel koç hesaplarına açık.'}
        />
      </Screen>
    );
  }

  if (!member || !program) {
    return (
      <Screen edges={[]}>
        <SkeletonList variant="detail" />
      </Screen>
    );
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: member.username ? `@${member.username}`.toLocaleUpperCase('en-US') : tx('ÜYE') }} />
      <Reveal index={0}>
        <Card>
          <Row gap={spacing.md}>
            <Avatar name={member.username} path={member.avatar_url} size={56} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>@{member.username}</Text>
              <Mono style={{ fontSize: 12, color: colors.textMuted }}>{tx('Üye: {0}', [new Date(member.created_at).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })])}</Mono>
            </View>
            <TierBadge tier={member.tier} />
          </Row>
        </Card>
      </Reveal>

      <Reveal index={1}>
        <Card>
          <Label>Paket</Label>
          <Body muted style={{ fontSize: 13 }}>
            Buradan elle paket verebilirsin. Mağazadan aldığı paket daha yüksekse o geçerli olur.
          </Body>
          <Segmented
            options={(['free', 'pro', 'plus', 'max'] as Tier[]).map((t) => ({ value: t, label: TIER_INFO[t].name }))}
            value={member.coach_tier ?? member.tier}
            onChange={setTier}
          />
          {member.store_tier && member.store_tier !== 'free' ? (
            <Body muted style={{ fontSize: 13 }}>
              {tx('Mağaza aboneliği: {0}. Geçerli paket: {1}.', [TIER_INFO[member.store_tier].name, TIER_INFO[member.tier].name])}
            </Body>
          ) : null}
        </Card>
      </Reveal>

      <Reveal index={2}>
        <NutritionEditor memberId={member.id} />
      </Reveal>

      <Reveal index={2} style={{ gap: spacing.md }}>
        <IntakeCard memberId={member.id} />
        <HabitsEditor memberId={member.id} tier={member.tier} />
      </Reveal>

      {notice && (
        <PressScale onPress={() => setNotice(null)}>
          <Card style={{ borderColor: colors.accent }}>
            <Body style={{ fontSize: 14 }}>{notice}</Body>
          </Card>
        </PressScale>
      )}

      <Reveal index={2}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Label>{hasAssigned ? 'Atanmış program' : 'Program ata (örnekten başla)'}</Label>
          {hasAssigned && (
            <PressScale onPress={unassign}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>Kaldır</Text>
            </PressScale>
          )}
        </Row>
        <Card style={{ marginTop: spacing.sm }}>
          <Label>Program adı</Label>
          <Input value={program.name} onChangeText={(name) => setProgram({ ...program, name })} />
          <Label>Koç notu</Label>
          <Input value={program.note ?? ''} onChangeText={(note) => setProgram({ ...program, note })} placeholder="ör. Her hafta 2,5 kg ekle" multiline />
        </Card>
      </Reveal>

      <ProgramDaysEditor program={program} onChange={setProgram} />
      <Button title="Programı kaydet" arrow onPress={save} />
    </Screen>
  );
}

// Koçun atadığı günlük makro hedefi; üyenin kendi hesapladığı hedefin yerine geçer (0008).
// Günlük alışkanlıklar (Max): koç görev ekler ya da kaldırır, son 7 günde kaç gün yapıldığını görür.
// Üyenin kişiye özel program sihirbazında girdiği bilgiler (0032).
function IntakeCard({ memberId }: { memberId: string }) {
  const [intake, setIntake] = useState<Intake | null>(null);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('program_intakes')
      .select('data')
      .eq('user_id', memberId)
      .maybeSingle()
      .then(({ data }) => setIntake((data?.data as Intake | undefined) ?? null));
  }, [memberId]);
  if (!intake) return null;
  const ms = intake.measurements ?? {};
  const rows: [string, string][] = [
    ['Boy', `${intake.heightCm} cm`],
    ['Kilo', `${intake.weightKg} kg`],
    ['Yağ oranı', intake.fatPct != null ? `%${intake.fatPct}` : '-'],
    ['Bel', ms.waist ? `${ms.waist} cm` : '-'],
    ['Göğüs', ms.chest ? `${ms.chest} cm` : '-'],
    ['Kol', ms.arm ? `${ms.arm} cm` : '-'],
    ['Kalça', ms.hip ? `${ms.hip} cm` : '-'],
    ['Eksik bölgeler', intake.weak?.length ? intake.weak.map((g) => tx(g)).join(', ') : '-'],
  ];
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Program bilgileri</Label>
        <Mono style={{ fontSize: 12 }}>{new Date(intake.updatedAt).toLocaleDateString(locale())}</Mono>
      </Row>
      {rows.map(([k, v]) => (
        <Row key={k} style={{ justifyContent: 'space-between' }}>
          <Body muted style={{ fontSize: 14 }}>{k}</Body>
          <Mono style={{ fontSize: 13 }}>{v}</Mono>
        </Row>
      ))}
    </Card>
  );
}

function HabitsEditor({ memberId, tier }: { memberId: string; tier: Tier }) {
  const colors = useColors();
  const { habits, weekCount, reload } = useHabits(memberId);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function add() {
    const t = title.trim();
    if (!t) return;
    const { error: err } = await supabase.from('habits').insert({ user_id: memberId, title: t });
    if (err) return setError(userError(err.message));
    setError(null);
    setTitle('');
    reload();
  }

  async function remove(id: string) {
    await supabase.from('habits').delete().eq('id', id);
    reload();
  }

  return (
    <Card>
      <Label>Günlük alışkanlıklar</Label>
      {!hasFeature(tier, 'habits') && (
        <Body muted style={{ fontSize: 13 }}>
          Üye bu görevleri Max pakete geçince görür.
        </Body>
      )}
      {habits?.map((h) => (
        <Row key={h.id} style={{ justifyContent: 'space-between' }}>
          <Text raw style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.text }}>
            {h.title}
          </Text>
          <Mono style={{ color: colors.textMuted, fontSize: 12 }}>{tx('{0}/7 gün', [weekCount(h.id)])}</Mono>
          <PressScale onPress={() => remove(h.id)} style={{ paddingLeft: spacing.sm }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>Kaldır</Text>
          </PressScale>
        </Row>
      ))}
      <Input value={title} onChangeText={setTitle} placeholder="ör. 10 bin adım, 3 litre su" maxLength={60} />
      {error && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>{error}</Text>}
      <Button title="Görev ekle" variant="outline" disabled={!title.trim()} onPress={add} />
    </Card>
  );
}

function NutritionEditor({ memberId }: { memberId: string }) {
  const colors = useColors();
  const [form, setForm] = useState({ kcal: '', protein: '', carbs: '', fat: '', note: '' });
  const [has, setHas] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    supabase
      .from('assigned_nutrition')
      .select('kcal, protein, carbs, fat, note')
      .eq('user_id', memberId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setHas(true);
        setForm({ kcal: String(data.kcal), protein: String(data.protein), carbs: String(data.carbs), fat: String(data.fat), note: data.note ?? '' });
      });
  }, [memberId]);

  const n = (v: string) => Math.round(Number(v.replace(',', '.')));
  const fromMacros = n(form.protein) * 4 + n(form.carbs) * 4 + n(form.fat) * 9;

  async function save() {
    const row = { user_id: memberId, kcal: n(form.kcal), protein: n(form.protein), carbs: n(form.carbs), fat: n(form.fat), note: form.note.trim() || null, updated_at: new Date().toISOString() };
    // Boş alan Number('') = 0 olur; boş ya da 0 kalorili hedef üyenin hedefini sıfırlamasın.
    const blank = [form.kcal, form.protein, form.carbs, form.fat].some((v) => !v.trim());
    if (blank || [row.kcal, row.protein, row.carbs, row.fat].some((v) => !Number.isFinite(v) || v < 0) || row.kcal <= 0)
      return setMsg({ ok: false, text: 'Dört alanı da sayı olarak gir.' });
    const { error } = await supabase.from('assigned_nutrition').upsert(row, { onConflict: 'user_id' });
    if (error) {
      return setMsg({ ok: false, text: userError(error.message) });
    }
    setHas(true);
    setMsg({ ok: true, text: 'Makro hedefi kaydedildi. Üye uygulamayı açınca hedefi bu olur.' });
  }

  async function remove() {
    const { error } = await supabase.from('assigned_nutrition').delete().eq('user_id', memberId);
    if (error) return setMsg({ ok: false, text: userError(error.message) });
    setHas(false);
    setForm({ kcal: '', protein: '', carbs: '', fat: '', note: '' });
    setMsg({ ok: true, text: 'Makro hedefi kaldırıldı; üye kendi hesapladığı hedefe döner.' });
  }

  const field = (key: 'kcal' | 'protein' | 'carbs' | 'fat', label: string) => (
    <View style={{ width: '48%', gap: 4 }}>
      <Mono style={{ fontSize: 12, color: colors.textMuted }}>{label}</Mono>
      <Input value={form[key]} onChangeText={(v) => setForm({ ...form, [key]: v })} keyboardType="number-pad" placeholder="–" />
    </View>
  );

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>Makro hedefi</Label>
        {has && (
          <PressScale onPress={remove}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>Kaldır</Text>
          </PressScale>
        )}
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {field('kcal', 'Kalori')}
        {field('protein', 'Protein (g)')}
        {field('carbs', 'Karbonhidrat (g)')}
        {field('fat', 'Yağ (g)')}
      </View>
      {fromMacros > 0 && (
        <Mono style={{ fontSize: 12, color: colors.textMuted }}>{tx('Makrolardan: {0} kcal', [fromMacros.toLocaleString(locale())])}</Mono>
      )}
      <Input value={form.note} onChangeText={(note) => setForm({ ...form, note })} placeholder="Not (ör. Kesim, haftada 0,5 kg)" multiline maxLength={500} />
      {msg && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: msg.ok ? colors.success : colors.danger }}>{msg.text}</Text>}
      <Button title={has ? 'Hedefi güncelle' : 'Hedef ata'} variant="outline" onPress={save} />
    </Card>
  );
}
