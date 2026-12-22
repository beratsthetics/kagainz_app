import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useAuth } from './auth';
import { useCelebrate } from './celebrate';
import { loadCatalog } from './exerciseCatalog';
import { exerciseById, MUSCLES, type Muscle } from './exercises';
import { cancelNotification, scheduleRestDone } from './notifications';
import { endRestActivity, startRestActivity } from './restActivity';
import { DEFAULT_PROGRAM, type Program, type ProgramDay } from './program';
import { useProgress } from './progress';
import { daysAgo, useStored } from './store';
import { isSupabaseConfigured, supabase } from './supabase';
import { tx } from './i18n';
import { finishTime, sessionMinutes } from './duration';
import { setText } from './setFormat';
import {
  applyRecords, bestSets, doneSets, isWorking, moveBy, removeAt, repairRecords, repStep, sessionVolume, setKind, suggestNext, targetReps,
  type ExerciseLog, type PR, type Record_, type SetLog, type Suggestion,
} from './workoutMath';

export { doneSets, e1rm, isWorking, sessionVolume, setKind, suggestNext } from './workoutMath';
export type { ExerciseLog, PR, Record_, SetKind, SetLog, SetType, Suggestion } from './workoutMath';

export type Session = {
  id: string;
  title: string;
  startedAt: string;
  endedAt?: string;
  // Son set/hareket değişikliği; açık unutulan antrenmanın süresini doğru hesaplamak için.
  lastActiveAt?: string;
  exercises: ExerciseLog[];
  volume?: number;
  prs?: PR[];
  // Başlangıç programının hangi günü (A/B/C); serbest ve kişisel programda boş.
  starter?: string;
};
export type WorkoutMeta = {
  title: string;
  minutes: number;
  sets: number;
  volume: number;
  exercises: { name: string; best: string }[];
  prs: string[];
  // Kas başına çalışma seti (yardımcı kas yarım sayılır); paylaşım kartındaki vücut haritası için.
  heat: Partial<Record<Muscle, number>>;
};

export function workoutMeta(s: Session): WorkoutMeta {
  const minutes = sessionMinutes(s);
  return {
    title: s.title,
    minutes,
    sets: doneSets(s),
    volume: Math.round(s.volume ?? 0),
    exercises: s.exercises.map((e) => {
      const best = bestSets(e.sets)?.heaviest;
      return { name: exerciseById(e.exerciseId)?.trName ?? e.exerciseId, best: best ? setText(e.exerciseId, best.kg!, best.reps!) : '–' };
    }),
    prs: (s.prs ?? []).map((p) => `${exerciseById(p.exerciseId)?.trName ?? p.exerciseId}: ${setText(p.exerciseId, p.kg, p.reps)}`),
    heat: s.exercises.reduce<Partial<Record<Muscle, number>>>((h, e) => {
      const ex = exerciseById(e.exerciseId);
      const n = e.sets.filter((x) => x.done && isWorking(x)).length;
      ex?.primary.forEach((m) => (h[m] = (h[m] ?? 0) + n));
      ex?.secondary.forEach((m) => (h[m] = (h[m] ?? 0) + n / 2));
      return h;
    }, {}),
  };
}

type Rest = { endsAt: number; total: number; notificationId: string | null; exercise?: string };

type WorkoutState = {
  program: Program;
  assigned: boolean;
  // Koçun hazır şablonlarından hangileri var (gün sayısı) ve üyenin seçtiği: şablonun gün sayısı ya da 'own'.
  templates: number[];
  templateDays: ProgramChoice;
  setTemplateDays: (choice: ProgramChoice) => void;
  // Üyenin kendi yazdığı program.
  ownProgram: Program | null;
  setOwnProgram: (p: Program | null) => void;
  history: Session[];
  active: Session | null;
  records: Record<string, Record_>;
  rest: Rest | null;
  startDay: (day: ProgramDay) => void;
  startEmpty: () => void;
  addExercise: (exerciseId: string) => void;
  removeExercise: (index: number) => void;
  updateSet: (ei: number, si: number, patch: Partial<SetLog>) => void;
  addSet: (ei: number) => void;
  removeSet: (ei: number, si: number) => void;
  toggleSuperset: (ei: number) => void;
  // Listenin başına (son ısınmanın altına) bir ısınma seti ekler.
  addWarmup: (ei: number) => void;
  // Hareketi yerinde değiştirir; hedef korunur, yapılmış setler silinmez.
  swapExercise: (ei: number, exerciseId: string) => void;
  moveExercise: (ei: number, delta: -1 | 1) => void;
  // Harekete özel kalıcı not (koltuk ayarı gibi) ve dinlenme süresi.
  prefs: Record<string, ExercisePref>;
  setPref: (exerciseId: string, patch: Partial<ExercisePref>) => void;
  // Geçmişteki antrenmanı düzeltir, siler ya da aynı hareketlerle yeniden başlatır.
  editSession: (id: string, exercises: ExerciseLog[]) => void;
  deleteSession: (id: string) => void;
  repeatSession: (s: Session) => void;
  finish: () => Session | null;
  discard: () => void;
  lastSetsFor: (exerciseId: string) => SetLog[] | null;
  weeklySets: () => Record<Muscle, number>;
  startRest: (seconds: number, exercise?: string) => void;
  stopRest: () => void;
  restSeconds: number;
  setRestSeconds: (n: number) => void;
};

