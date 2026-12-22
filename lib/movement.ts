// Videosu olmayan hareketlerin çizim animasyonu: eklem açılarından figür çözer. Çizen: components/MovementAnim.tsx.
// Alan 200×160, zemin y=150. Açılar derece: 0 sağ, 90 aşağı, -90 yukarı. Figür yandan görünür ve sağa bakar
// (front: true olanlar önden). a başlangıç, b bitiş pozu; aradaki pozlarda kemik boyu hiç değişmez.
import type { Pattern } from './exercises';

export type P = [number, number];
export type Pose = {
  t: number; // gövde: kalçadan omuza
  th: number; // uyluk: kalçadan dize
  sh: number; // baldır: dizden bileğe
  ua: number; // üst kol: omuzdan dirseğe
  fa: number; // önkol: dirsekten ele
  hd?: number; // baş yönü; yoksa gövdeyle aynı
  ft?: number; // ayak yönü; yoksa 0
  th2?: number; // uzak bacak (ayrı hareket ediyorsa)
  sh2?: number;
  ua2?: number; // uzak kol
  fa2?: number;
  arm?: number; // kolun bakışa doğru kısalması (0-1)
  up?: number; // önden görünüşte omuz kaldırma (shrug)
};
type Fix = 'foot' | 'toe' | 'hip' | 'shoulder';
type Load = 'barbell' | 'dumbbell' | 'handle';
export type Shape = { kind: 'line'; from: P; to: P; w: number } | { kind: 'box'; x: number; y: number; w: number; h: number };
export type Movement = {
  a: Pose;
  b: Pose;
  // Hangi eklem nerede durur (at2 verilirse bitişte oraya gider).
  fix: Fix;
  at: P;
  at2?: P;
  // Yeri sabit el / ayak: dirsek ve diz buna göre bükülür. bend: eklemin hangi yana kırılacağı.
  hand?: { at: P; bend: 1 | -1 };
  foot?: { at: P; bend: 1 | -1 };
  foot2?: { at: P; bend: 1 | -1 };
  load?: Load;
  loadAt?: 'hand' | 'shoulder' | 'hip';
  cable?: P;
  shapes?: Shape[];
  platform?: boolean;
  prone?: boolean; // yüzüstü: göğüs ve ön bacak aşağıda
  front?: boolean;
  oneArm?: boolean;
  ms?: number;
};

export const BONE = { torso: 40, neck: 17, ua: 21, fa: 20, th: 31, sh: 30, foot: 11 };
export const FRONT = { shoulder: 17, hip: 9 };

const line = (x1: number, y1: number, x2: number, y2: number, w = 6): Shape => ({ kind: 'line', from: [x1, y1], to: [x2, y2], w });
const box = (x: number, y: number, w: number, h: number): Shape => ({ kind: 'box', x, y, w, h });

const STAND: Pose = { t: -90, th: 90, sh: 90, ua: 92, fa: 84 };
const FEET: P = [96, 146];
const LIE: Pose = { t: 180, th: 20, sh: 80, ua: -90, fa: -90 };
const BENCH = [line(62, 111, 126, 111), line(74, 114, 74, 148, 4), line(116, 114, 116, 148, 4)];
const LYING = { fix: 'hip' as const, at: [112, 100] as P, foot: { at: [146, 146] as P, bend: -1 as const }, shapes: BENCH };
const SIT: Pose = { t: -92, th: 0, sh: 90, ua: 80, fa: 60 };
const CHAIR = [line(74, 123, 112, 123), line(92, 126, 92, 148, 4)];
const SEATED = { fix: 'hip' as const, at: [92, 112] as P, shapes: CHAIR };
const BACKREST = [...CHAIR, line(78, 120, 76, 72)];

