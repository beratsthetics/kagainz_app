import { memo, useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedProps,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import { exerciseById, type Muscle, type Pattern } from '@/lib/exercises';
import { MOVEMENTS, PATTERNS, solve, type Figure, type P } from '@/lib/movement';
import { useColors } from '@/lib/theme';

// Videosu olmayan hareketin çizim animasyonu: gövdeli figür iki poz arasında gidip gelir, çalışan ana kas mavi parlar.
// Pozlar ve hareket hesabı lib/movement.ts'te.

const ALine = Animated.createAnimatedComponent(Line);
const ACircle = Animated.createAnimatedComponent(Circle);

type Fig = SharedValue<Figure>;
type Joint = keyof Figure;
type BoneProps = {
  fig: Fig;
  from: Joint;
  to: Joint;
  color: string;
  w: number;
  opacity?: number;
  // Kemiğin yalnız bir parçası (0-1) ve yana kaydırma: kasın kemiğin ön ya da arka yüzünde durması için.
  s?: [number, number];
  off?: number;
};

function Bone({ fig, from, to, color, w, opacity = 1, s = [0, 1], off = 0 }: BoneProps) {
  const [s0, s1] = s;
  const props = useAnimatedProps(() => {
    const a = fig.value[from];
    const b = fig.value[to];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = (dy / len) * off;
    const ny = (-dx / len) * off;
    return { x1: a[0] + dx * s0 + nx, y1: a[1] + dy * s0 + ny, x2: a[0] + dx * s1 + nx, y2: a[1] + dy * s1 + ny };
  });
  return <ALine animatedProps={props} stroke={color} strokeWidth={w} strokeLinecap="round" opacity={opacity} />;
}

function Dot({ fig, at, r, fill, stroke, strokeWidth, dx = 0, dy = 0 }: { fig: Fig; at: Joint; r: number; fill: string; stroke?: string; strokeWidth?: number; dx?: number; dy?: number }) {
  const props = useAnimatedProps(() => ({ cx: fig.value[at][0] + dx, cy: fig.value[at][1] + dy }));
  return <ACircle animatedProps={props} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />;
}

function Cable({ fig, from, to, color }: { fig: Fig; from: P; to: Joint; color: string }) {
  const props = useAnimatedProps(() => ({ x2: fig.value[to][0], y2: fig.value[to][1] }));
  return <ALine x1={from[0]} y1={from[1]} animatedProps={props} stroke={color} strokeWidth={1.5} />;
}

// Kasın figürdeki yeri. off işareti: + ön yüz, - arka yüz (yüzüstü hareketlerde ters döner).
type Spot = Pick<BoneProps, 'from' | 'to' | 'w' | 's' | 'off'>;
const SIDE: Partial<Record<Muscle, Spot>> = {
  chest: { from: 'hip', to: 'shoulder', w: 8, s: [0.68, 0.94], off: -4 },
  abs: { from: 'hip', to: 'shoulder', w: 7, s: [0.14, 0.55], off: -4 },
  obliques: { from: 'hip', to: 'shoulder', w: 8, s: [0.18, 0.5], off: 0 },
  lats: { from: 'hip', to: 'shoulder', w: 8, s: [0.42, 0.84], off: 4 },
  traps: { from: 'hip', to: 'shoulder', w: 7, s: [0.82, 1.04], off: 4 },
  lower_back: { from: 'hip', to: 'shoulder', w: 7, s: [0.08, 0.4], off: 4 },
  glutes: { from: 'hip', to: 'shoulder', w: 10, s: [-0.08, 0.04], off: 4 },
  front_delts: { from: 'shoulder', to: 'elbow', w: 9, s: [0, 0.2], off: 1 },
  side_delts: { from: 'shoulder', to: 'elbow', w: 9, s: [0, 0.22], off: 0 },
  rear_delts: { from: 'shoulder', to: 'elbow', w: 9, s: [0, 0.2], off: -1 },
  biceps: { from: 'shoulder', to: 'elbow', w: 6, s: [0.3, 0.82], off: 2 },
  triceps: { from: 'shoulder', to: 'elbow', w: 6, s: [0.25, 0.85], off: -2 },
  forearms: { from: 'elbow', to: 'hand', w: 6, s: [0.1, 0.6], off: 0 },
  quads: { from: 'hip', to: 'knee', w: 7, s: [0.22, 0.88], off: 2.5 },
  hamstrings: { from: 'hip', to: 'knee', w: 7, s: [0.22, 0.85], off: -2.5 },
  adductors: { from: 'hip', to: 'knee', w: 6, s: [0.1, 0.6], off: 0 },
  calves: { from: 'knee', to: 'ankle', w: 6, s: [0.12, 0.55], off: -2 },
};
// Gövde kemiği kalçadan omuza (yukarı) gider, uzuvlar aşağı; ön yüzün işareti bu yüzden gövdede terstir.

export const MovementAnim = memo(function MovementAnim({
  pattern,
  exerciseId,
  size = 220,
  still,
}: {
  pattern: Pattern;
  // Verilirse o harekete özel çizim (varsa) kullanılır ve ana kası parlar.
  exerciseId?: string;
  size?: number;
  // Listelerde tek kare: onlarca satır aynı anda oynamasın.
  still?: boolean;
}) {
  const c = useColors();
  const m = (exerciseId ? MOVEMENTS[exerciseId] : undefined) ?? PATTERNS[pattern];
  const muscles = (exerciseId ? exerciseById(exerciseId)?.primary : undefined) ?? [];
  const t = useSharedValue(still ? 0.25 : 0);
  useEffect(() => {
    if (still) return;
    const ms = m.ms ?? 1300;
    const ease = Easing.inOut(Easing.cubic);
    t.value = 0;
    t.value = withRepeat(
      withSequence(withTiming(1, { duration: ms, easing: ease }), withTiming(1, { duration: 250 }), withTiming(0, { duration: ms, easing: ease }), withTiming(0, { duration: 250 })),
      -1,
    );
  }, [m, t, still]);
  const fig = useDerivedValue(() => solve(m, t.value), [m]);

  const body = c.silver;
  const edge = c.surfaceAlt;
  const prop = c.borderStrong;
  const front = !!m.front;
  const flip = m.prone ? -1 : 1;
  const loadAt = m.loadAt ?? 'hand';
  const cableHand2 = front && !m.oneArm;

  // Uzuv iki kat çizilir: alttaki ince kenar, üst üste gelen uzuvları birbirinden ayırır.
  const limb = (from: Joint, to: Joint, w: number, far = false) => [
    <Bone key={`${from}${to}e`} fig={fig} from={from} to={to} color={edge} w={w + 3} />,
    <Bone key={`${from}${to}`} fig={fig} from={from} to={to} color={body} w={w} opacity={far ? 0.45 : 1} />,
  ];
  const spot = (x: Muscle) => {
    const p = SIDE[x];
    if (!p) return null;
    return <Bone key={x} fig={fig} {...p} off={(p.off ?? 0) * flip} color={c.accentBright} />;
  };
  const onArm = (x: Muscle) => SIDE[x]?.from === 'shoulder' || SIDE[x]?.from === 'elbow';
  const weight = (at: Joint) =>
    m.load === 'barbell' ? (
      <>
        <Dot fig={fig} at={at} r={14} fill={c.gold} stroke={edge} strokeWidth={1.5} dx={loadAt === 'shoulder' ? -5 : 0} dy={loadAt === 'shoulder' ? -3 : 0} />
        <Dot fig={fig} at={at} r={4} fill={edge} dx={loadAt === 'shoulder' ? -5 : 0} dy={loadAt === 'shoulder' ? -3 : 0} />
      </>
    ) : m.load === 'dumbbell' ? (
      <Dot fig={fig} at={at} r={6.5} fill={c.gold} stroke={edge} strokeWidth={1.5} />
    ) : m.load === 'handle' ? (
      <Dot fig={fig} at={at} r={4} fill={c.gold} />
    ) : null;

  return (
    <Svg viewBox="0 0 200 160" width={size} height={(size * 160) / 200}>
      <Line x1={10} y1={150} x2={190} y2={150} stroke={c.border} strokeWidth={2} />
      {m.shapes?.map((s, i) =>
        s.kind === 'line' ? (
          <Line key={i} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={prop} strokeWidth={s.w} strokeLinecap="round" />
        ) : (
          <Rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={4} fill={prop} />
        ),
      )}
      {m.cable && (
        <>
          <Circle cx={m.cable[0]} cy={m.cable[1]} r={4} fill={prop} />
          <Cable fig={fig} from={m.cable} to="hand" color={c.textDim} />
          {cableHand2 && <Circle cx={200 - m.cable[0]} cy={m.cable[1]} r={4} fill={prop} />}
          {cableHand2 && <Cable fig={fig} from={[200 - m.cable[0], m.cable[1]]} to="hand2" color={c.textDim} />}
        </>
      )}

      {front ? (
        <FrontBody fig={fig} body={body} edge={edge} accent={c.accentBright} muscles={muscles} oneArm={m.oneArm} />
      ) : (
        <>
          {limb('shoulder', 'elbow2', 9, true)}
          {limb('elbow2', 'hand2', 7, true)}
          {limb('hip', 'knee2', 12, true)}
          {limb('knee2', 'ankle2', 9, true)}
          {limb('ankle2', 'toe2', 6, true)}
          {loadAt === 'shoulder' && weight('shoulder')}
          {limb('hip', 'shoulder', 17)}
          <Dot fig={fig} at="head" r={9.5} fill={body} stroke={edge} strokeWidth={1.5} />
          {limb('ankle', 'toe', 6)}
          {limb('knee', 'ankle', 9)}
          {limb('hip', 'knee', 13)}
          {m.platform && <Dot fig={fig} at="toe" r={5} fill={prop} />}
          {muscles.filter((x) => !onArm(x)).map(spot)}
          {loadAt === 'hip' && weight('hip')}
          {loadAt === 'hand' && m.load === 'barbell' && weight('hand')}
          {limb('shoulder', 'elbow', 9)}
          {limb('elbow', 'hand', 7)}
          {muscles.filter(onArm).map(spot)}
          {loadAt === 'hand' && m.load !== 'barbell' && weight('hand')}
        </>
      )}
      {front && m.load && (
        <>
          <Dot fig={fig} at="hand" r={m.load === 'dumbbell' ? 6.5 : 4} fill={c.gold} />
          {!m.oneArm && <Dot fig={fig} at="hand2" r={m.load === 'dumbbell' ? 6.5 : 4} fill={c.gold} />}
        </>
      )}
    </Svg>
  );
});

// Önden görünüş: iki omuz, iki kol, iki bacak. Kollar gövdenin önünden geçer.
function FrontBody({ fig, body, edge, accent, muscles, oneArm }: { fig: Fig; body: string; edge: string; accent: string; muscles: Muscle[]; oneArm?: boolean }) {
  const bone = (from: Joint, to: Joint, w: number, s?: [number, number], color = body) => <Bone fig={fig} from={from} to={to} w={w} s={s} color={color} />;
  const limb = (from: Joint, to: Joint, w: number) => (
    <>
      {bone(from, to, w + 3, undefined, edge)}
      {bone(from, to, w)}
    </>
  );
  const on = (...x: Muscle[]) => x.some((y) => muscles.includes(y));
  const delts = on('side_delts', 'front_delts', 'rear_delts');
  return (
    <>
      {limb('ankle', 'toe', 6)}
      {limb('ankle2', 'toe2', 6)}
      {limb('knee', 'ankle', 9)}
      {limb('knee2', 'ankle2', 9)}
      {limb('hipR', 'knee', 13)}
      {limb('hipL', 'knee2', 13)}
      {bone('hipR', 'ribR', 14)}
      {bone('hipL', 'ribL', 14)}
      {bone('hip', 'neck', 14, [0, 0.8])}
      {bone('shoulder', 'shoulder2', 11)}
      {on('chest') && bone('ribL', 'ribR', 11, [0.05, 0.4], accent)}
      {on('chest') && bone('ribL', 'ribR', 11, [0.6, 0.95], accent)}
      {on('traps') && bone('neck', 'shoulder', 7, [0, 0.6], accent)}
      {on('traps') && bone('neck', 'shoulder2', 7, [0, 0.6], accent)}
      <Dot fig={fig} at="head" r={9.5} fill={body} stroke={edge} strokeWidth={1.5} />
      {limb('shoulder2', 'elbow2', 9)}
      {limb('elbow2', 'hand2', 7)}
      {limb('shoulder', 'elbow', 9)}
      {limb('elbow', 'hand', 7)}
      {delts && bone('shoulder', 'elbow', 10, [0, 0.28], accent)}
      {delts && !oneArm && bone('shoulder2', 'elbow2', 10, [0, 0.28], accent)}
    </>
  );
}