export type ExercisePref = { note?: string; rest?: number };
export type ProgramChoice = number | 'own' | null;

const WorkoutContext = createContext<WorkoutState | null>(null);

function emptySets(n: number): SetLog[] {
  return Array.from({ length: Math.max(1, n) }, () => ({ kg: null, reps: null, done: false }));
}

// Setler geçen seferin kilo ve tekrarıyla dolu gelir; ilerleme önerisi varsa çalışma setleri ondan dolar.
// Geçmiş yoksa tekrar hedefin alt sınırıdır ("8-10" -> 8). Üye çoğu zaman sadece ✓'ye basar.
function prefilledSets(n: number, prev: SetLog[] | null, targetReps?: string, next?: Suggestion | null, noLoad = false): SetLog[] {
  const target = targetReps ? parseInt(targetReps, 10) : NaN;
  const warmups: SetLog[] = (prev ?? []).filter((s) => !isWorking(s)).map((p) => ({ kg: p.kg, reps: p.reps, done: false, type: p.type }));
  const working = (prev ?? []).filter(isWorking);
  return [
    ...warmups,
    ...emptySets(n).map((s, i): SetLog => {
      const p = working[i] ?? working[working.length - 1];
      if (next && p?.type !== 'drop') return { ...s, kg: next.kg, reps: next.reps };
      return { ...s, kg: p?.kg ?? (noLoad ? 0 : null), reps: p?.reps ?? (Number.isFinite(target) ? target : null), type: p?.type };
    }),
  ];
}

