import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/T';

import { BodyMap } from '@/components/BodyMap';
import { Body, Button, Card, Chip, Heading, Input, Label, LockedCard, Mono, ProgressBar, Reveal, Row, Screen, Segmented } from '@/components/ui';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { useDaily } from '@/lib/daily';
import { exerciseById, GROUPS, MUSCLES, type Muscle, type MuscleGroup } from '@/lib/exercises';
import { tx } from '@/lib/i18n';
import { type Program } from '@/lib/program';
import { buildPersonalProgram, MAX_WEAK, PROGRAM_DAYS, type Intake, type Level, type Place } from '@/lib/programGen';
import { useStored } from '@/lib/store';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useColors } from '@/lib/theme';
import { hasFeature } from '@/lib/tiers';
import { useWorkouts } from '@/lib/workouts';

const STEPS = ['Vücudun', 'Ölçülerin', 'Antrenmanın', 'Eksik bölgelerin', 'Programın'];
const FAT_QUICK = [10, 15, 20, 25, 30, 35];

const num = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (n?: number) => (n == null ? '' : String(n));

// Kişiye özel program sihirbazı: bilgileri alır, programı üretir. Ücretli üye kaydeder,
// ücretsiz üye ilk günü görür, gerisi Pro'da.
export default function ProgramWizard() {
  const colors = useColors();
  const { session, tier } = useAuth();
  const { body } = useDaily();
  const { assigned, setOwnProgram, setTemplateDays } = useWorkouts();
  const [saved, setSaved] = useStored<Intake | null>('program:intake', null);
  // Koçun şablonları (Antrenman sağlayıcısı sunucudan çekip burada tutar).
  const [templates] = useStored<Record<number, Program>>('device:program-templates', {});
  const unlocked = hasFeature(tier, 'training_programs');

  const [step, setStep] = useState(0);
  const [sex, setSex] = useState<Intake['sex']>(saved?.sex ?? body?.sex ?? 'male');
  const [height, setHeight] = useState(str(saved?.heightCm ?? body?.heightCm));
  const [weight, setWeight] = useState(str(saved?.weightKg ?? body?.weightKg));
  const [fat, setFat] = useState(str(saved?.fatPct));
  const [m, setM] = useState({
    waist: str(saved?.measurements.waist),
    chest: str(saved?.measurements.chest),
    arm: str(saved?.measurements.arm),
    hip: str(saved?.measurements.hip),
  });
  const [level, setLevel] = useState<Level>(saved?.level ?? 'intermediate');
  const [days, setDays] = useState(saved?.days ?? 3);
  const [place, setPlace] = useState<Place>(saved?.place ?? 'gym');
  const [weak, setWeak] = useState<MuscleGroup[]>(saved?.weak ?? []);
  const [error, setError] = useState<string | null>(null);

  const intake: Intake = {
    sex,
    heightCm: num(height) ?? 0,
    weightKg: num(weight) ?? 0,
    fatPct: num(fat),
    measurements: { waist: num(m.waist), chest: num(m.chest), arm: num(m.arm), hip: num(m.hip) },
    level,
    days,
    place,
    weak,
    updatedAt: new Date().toISOString(),
  };
  // Hareketi olmayan (taslak) şablon temel alınmaz; program sıfırdan kurulur.
  const base = place === 'gym' ? templates[days] : undefined;
  const template = base?.days.some((d) => d.exercises.length > 0) ? base : undefined;
  const program = useMemo(
    () => (step === STEPS.length - 1 ? buildPersonalProgram(intake, template) : null),
    // Sadece son adıma gelince üretilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [step],
  );
  const weakMuscles = (Object.keys(MUSCLES) as Muscle[]).filter((k) => weak.includes(MUSCLES[k].group));

  function next() {
    setError(null);
    if (step === 0) {
      if (!intake.heightCm || intake.heightCm < 120 || intake.heightCm > 230) return setError('Boyunu cm olarak yaz.');
      if (!intake.weightKg || intake.weightKg < 30 || intake.weightKg > 250) return setError('Kilonu kg olarak yaz.');
      if (intake.fatPct != null && (intake.fatPct < 3 || intake.fatPct > 60)) return setError('Yağ oranı 3 ile 60 arasında olmalı.');
    }
    setStep(step + 1);
  }

  function toggleWeak(g: MuscleGroup) {
    setWeak((w) => (w.includes(g) ? w.filter((x) => x !== g) : w.length >= MAX_WEAK ? w : [...w, g]));
  }

  function persist() {
    setSaved(intake);
    if (session && isSupabaseConfigured) {
      supabase
        .from('program_intakes')
        .upsert({ user_id: session.user.id, data: intake, updated_at: intake.updatedAt })
        .then(() => undefined);
    }
  }

  function use() {
    if (!program) return;
    persist();
    setOwnProgram(program);
    setTemplateDays('own');
    router.back();
  }

  return (
    <Screen edges={[]}>
      <Reveal index={0}>
        <View style={{ gap: spacing.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Heading style={{ fontSize: 24 }}>{STEPS[step]}</Heading>
            <Mono style={{ color: colors.textMuted }}>{`${step + 1}/${STEPS.length}`}</Mono>
          </Row>
          <ProgressBar value={(step + 1) / STEPS.length} />
        </View>
      </Reveal>

      {step === 0 && (
        <Card style={{ gap: spacing.sm }}>
          <Segmented options={[{ value: 'male', label: 'Erkek' }, { value: 'female', label: 'Kadın' }]} value={sex} onChange={setSex} />
          <Label>Boy</Label>
          <Input value={height} onChangeText={setHeight} keyboardType="decimal-pad" suffix="cm" placeholder="178" />
          <Label>Kilo</Label>
          <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" suffix="kg" placeholder="78" />
          <Label>Tahmini yağ oranı (isteğe bağlı)</Label>
          <Input value={fat} onChangeText={setFat} keyboardType="decimal-pad" suffix="%" placeholder="18" />
          <Row gap={6}>
            {FAT_QUICK.map((f) => (
              <Chip fill key={f} label={`%${f}`} active={num(fat) === f} onPress={() => setFat(String(f))} />
            ))}
          </Row>
          <Body muted style={{ fontSize: 13 }}>
            Emin değilsen aynada kendine en yakın değeri seç. Karın kasların net görünüyorsa erkekte yaklaşık %10-12, hiç görünmüyorsa %20 ve üstü.
          </Body>
        </Card>
      )}

      {step === 1 && (
        <Card style={{ gap: spacing.sm }}>
          <Body muted style={{ fontSize: 13 }}>
            Hepsi isteğe bağlı. Yazarsan 4 hafta sonra ne kadar değiştiğini görürsün.
          </Body>
          {(
            [
              ['waist', 'Bel'],
              ['chest', 'Göğüs'],
              ['arm', 'Kol'],
              ['hip', 'Kalça'],
            ] as const
          ).map(([k, label]) => (
            <View key={k} style={{ gap: 4 }}>
              <Label>{label}</Label>
              <Input value={m[k]} onChangeText={(v) => setM({ ...m, [k]: v })} keyboardType="decimal-pad" suffix="cm" />
            </View>
          ))}
        </Card>
      )}

      {step === 2 && (
        <Card style={{ gap: spacing.sm }}>
          <Label>Deneyimin</Label>
          <Segmented
            options={[
              { value: 'beginner', label: 'Yeni' },
              { value: 'intermediate', label: 'Orta' },
              { value: 'advanced', label: 'İleri' },
            ]}
            value={level}
            onChange={setLevel}
          />
          <Label>Haftada kaç gün?</Label>
          <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
            {PROGRAM_DAYS.map((d) => (
              <Chip key={d} label={tx('{0} gün', [d])} active={days === d} onPress={() => setDays(d)} />
            ))}
          </Row>
          <Label>Nerede çalışıyorsun?</Label>
          <Segmented options={[{ value: 'gym', label: 'Salon' }, { value: 'home', label: 'Ev (dambıl)' }]} value={place} onChange={setPlace} />
        </Card>
      )}

      {step === 3 && (
        <Card style={{ gap: spacing.sm }}>
          <Body muted style={{ fontSize: 13 }}>
            {tx('Geride kaldığını düşündüğün en fazla {0} bölgeyi seç. Program bu bölgelere öncelik verir.', [MAX_WEAK])}
          </Body>
          <BodyMap primary={weakMuscles} height={240} labels={false} />
          <Row gap={spacing.sm} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {GROUPS.map((g) => (
              <Chip key={g} label={g} active={weak.includes(g)} onPress={() => toggleWeak(g)} />
            ))}
          </Row>
        </Card>
      )}

      {step === 4 && program && (
        <>
          <Card style={{ gap: spacing.xs }}>
            <Heading style={{ fontSize: 20 }}>{program.name}</Heading>
            <Body muted style={{ fontSize: 13 }}>
              {template ? 'Koçunun hazır şablonu temel alındı, sana göre ayarlandı.' : 'Bilgilerine göre sıfırdan oluşturuldu.'}
            </Body>
            {program.note ? (
              <Body muted style={{ fontSize: 13 }}>
                {program.note}
              </Body>
            ) : null}
          </Card>
          {program.days.slice(0, unlocked ? undefined : 1).map((d, i) => (
            <Card key={i} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Heading style={{ fontSize: 18 }}>{tx(d.focus)}</Heading>
                <Mono style={{ color: colors.textMuted }}>{tx(d.day)}</Mono>
              </Row>
              {d.exercises.map((e, j) => (
                <Row key={j} style={{ justifyContent: 'space-between' }}>
                  <Text style={{ flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.text }}>{exerciseById(e.exerciseId)?.trName ?? e.exerciseId}</Text>
                  <Mono style={{ color: colors.accentBright }}>{`${e.sets} × ${e.reps}`}</Mono>
                </Row>
              ))}
            </Card>
          ))}
          {!unlocked && (
            <LockedCard
              tier="pro"
              title="Programının tamamı Pro'da"
              body="Diğer günler, eksik bölge setleri ve 4 haftada bir yenilenen program Pro, Plus ve Max üyelerde."
              preview={program.days.slice(1).map((d) => [tx(d.day), tx(d.focus)])}
              onPress={() => {
                persist();
                router.push('/plans');
              }}
            />
          )}
          {unlocked && assigned && (
            <Body muted style={{ fontSize: 13 }}>
              Koçunun atadığı program olduğu için Antrenman sekmesinde o görünmeye devam eder.
            </Body>
          )}
        </>
      )}

      {error && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.danger }}>{error}</Text>}

      {step < STEPS.length - 1 ? (
        <Button title={step === STEPS.length - 2 ? 'Programımı oluştur' : 'Devam'} arrow onPress={next} />
      ) : unlocked ? (
        <Button title="Bu programı kullan" arrow onPress={use} />
      ) : null}
      {step > 0 && <Button title="Geri" variant="ghost" onPress={() => setStep(step - 1)} />}
    </Screen>
  );
}