const curl = (extra: Partial<Movement> = {}): Movement => ({ a: { ...STAND, fa: 82 }, b: { ...STAND, ua: 84, fa: -62 }, fix: 'foot', at: FEET, load: 'dumbbell', ...extra });
const squat = (a: Partial<Pose>, b: Partial<Pose>, extra: Partial<Movement>): Movement => ({
  a: { t: -88, th: 90, sh: 90, ua: 0, fa: 0, ...a },
  b: { t: -62, th: 6, sh: 112, ua: 0, fa: 0, ...b },
  fix: 'foot',
  at: FEET,
  load: 'barbell',
  ...extra,
});
const hinge = (b: Pose, extra: Partial<Movement> = {}): Movement => ({ a: { ...STAND, ua: 88, fa: 88 }, b, fix: 'foot', at: FEET, load: 'barbell', ...extra });
const lunge = (extra: Partial<Movement> = {}): Movement => ({
  a: { t: -88, th: 50, sh: 95, ua: 92, fa: 88 },
  b: { t: -84, th: 14, sh: 92, ua: 92, fa: 88 },
  fix: 'foot',
  at: [120, 146],
  foot2: { at: [64, 143], bend: -1 },
  load: 'dumbbell',
  ...extra,
});
const PRESS_LOW: Partial<Pose> = { ua: 62, fa: -82 };
const PRESS_TOP: Partial<Pose> = { ua: -84, fa: -92 };