export function WorkoutProvider({ children }: { children: ReactNode }) {
  const { session, tier, isCoach } = useAuth();
  const { markWorkout, bump } = useProgress();
  const celebrate = useCelebrate();
  const [stored, setHistory] = useStored<Session[]>('workouts', []);
  // Silinen antrenmanlar kimliğiyle ayrıca tutulur: başka telefondaki kopya birleşince geri gelmesin.
  const [deleted, setDeleted] = useStored<string[]>('workouts:deleted', []);
  const history = useMemo(() => (deleted.length ? stored.filter((s) => !deleted.includes(s.id)) : stored), [stored, deleted]);
  const [prefs, setPrefs] = useStored<Record<string, ExercisePref>>('exercise-prefs', {});
  const [active, setActive] = useStored<Session | null>('workout:active', null);
  const [records, setRecords] = useStored<Record<string, Record_>>('records', {});
  const [assignedProgram, setAssignedProgram] = useStored<Program | null>('program:assigned', null);
  const [templates, setTemplates] = useStored<Record<number, Program>>('device:program-templates', {});
  const [templateDays, setTemplateDays] = useStored<ProgramChoice>('program:template', null);
  const [ownProgram, setOwnProgram] = useStored<Program | null>('program:own', null);
  const paid = isCoach || tier !== 'free';
  const [rest, setRest] = useStored<Rest | null>('device:rest', null);
  const [restSeconds, setRestSeconds] = useStored<number>('rest-seconds', 90);
  const restRef = useRef(rest);
  restRef.current = rest;
  // Bildirim kurulurken dinlenme atlanır ya da süresi değişirse eski isteğin sonucu yok sayılır.
  const restToken = useRef(0);

  // Koçun atadığı program varsa onu çek.
  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;
    supabase
      .from('assigned_programs')
      .select('program')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        setAssignedProgram((data?.program as Program | undefined) ?? null);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  // Koçun eklediği/kaldırdığı hareketler (0011); programlarda adları görünsün diye erkenden yüklenir.
  useEffect(() => {
    if (session) loadCatalog();
  }, [session]);

  // Koçun 3-6 günlük şablonları (0010). Sadece ücretli üyeler ve koç okuyabilir.
  useEffect(() => {
    if (!session || !isSupabaseConfigured || !paid) return;
    supabase
      .from('program_templates')
      .select('days, program')
      .then(({ data, error }) => {
        if (error) return;
        setTemplates(Object.fromEntries((data ?? []).map((r) => [r.days, r.program as Program])));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id, paid]);

  const lastSetsFor = useCallback(
    (exerciseId: string) => {
      for (let i = history.length - 1; i >= 0; i--) {
        const ex = history[i].exercises.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done));
        if (ex) return ex.sets.filter((s) => s.done);
      }
      return null;
    },
    [history],
  );

  const setsFor = useCallback(
    (exerciseId: string, n: number, reps?: string) => {
      const ex = exerciseById(exerciseId);
      const prev = lastSetsFor(exerciseId);
      const kind = setKind(ex);
      return prefilledSets(n, prev, reps, suggestNext(prev, reps, ex?.equipment, repStep(kind)), kind !== 'load');
    },
    [lastSetsFor],
  );

  const mutate = useCallback(
    (fn: (s: Session) => Session) => setActive((prev) => (prev ? { ...fn(prev), lastActiveAt: new Date().toISOString() } : prev)),
    [setActive],
  );

  const stopRest = useCallback(() => {
    restToken.current++;
    cancelNotification(restRef.current?.notificationId);
    endRestActivity();
    setRest(null);
  }, [setRest]);

  const startRest = useCallback(
    async (seconds: number, name?: string) => {
      const token = ++restToken.current;
      cancelNotification(restRef.current?.notificationId);
      // Süre ±15 sn değişince hareket adı önceki dinlenmeden kalır.
      const exercise = name ?? restRef.current?.exercise;
      const endsAt = Date.now() + seconds * 1000;
      setRest({ endsAt, total: seconds, notificationId: null, exercise });
      startRestActivity({ startedAt: Date.now(), endsAt, exercise: exercise ?? '', label: tx('Dinlenme') });
      const notificationId = await scheduleRestDone(seconds);
      if (!notificationId) return;
      if (token !== restToken.current) return cancelNotification(notificationId);
      setRest({ endsAt, total: seconds, notificationId, exercise });
    },
    [setRest],
  );

  const finish = useCallback((): Session | null => {
    if (!active) return null;
    stopRest();
    const exercises = active.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done && s.kg != null && s.reps != null) }))
      .filter((e) => e.sets.length);
    const { prs, records: nextRecords } = applyRecords(exercises, records, new Date().toISOString());
    const done: Session = { ...active, exercises, endedAt: finishTime(active), prs };
    done.volume = sessionVolume(done);
    setActive(null);
    if (!exercises.length) return null;
    setHistory((prev) => [...prev, done].slice(-500));
    setRecords(nextRecords);
    markWorkout();
    if (prs.length) {
      bump('prs', prs.length);
      const first = prs[0];
      celebrate({
        title: prs.length > 1 ? tx('{0} yeni rekor', [prs.length]) : tx('Yeni rekor'),
        subtitle: `${exerciseById(first.exerciseId)?.trName ?? ''}: ${setText(first.exerciseId, first.kg, first.reps)}`,
        emoji: '🏆',
      });
    }
    return done;
  }, [active, records, stopRest, setActive, setHistory, setRecords, markWorkout, bump, celebrate]);

  const value = useMemo<WorkoutState>(
    () => ({
      program:
        assignedProgram ??
        (!paid || templateDays == null ? null : templateDays === 'own' ? ownProgram : templates[templateDays]) ??
        DEFAULT_PROGRAM,
      assigned: assignedProgram != null,
      templates: paid ? Object.keys(templates).map(Number).sort() : [],
      templateDays,
      setTemplateDays,
      ownProgram,
      setOwnProgram,
      history,
      active,
      records,
      rest,
      startDay: (day) =>
        setActive({
          id: `${Date.now()}`,
          title: tx('{0} günü', [day.focus]),
          startedAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString(),
          ...(day.starter ? { starter: day.starter } : {}),
          exercises: day.exercises.map((e) => {
            const reps = targetReps(setKind(exerciseById(e.exerciseId)), e.reps);
            return { exerciseId: e.exerciseId, target: { sets: e.sets, reps }, sets: setsFor(e.exerciseId, e.sets, reps) };
          }),
        }),
      startEmpty: () =>
        setActive({ id: `${Date.now()}`, title: 'Serbest antrenman', startedAt: new Date().toISOString(), lastActiveAt: new Date().toISOString(), exercises: [] }),
      addExercise: (exerciseId) =>
        mutate((s) => ({ ...s, exercises: [...s.exercises, { exerciseId, sets: setsFor(exerciseId, 3) }] })),
      removeExercise: (index) => mutate((s) => ({ ...s, exercises: removeAt(s.exercises, index) })),
      updateSet: (ei, si, patch) =>
        mutate((s) => ({
          ...s,
          exercises: s.exercises.map((e, i) =>
            i !== ei ? e : { ...e, sets: e.sets.map((set, j) => (j !== si ? set : { ...set, ...patch })) },
          ),
        })),
      addSet: (ei) =>
        mutate((s) => ({
          ...s,
          exercises: s.exercises.map((e, i) => {
            if (i !== ei) return e;
            const last = e.sets[e.sets.length - 1];
            return { ...e, sets: [...e.sets, { kg: last?.kg ?? null, reps: last?.reps ?? null, done: false }] };
          }),
        })),
      addWarmup: (ei) =>
        mutate((s) => ({
          ...s,
          exercises: s.exercises.map((e, i) => {
            if (i !== ei) return e;
            const at = e.sets.filter((x) => !isWorking(x)).length;
            const work = e.sets.find(isWorking);
            // Başlangıç önerisi çalışma kilosunun yarısı, 2,5 kg'a yuvarlanır.
            const kg = work?.kg ? Math.round(work.kg / 2 / 2.5) * 2.5 : work?.kg ?? null;
            const sets = [...e.sets];
            sets.splice(at, 0, { kg, reps: 10, done: false, type: 'warmup' });
            return { ...e, sets };
          }),
        })),
      swapExercise: (ei, exerciseId) =>
        mutate((s) => ({
          ...s,
          exercises: s.exercises.flatMap((e, i) => {
            if (i !== ei) return e;
            // Yapılmış setler eski harekette kalır, yeni hareket kalan setlerle altına gelir.
            const done = e.sets.filter((x) => x.done);
            const total = e.target?.sets ?? e.sets.filter(isWorking).length;
            const left = Math.max(1, total - done.filter(isWorking).length);
            const next = { ...e, exerciseId, sets: setsFor(exerciseId, left, e.target?.reps) };
            return done.length ? [{ ...e, sets: done, superset: undefined }, next] : next;
          }),
        })),
      moveExercise: (ei, delta) => mutate((s) => ({ ...s, exercises: moveBy(s.exercises, ei, delta) })),
      prefs,
      setPref: (exerciseId, patch) => setPrefs((p) => ({ ...p, [exerciseId]: { ...p[exerciseId], ...patch } })),
      editSession: (id, exercises) => {
        const old = history.find((s) => s.id === id);
        if (!old) return;
        const next: Session = { ...old, exercises };
        next.volume = sessionVolume(next);
        // Artık geçerli olmayan rekor rozeti (yanlış yazılmış kilo) kalkar.
        next.prs = old.prs?.filter((p) => exercises.some((e) => e.exerciseId === p.exerciseId && e.sets.some((x) => x.kg === p.kg && x.reps === p.reps)));
        const list = history.map((s) => (s.id === id ? next : s));
        setHistory((prev) => prev.map((s) => (s.id === id ? next : s)));
        setRecords(repairRecords(records, old, list));
      },
      deleteSession: (id) => {
        const old = history.find((s) => s.id === id);
        if (!old) return;
        const list = history.filter((s) => s.id !== id);
        setDeleted((prev) => [...prev, id].slice(-200));
        setHistory((prev) => prev.filter((s) => s.id !== id));
        setRecords(repairRecords(records, old, list));
      },
      repeatSession: (s) =>
        setActive({
          id: `${Date.now()}`,
          title: s.title,
          startedAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString(),
          exercises: s.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            ...(e.target ? { target: e.target } : {}),
            ...(e.superset ? { superset: true } : {}),
            sets: setsFor(e.exerciseId, e.sets.filter(isWorking).length, e.target?.reps),
          })),
        }),
      toggleSuperset: (ei) =>
        mutate((s) => ({ ...s, exercises: s.exercises.map((e, i) => (i !== ei ? e : { ...e, superset: !e.superset })) })),
      removeSet: (ei, si) =>
        mutate((s) => ({
          ...s,
          exercises: s.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.filter((_, j) => j !== si) })),
        })),
      finish,
      discard: () => {
        stopRest();
        setActive(null);
      },
      lastSetsFor,
      weeklySets: () => {
        const since = daysAgo(7).toISOString();
        const out = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0])) as Record<Muscle, number>;
        for (const s of history) {
          if (s.startedAt < since) continue;
          for (const e of s.exercises) {
            const ex = exerciseById(e.exerciseId);
            if (!ex) continue;
            const n = e.sets.filter((x) => x.done && isWorking(x)).length;
            ex.primary.forEach((m) => (out[m] += n));
            ex.secondary.forEach((m) => (out[m] += n / 2));
          }
        }
        return out;
      },
      startRest,
      stopRest,
      restSeconds,
      setRestSeconds,
    }),
    [assignedProgram, paid, templates, templateDays, setTemplateDays, ownProgram, setOwnProgram, history, active, records, rest, setActive, setHistory, setDeleted, setRecords, prefs, setPrefs, mutate, finish, stopRest, lastSetsFor, setsFor, startRest, restSeconds, setRestSeconds],
  );

  return <WorkoutContext.Provider value={value}>{children}</WorkoutContext.Provider>;
}

export function useWorkouts() {
  const ctx = useContext(WorkoutContext);
  if (!ctx) throw new Error('useWorkouts, WorkoutProvider içinde kullanılmalı');
  return ctx;
}