export const PATTERNS: Record<Pattern, Movement> = {
  squat: squat({ ua: 118, fa: -62 }, { ua: 138, fa: -34 }, { loadAt: 'shoulder' }),
  leg_press: {
    a: { t: 222, th: -58, sh: 28, ua: 70, fa: 30, ft: -58 },
    b: { t: 222, th: -34, sh: -24, ua: 70, fa: 30, ft: -112 },
    fix: 'hip',
    at: [78, 124],
    platform: true,
    shapes: [line(68, 134, 38, 92), line(66, 136, 92, 136), line(80, 138, 80, 148, 4)],
  },
  lunge: lunge(),
  hinge: hinge({ t: -14, th: 64, sh: 96, ua: 92, fa: 90 }),
  hip_thrust: {
    a: { t: 211, th: 0, sh: 90, ua: 34, fa: 10, hd: 235 },
    b: { t: 182, th: 0, sh: 90, ua: 10, fa: 0, hd: 215 },
    fix: 'shoulder',
    at: [60, 104],
    foot: { at: [138, 146], bend: -1 },
    load: 'barbell',
    loadAt: 'hip',
    shapes: [box(36, 114, 34, 34)],
  },
  leg_extension: { a: { ...SIT, sh: 96, ft: 10 }, b: { ...SIT, sh: 4, ft: -80 }, ...SEATED, shapes: BACKREST },
  leg_curl: {
    a: { t: 180, th: 0, sh: 4, ua: 80, fa: 178, ft: 50 },
    b: { t: 180, th: 0, sh: -104, ua: 80, fa: 178, ft: -50 },
    fix: 'hip',
    at: [96, 98],
    prone: true,
    shapes: [line(46, 110, 130, 110), line(60, 113, 60, 148, 4), line(118, 113, 118, 148, 4)],
  },
  calf_raise: { a: { ...STAND, ft: -14 }, b: { ...STAND, ft: 46 }, fix: 'toe', at: [106, 138], shapes: [box(100, 140, 34, 10)], ms: 900 },
  bench_press: { a: { ...LIE, hd: 176 }, b: { ...LIE, hd: 176, ua: 42, fa: -106 }, ...LYING, load: 'barbell' },
  incline_press: {
    a: { t: 226, th: 10, sh: 80, ua: -88, fa: -90 },
    b: { t: 226, th: 10, sh: 80, ua: 58, fa: -92 },
    fix: 'hip',
    at: [110, 114],
    foot: { at: [146, 146], bend: -1 },
    load: 'barbell',
    shapes: [line(103, 124, 68, 88), line(100, 125, 126, 125), line(110, 128, 110, 148, 4)],
  },
  fly: {
    a: { ...STAND, ua: -14, fa: -26 },
    b: { ...STAND, ua: 62, fa: 132 },
    front: true,
    fix: 'hip',
    at: [100, 86],
    load: 'handle',
    cable: [176, 14],
  },
  pushup: {
    a: { t: 202.5, th: 22.5, sh: 22.5, ua: 90, fa: 90, ft: 78 },
    b: { t: 186, th: 6, sh: 6, ua: 90, fa: 90, ft: 78 },
    fix: 'foot',
    at: [160, 140],
    hand: { at: [66, 146], bend: -1 },
    prone: true,
  },
  dip: {
    a: { t: -86, th: 84, sh: 140, ua: 90, fa: 90, ft: 60 },
    b: { t: -74, th: 84, sh: 172, ua: 90, fa: 90, ft: 60 },
    fix: 'shoulder',
    at: [100, 48],
    at2: [108, 72],
    hand: { at: [100, 88], bend: -1 },
    shapes: [line(66, 92, 134, 92, 5), line(70, 95, 70, 148, 4), line(130, 95, 130, 148, 4)],
  },
  overhead_press: { a: { ...SIT, ...PRESS_LOW }, b: { ...SIT, ...PRESS_TOP }, ...SEATED, shapes: BACKREST, load: 'dumbbell' },
  lateral_raise: { a: { ...STAND, ua: 82, fa: 86 }, b: { ...STAND, ua: 0, fa: 4 }, front: true, fix: 'hip', at: [100, 86], load: 'dumbbell' },
  rear_fly: {
    a: { t: -18, th: 66, sh: 98, ua: 90, fa: 88, arm: 1 },
    b: { t: -18, th: 66, sh: 98, ua: 150, fa: 140, arm: 0.62 },
    fix: 'foot',
    at: FEET,
    load: 'dumbbell',
  },
  pulldown: { a: { ...SIT, t: -92, ua: -66, fa: -78 }, b: { ...SIT, t: -104, ua: 88, fa: -66 }, ...SEATED, load: 'handle', cable: [112, 6] },
  pullup: {
    a: { t: -92, th: 92, sh: 156, ua: -90, fa: -90, ft: 60 },
    b: { t: -98, th: 88, sh: 150, ua: -90, fa: -90, ft: 60 },
    fix: 'shoulder',
    at: [96, 54],
    at2: [92, 30],
    hand: { at: [100, 14], bend: 1 },
    shapes: [line(64, 12, 136, 12, 5)],
  },
  row: {
    a: { t: -76, th: 0, sh: 20, ua: 26, fa: 8, ft: -70 },
    b: { t: -94, th: 0, sh: 20, ua: 128, fa: 4, ft: -70 },
    fix: 'hip',
    at: [78, 116],
    foot: { at: [134, 124], bend: -1 },
    load: 'handle',
    cable: [190, 92],
    shapes: [line(58, 128, 104, 128), line(80, 131, 80, 148, 4), line(148, 106, 144, 140, 5)],
  },
  curl: curl(),
  pushdown: { a: { ...STAND, t: -84, ua: 98, fa: -28 }, b: { ...STAND, t: -84, ua: 94, fa: 78 }, fix: 'foot', at: FEET, load: 'handle', cable: [124, 8] },
  overhead_extension: {
    a: { ...STAND, t: -82, ua: -72, fa: -214 },
    b: { ...STAND, t: -82, ua: -66, fa: -58 },
    fix: 'foot',
    at: FEET,
    load: 'handle',
    cable: [40, 120],
  },
  crunch: {
    a: { t: 180, th: -40, sh: 60, ua: 200, fa: 60, hd: 184 },
    b: { t: 212, th: -40, sh: 60, ua: 232, fa: 92, hd: 236 },
    fix: 'hip',
    at: [104, 138],
    foot: { at: [144, 146], bend: -1 },
  },
  plank: {
    a: { t: 190.5, th: 10.5, sh: 10.5, ua: 88, fa: 180, ft: 80 },
    b: { t: 192, th: 9, sh: 10.5, ua: 88, fa: 180, ft: 80 },
    fix: 'foot',
    at: [162, 140],
    prone: true,
    ms: 1600,
  },
  shrug: { a: { ...STAND, ua: 84, fa: 88 }, b: { ...STAND, ua: 84, fa: 88, up: 9 }, front: true, fix: 'hip', at: [100, 86], load: 'dumbbell', ms: 800 },
};

// Aynı kalıptaki hareketlerin birbirinden ayrılan çizimleri; hareket kimliğiyle eşleşir.
const FRONT_RACK: Partial<Pose> = { ua: 40, fa: -118 };
export const MOVEMENTS: Record<string, Movement> = {
  db_bench_press: { ...PATTERNS.bench_press, load: 'dumbbell' },
  db_shoulder_press: PATTERNS.overhead_press,
  overhead_press: { a: { ...STAND, ...PRESS_LOW }, b: { ...STAND, ...PRESS_TOP }, fix: 'foot', at: FEET, load: 'barbell' },
  arnold_press: { a: { ...SIT, ua: 70, fa: -96 }, b: { ...SIT, ...PRESS_TOP }, ...SEATED, shapes: BACKREST, load: 'dumbbell' },
  front_raise: { a: { ...STAND, ua: 86, fa: 86 }, b: { ...STAND, ua: -4, fa: -6 }, fix: 'foot', at: FEET, load: 'dumbbell' },
  upright_row: { a: { ...STAND, ua: 84, fa: 128 }, b: { ...STAND, ua: -12, fa: 146 }, front: true, fix: 'hip', at: [100, 86], load: 'handle' },
  cable_lateral: { ...PATTERNS.lateral_raise, load: 'handle', cable: [30, 144], oneArm: true },
  face_pull: {
    a: { ...STAND, t: -92, ua: -8, fa: -10 },
    b: { ...STAND, t: -96, ua: -30, fa: -8, arm: 0.45 },
    fix: 'foot',
    at: FEET,
    load: 'handle',
    cable: [182, 34],
  },
  straight_arm_pulldown: { a: { ...STAND, t: -72, ua: -34, fa: -30 }, b: { ...STAND, t: -72, ua: 84, fa: 78 }, fix: 'foot', at: [86, 146], load: 'handle', cable: [168, 8] },
  db_row: {
    a: { t: -14, th: 72, sh: 98, ua: 90, fa: 88, ua2: 74, fa2: 92 },
    b: { t: -14, th: 72, sh: 98, ua: 186, fa: 84, ua2: 74, fa2: 92 },
    fix: 'foot',
    at: [84, 146],
    load: 'dumbbell',
    shapes: [line(116, 118, 172, 118), line(126, 121, 126, 148, 4), line(162, 121, 162, 148, 4)],
  },
  db_pullover: { a: { ...LIE, ua: -84, fa: -88, hd: 176 }, b: { ...LIE, ua: -176, fa: -190, hd: 176 }, ...LYING, load: 'dumbbell' },
  inverted_row: {
    a: { t: 188, th: 8, sh: 8, ua: -90, fa: -90, ft: -70 },
    b: { t: 203, th: 23, sh: 23, ua: -90, fa: -90, ft: -70 },
    fix: 'foot',
    at: [160, 142],
    hand: { at: [66, 88], bend: -1 },
    shapes: [line(66, 88, 66, 20, 4), line(40, 18, 92, 18, 5)],
  },
  deadlift: hinge({ t: -24, th: 28, sh: 108, ua: 88, fa: 90 }),
  sumo_deadlift: hinge({ t: -40, th: 14, sh: 100, ua: 92, fa: 90 }),
  barbell_curl: curl({ load: 'barbell' }),
  ez_bar_curl: curl({ load: 'barbell' }),
  cable_curl: curl({ load: 'handle', cable: [150, 144] }),
  concentration_curl: {
    a: { t: -56, th: 0, sh: 90, ua: 88, fa: 84 },
    b: { t: -56, th: 0, sh: 90, ua: 88, fa: -48 },
    ...SEATED,
    load: 'dumbbell',
  },
  skullcrusher: { a: { ...LIE, ua: -96, fa: -90, hd: 176 }, b: { ...LIE, ua: -104, fa: -204, hd: 176 }, ...LYING, load: 'barbell' },
  goblet_squat: squat({ ua: 64, fa: -64 }, { t: -72, ua: 72, fa: -52 }, { load: 'dumbbell' }),
  front_squat: squat(FRONT_RACK, { t: -74, ...FRONT_RACK }, { load: 'barbell' }),
  bulgarian_split_squat: lunge({ foot2: { at: [58, 122], bend: -1 }, shapes: [box(34, 126, 34, 22)] }),
  step_up: {
    a: { t: -76, th: 24, sh: 95, ua: 92, fa: 86, th2: 92, sh2: 92 },
    b: { t: -88, th: 90, sh: 90, ua: 92, fa: 86, th2: 88, sh2: 112 },
    fix: 'foot',
    at: [116, 126],
    load: 'dumbbell',
    shapes: [box(98, 130, 50, 18)],
  },
  seated_leg_curl: { a: { ...SIT, sh: 6, ft: -80 }, b: { ...SIT, sh: 112, ft: 20 }, ...SEATED, shapes: BACKREST },
  glute_bridge: {
    a: { t: 180, th: -30, sh: 60, ua: 20, fa: 4, hd: 180 },
    b: { t: 148, th: 0, sh: 90, ua: 12, fa: 6, hd: 180 },
    fix: 'shoulder',
    at: [58, 138],
    foot: { at: [132, 146], bend: -1 },
  },
  cable_kickback: {
    a: { t: -72, th: 84, sh: 96, ua: 40, fa: 4, th2: 90, sh2: 90 },
    b: { t: -62, th: 146, sh: 152, ua: 40, fa: 4, th2: 90, sh2: 90, ft: 60 },
    fix: 'hip',
    at: [92, 85],
    shapes: [line(146, 40, 146, 148, 5)],
  },
  lying_leg_raise: { a: { t: 180, th: -4, sh: -2, ua: 14, fa: 4, ft: -80 }, b: { t: 180, th: -84, sh: -84, ua: 14, fa: 4, ft: -170 }, fix: 'hip', at: [92, 138] },
  hanging_leg_raise: {
    a: { t: -90, th: 82, sh: 134, ua: -90, fa: -90, ft: 60 },
    b: { t: -98, th: -4, sh: 6, ua: -90, fa: -90, ft: -60 },
    fix: 'shoulder',
    at: [92, 54],
    hand: { at: [94, 14], bend: 1 },
    shapes: [line(60, 12, 132, 12, 5)],
  },
  mountain_climber: {
    a: { t: 202.5, th: 22.5, sh: 22.5, ua: 90, fa: 90, ft: 78, th2: 160, sh2: 32 },
    b: { t: 202.5, th: 160, sh: 32, ua: 90, fa: 90, ft: 78, th2: 22.5, sh2: 22.5 },
    fix: 'hip',
    at: [103.6, 117],
    hand: { at: [66, 146], bend: 1 },
    prone: true,
    ms: 500,
  },
  side_plank: { ...PATTERNS.plank, a: { ...PATTERNS.plank.a, ua2: -88, fa2: -90 }, b: { ...PATTERNS.plank.b, ua2: -88, fa2: -90 } },
};

export type Figure = {
  hip: P; shoulder: P; head: P; elbow: P; hand: P; knee: P; ankle: P; toe: P;
  elbow2: P; hand2: P; knee2: P; ankle2: P; toe2: P;
  // Sadece önden görünüşte anlamlı: ikinci omuz, boyun ve gövdenin iki kenarı.
  shoulder2: P; neck: P; hipR: P; hipL: P; ribR: P; ribL: P;
};

function pol(from: P, deg: number, len: number): P {
  'worklet';
  const r = (deg * Math.PI) / 180;
  return [from[0] + Math.cos(r) * len, from[1] + Math.sin(r) * len];
}
function mix(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}
// İki kemikli eklem: uç noktaya yetişmek için ara eklemin yeri. Uzaksa kemik düz uzanır.
function joint(from: P, to: P, l1: number, l2: number, bend: number): [P, P] {
  'worklet';
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const k = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const mid: P = [from[0] + Math.cos(base + bend * k) * l1, from[1] + Math.sin(base + bend * k) * l1];
  return [mid, [from[0] + Math.cos(base) * d, from[1] + Math.sin(base) * d]];
}

export function solve(m: Movement, k: number): Figure {
  'worklet';
  const { a, b } = m;
  const t = mix(a.t, b.t, k);
  const th = mix(a.th, b.th, k);
  const sh = mix(a.sh, b.sh, k);
  const ua = mix(a.ua, b.ua, k);
  const fa = mix(a.fa, b.fa, k);
  const ft = mix(a.ft ?? 0, b.ft ?? 0, k);
  const arm = mix(a.arm ?? 1, b.arm ?? 1, k);
  const at: P = m.at2 ? [mix(m.at[0], m.at2[0], k), mix(m.at[1], m.at2[1], k)] : m.at;
  const O: P = [0, 0];

  if (m.front) {
    const up = mix(a.up ?? 0, b.up ?? 0, k);
    const hip = at;
    const neck: P = [hip[0], hip[1] - BONE.torso];
    const s1: P = [neck[0] + FRONT.shoulder, neck[1] - up + 2];
    const s2: P = [neck[0] - FRONT.shoulder, neck[1] - up + 2];
    const e1 = pol(s1, ua, BONE.ua);
    const e2 = m.oneArm ? pol(s2, 100, BONE.ua) : pol(s2, 180 - ua, BONE.ua);
    const k1 = pol([hip[0] + FRONT.hip, hip[1]], 86, BONE.th);
    const k2 = pol([hip[0] - FRONT.hip, hip[1]], 94, BONE.th);
    const a1 = pol(k1, 88, BONE.sh);
    const a2 = pol(k2, 92, BONE.sh);
    return {
      hip, shoulder: s1, head: [neck[0], neck[1] - BONE.neck], elbow: e1, hand: pol(e1, fa, BONE.fa), knee: k1, ankle: a1, toe: [a1[0] + 5, a1[1] + 1],
      elbow2: e2, hand2: m.oneArm ? pol(e2, 60, BONE.fa) : pol(e2, 180 - fa, BONE.fa), knee2: k2, ankle2: a2, toe2: [a2[0] - 5, a2[1] + 1],
      shoulder2: s2, neck: [hip[0], neck[1] - up - 5], hipR: [hip[0] + 7, hip[1]], hipL: [hip[0] - 7, hip[1]], ribR: [hip[0] + 9, neck[1] + 11], ribL: [hip[0] - 9, neck[1] + 11],
    };
  }

  // Önce kalça 0,0 kabul edilir, sonra sabit eklem yerine gelecek kadar kaydırılır.
  let anchor: P = O;
  if (m.fix === 'shoulder') anchor = pol(O, t, BONE.torso);
  else if (m.fix !== 'hip') {
    anchor = pol(pol(O, th, BONE.th), sh, BONE.sh);
    if (m.fix === 'toe') anchor = pol(anchor, ft, BONE.foot);
  }
  const hip: P = [at[0] - anchor[0], at[1] - anchor[1]];
  const shoulder = pol(hip, t, BONE.torso);
  const head = pol(shoulder, mix(a.hd ?? a.t, b.hd ?? b.t, k), BONE.neck);
  let knee = pol(hip, th, BONE.th);
  let ankle = pol(knee, sh, BONE.sh);
  if (m.foot) [knee, ankle] = joint(hip, m.foot.at, BONE.th, BONE.sh, m.foot.bend);
  let elbow = pol(shoulder, ua, BONE.ua * arm);
  let hand = pol(elbow, fa, BONE.fa * arm);
  if (m.hand) [elbow, hand] = joint(shoulder, m.hand.at, BONE.ua, BONE.fa, m.hand.bend);
  let knee2 = knee;
  let ankle2 = ankle;
  if (m.foot2) [knee2, ankle2] = joint(hip, m.foot2.at, BONE.th, BONE.sh, m.foot2.bend);
  else if (a.th2 != null) {
    knee2 = pol(hip, mix(a.th2, b.th2 ?? a.th2, k), BONE.th);
    ankle2 = pol(knee2, mix(a.sh2 ?? 90, b.sh2 ?? 90, k), BONE.sh);
  }
  let elbow2 = elbow;
  let hand2 = hand;
  if (a.ua2 != null) {
    elbow2 = pol(shoulder, mix(a.ua2, b.ua2 ?? a.ua2, k), BONE.ua);
    hand2 = pol(elbow2, mix(a.fa2 ?? 90, b.fa2 ?? 90, k), BONE.fa);
  }
  const ft2 = m.foot2 ? 60 : a.th2 != null && !m.prone ? 0 : ft;
  return {
    hip, shoulder, head, elbow, hand, knee, ankle, toe: pol(ankle, ft, BONE.foot), elbow2, hand2, knee2, ankle2, toe2: pol(ankle2, ft2, BONE.foot), shoulder2: shoulder, neck: shoulder, hipR: hip, hipL: hip, ribR: shoulder, ribL: shoulder,
  };
}
