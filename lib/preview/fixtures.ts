// Önizleme modu için örnek veriler. Tarihler bugüne göre üretilir, böylece "bugün", "bu hafta"
// gibi alanlar her zaman dolu görünür. Gerçek kullanıcı verisi yoktur.
// lib/store.ts'teki ile aynı; store -> supabase -> burası döngüsü olmasın diye kopyalandı.
const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

const ME = '00000000-0000-4000-8000-000000000001';
const iso = (daysBack: number, hour = 18, min = 0) => {
  const d = daysAgo(daysBack);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};
const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export const PREVIEW_USER = {
  id: ME,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'onizleme@kagainz.app',
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: iso(120),
};

// Adres satırından önizleme ayarları: ?previewTier=max (paketi değiştir), ?previewEmpty=checkins,form_checks (boş durum).
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
const myTier = ['free', 'pro', 'plus', 'max'].includes(params.get('previewTier') ?? '')
  ? params.get('previewTier')!
  : 'pro';
const emptyTables = new Set((params.get('previewEmpty') ?? '').split(',').filter(Boolean));
// ?previewWorkout=1: yarısı yapılmış, süren bir antrenman (antrenman kayıt ekranı için).
const wantActiveWorkout = params.get('previewWorkout') === '1';
// ?previewRole=coach: koç hesabı (koç paneli ekranları için).
// Web önizlemesinde (EXPO_PUBLIC_DEMO=1) ziyaretçi hep üyedir; koç ekranları gösterilmez.
const isDemo = process.env.EXPO_PUBLIC_DEMO === '1';
const myRole = !isDemo && params.get('previewRole') === 'coach' ? 'coach' : 'member';
// Ziyaretçinin örnek kullanıcı adı; ekran görüntülerinde eskisi gibi 'berat'.
const MY_NAME = isDemo ? 'sporcu' : 'berat';

// ?previewNew=1: kayıt sorularını az önce bitirmiş, henüz hiç kaydı olmayan üye (ilk giriş turu için).
const isNew = params.get('previewNew') === '1';

// ---- Kişiler ----
export const people = [
  {
    id: ME,
    username: MY_NAME,
    tier: myTier,
    role: myRole,
    xp: isNew ? 0 : 4820,
    avatar_url: null,
    created_at: isNew ? minsAgo(5) : iso(120),
  },
  {
    id: 'u-2',
    username: 'mert.lifts',
    tier: 'plus',
    store_tier: 'plus',
    coach_tier: 'pro',
    role: 'member',
    xp: 6110,
    avatar_url: null,
    created_at: iso(200),
  },
  { id: 'u-3', username: 'elif_fit', tier: 'pro', role: 'member', xp: 3950, avatar_url: null, created_at: iso(90) },
  { id: 'u-4', username: 'coach.kaan', tier: 'max', role: 'coach', xp: 12400, avatar_url: null, created_at: iso(400) },
  { id: 'u-5', username: 'zeynep.run', tier: 'free', role: 'member', xp: 1880, avatar_url: null, created_at: iso(40) },
  { id: 'u-6', username: 'baris_gym', tier: 'free', role: 'member', xp: 2630, avatar_url: null, created_at: iso(60) },
];

// ---- Antrenmanlar ----
type Set_ = { kg: number | null; reps: number | null; done: boolean; type?: 'warmup' | 'normal' };
const sets = (kg: number, reps: number[], warm = false): Set_[] => [
  ...(warm ? [{ kg: Math.round(kg * 0.5), reps: 10, done: true, type: 'warmup' as const }] : []),
  ...reps.map((r) => ({ kg, reps: r, done: true })),
];
const PLAN: { title: string; ex: [string, number, number[]][] }[] = [
  {
    title: 'Push',
    ex: [
      ['bench_press', 80, [8, 8, 7]],
      ['incline_db_press', 30, [10, 9, 8]],
      ['lateral_raise', 12, [15, 14, 12]],
      ['triceps_pushdown', 32, [12, 12, 10]],
    ],
  },
  {
    title: 'Pull',
    ex: [
      ['lat_pulldown', 65, [10, 10, 9]],
      ['barbell_row', 70, [8, 8, 8]],
      ['face_pull', 25, [15, 15, 14]],
      ['barbell_curl', 32, [10, 9, 8]],
    ],
  },
  {
    title: 'Legs',
    ex: [
      ['squat', 100, [6, 6, 5]],
      ['rdl', 90, [8, 8, 8]],
      ['leg_extension', 55, [12, 12, 11]],
      ['standing_calf_raise', 70, [15, 14, 13]],
    ],
  },
];
const WORKOUT_DAYS = [1, 2, 4, 6, 8, 9, 11, 13, 15, 16, 18, 20, 22, 23, 25, 27];
export const workouts = WORKOUT_DAYS.map((back, i) => {
  const p = PLAN[i % 3];
  const bump = Math.floor((WORKOUT_DAYS.length - 1 - i) / 3) * 2.5; // yeni antrenmanlar biraz daha ağır
  const exercises = p.ex.map(([id, kg, reps], j) => ({
    exerciseId: id,
    target: { sets: 3, reps: '8-12' },
    sets: sets(kg + (j === 0 ? bump : 0), reps, j === 0),
  }));
  const volume = exercises.reduce(
    (n, e) => n + e.sets.reduce((m, s) => m + (s.type === 'warmup' ? 0 : (s.kg ?? 0) * (s.reps ?? 0)), 0),
    0,
  );
  return {
    id: `w-${back}`,
    title: p.title,
    startedAt: iso(back, 18, 5),
    endedAt: iso(back, 19, 12),
    lastActiveAt: iso(back, 19, 12),
    exercises,
    volume,
    prs:
      i === 0
        ? [
            {
              exerciseId: exercises[0].exerciseId,
              kg: exercises[0].sets[1].kg ?? 0,
              reps: 8,
              e1rm: 0,
              kind: 'weight' as const,
              prev: { kg: (exercises[0].sets[1].kg ?? 0) - 2.5, reps: 8 },
            },
          ]
        : [],
  };
});

const records = {
  bench_press: { kg: 92.5, reps: 8, e1rm: 117.2, at: iso(1) },
  squat: { kg: 112.5, reps: 6, e1rm: 135, at: iso(4) },
  rdl: { kg: 100, reps: 8, e1rm: 127, at: iso(4) },
  lat_pulldown: { kg: 72.5, reps: 10, e1rm: 96.7, at: iso(2) },
  barbell_row: { kg: 77.5, reps: 8, e1rm: 98.2, at: iso(2) },
};

// ---- Beslenme ----
const today = dayKey();
const todayLog = [
  {
    id: 'l1',
    text: '3 yumurta + 2 dilim tam buğday ekmek',
    macros: { kcal: 410, protein: 26, fat: 21, carb: 30 },
    at: iso(0, 8, 30),
    meal: 'breakfast',
    source: 'search',
  },
  {
    id: 'l2',
    text: 'Tavuk göğsü 200 g, pirinç pilavı 150 g',
    macros: { kcal: 620, protein: 58, fat: 9, carb: 72 },
    at: iso(0, 13, 10),
    meal: 'lunch',
    source: 'search',
  },
  {
    id: 'l3',
    text: 'Protein shake (1 ölçek) + muz',
    macros: { kcal: 250, protein: 27, fat: 3, carb: 30 },
    at: iso(0, 16, 40),
    meal: 'snack',
    source: 'favorite',
  },
];

// Geçmiş günler: her öğünde birkaç sabit seçenek döner, böylece "sık yediklerin" gerçekçi dolar.
const PAST: [string, string, number, number][] = [
  ['breakfast', '80 g yulaf, 200 ml süt', 420, 19],
  ['breakfast', '3 yumurta, 2 dilim ekmek', 410, 26],
  ['lunch', '200 g tavuk göğsü, 150 g pilav', 520, 65],
  ['lunch', '1 kase mercimek çorbası, 1 kase yoğurt', 390, 21],
  ['dinner', '150 g somon, 1 kase salata', 430, 34],
  ['dinner', '150 g köfte, 1 kase cacık', 480, 36],
  ['dinner', '1 porsiyon kuru fasulye', 340, 18],
  ['snack', '1 ölçek whey, 1 muz', 225, 26],
];
function pastLog(back: number) {
  const pick = (meal: string) => {
    const list = PAST.filter((p) => p[0] === meal);
    return list[(back % 3 === 0 ? 1 : 0) % list.length];
  };
  const logs = ['breakfast', 'lunch', 'dinner', 'snack'].map(pick);
  if (back % 5 === 0) logs[2] = PAST[6];
  return logs.map(([meal, text, kcal, protein], i) => ({
    id: `p${back}-${i}`,
    text,
    macros: { kcal: kcal + ((back * 37) % 90), protein, fat: Math.round(kcal * 0.032), carb: Math.round(kcal * 0.1) },
    at: iso(back, 9 + i * 4),
    meal,
  }));
}

// ---- Kilo ----
const weights = Array.from({ length: 10 }, (_, i) => {
  const back = 45 - i * 5;
  return { day: dayKey(daysAgo(back)), kg: Math.round((82.4 - i * 0.42 + (i % 2 ? 0.2 : 0)) * 10) / 10 };
});

// ---- Aktivite / seri ----
const activity: Record<string, { m?: number; w?: number; p?: boolean; h?: boolean }> = {};
for (let back = 0; back < 35; back++) {
  if (back === 12 || back === 19) continue; // birkaç boş gün
  activity[dayKey(daysAgo(back))] = {
    m: back === 0 ? 3 : 3 + (back % 2),
    w: WORKOUT_DAYS.includes(back) ? 1 : 0,
    p: back % 3 !== 0,
    h: back % 4 !== 0,
  };
}

// AsyncStorage'a (web'de localStorage) yazılacak anahtarlar. lib/store.ts önüne "kagainz:" ekler.
// Süren antrenman: ilk hareketin setleri bitmiş, ikincinin yarısı yapılmış.
export function activeWorkout() {
  const p = PLAN[0];
  const exercises = p.ex.map(([id, kg, reps], j) => ({
    exerciseId: id,
    target: { sets: 3, reps: '8-12' },
    sets: sets(kg, reps, j === 0).map((s, k) => ({ ...s, done: j === 0 || (j === 1 && k < 2) })),
  }));
  return { id: 'w-aktif', title: p.title, startedAt: minsAgo(26), lastActiveAt: minsAgo(1), exercises };
}

export function localSeed(): Record<string, unknown> {
  if (isNew)
    return {
      'device:lang': 'tr',
      'device:owner': ME,
      'device:onboarded': true,
      onboarded: true,
      body: { sex: 'male', age: 27, heightCm: 180, weightKg: 82, activity: 'moderate', goal: 'cut', targetKg: 76 },
      goals: { kcal: 2300, protein: 165, fat: 70, carb: 245 },
      weights: [{ day: dayKey(), kg: 82 }],
    };
  const seed: Record<string, unknown> = {
    'device:lang': 'tr',
    'device:owner': ME,
    'device:onboarded': true,
    body: { sex: 'male', age: 27, heightCm: 180, weightKg: 78.6, activity: 'moderate', goal: 'cut', targetKg: 75 },
    goals: { kcal: 2300, protein: 165, fat: 70, carb: 245 },
    weights,
    // Uygulama geçmişi eskiden yeniye tutar.
    workouts: [...workouts].sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
    records,
    activity,
    ...(wantActiveWorkout ? { 'workout:active': activeWorkout() } : {}),
    counters: {
      prs: 14,
      posts: 9,
      formChecks: 2,
      scans: 11,
      photos: 4,
      checkins: 3,
      kudos: 37,
      duelWins: 2,
      leagueUps: 1,
    },
    badges: Object.fromEntries(
      [
        'first_meal',
        'first_workout',
        'streak_3',
        'streak_7',
        'protein_day',
        'water_day',
        'first_post',
        'first_scan',
        'first_kudos',
        'pro_member',
        'meals_100',
        'workouts_10',
        'first_pr',
        'prs_10',
        'protein_7',
        'first_checkin',
        'first_form_check',
        'duel_win',
        'league_up',
        'streak_freeze',
        'max_member',
        'streak_100',
      ].map((id, i) => [id, iso(110 - i * 6)]),
    ),
    [`log:${today}`]: todayLog,
    [`water:${today}`]: 6,
    favorites: [{ id: 'f1', text: 'Protein shake (1 ölçek)', macros: { kcal: 120, protein: 24, fat: 1.5, carb: 3 } }],
    recent: todayLog.map(({ id, text, macros }) => ({ id, text, macros })),
  };
  for (let back = 1; back < 30; back++) {
    if (back === 12 || back === 19) continue;
    seed[`log:${dayKey(daysAgo(back))}`] = pastLog(back);
    seed[`water:${dayKey(daysAgo(back))}`] = 5 + (back % 4);
  }
  return seed;
}

// ---- Sohbet ----
const who = (id: string) => {
  const p = people.find((x) => x.id === id)!;
  return { username: p.username, role: p.role, avatar_url: p.avatar_url, xp: p.xp, tier: p.tier };
};
const msg = (id: number, user: string, mins: number, body: string, extra: Record<string, unknown> = {}) => ({
  id,
  room_id: 'antrenmanlar',
  user_id: user,
  body,
  kind: 'text',
  macros: null,
  meta: null,
  image_path: null,
  reply_to: null,
  pinned: false,
  hidden: false,
  created_at: minsAgo(mins),
  edited_at: null,
  deleted_at: null,
  client_id: null,
  profiles: who(user),
  ...extra,
});
export const messages = [
  msg(101, 'u-4', 95, 'Akşam grubu, bugün bacak günü olanlar burada mı? 🦵'),
  msg(102, 'u-2', 88, 'Buradayım hocam, squat 120 deneyeceğim bugün'),
  msg(103, 'u-3', 80, 'Ben de RDL ağırlıklı gideceğim, belim biraz hassas'),
  msg(104, 'u-4', 76, 'RDL yaparken bar bacağa yakın kalsın, kalçayı geriye it. Ağırlığı 2 hafta sabit tut.', {
    reply_to: 103,
  }),
  msg(105, 'u-2', 40, 'Bitti 💪', {
    kind: 'workout',
    meta: {
      title: 'Bacak günü',
      minutes: 64,
      sets: 16,
      volume: 9840,
      exercises: [
        { name: 'Squat', best: '120 kg × 5' },
        { name: 'Romanian deadlift', best: '100 kg × 8' },
        { name: 'Leg extension', best: '60 kg × 12' },
        { name: 'Standing calf raise', best: '80 kg × 15' },
      ],
      prs: ['Squat 120 kg'],
      heat: { quads: 7, glutes: 5, hamstrings: 4, calves: 3 },
    },
  }),
  msg(106, 'u-3', 34, 'Helal olsun, 120 temiz görünüyor!', { reply_to: 105 }),
  msg(107, ME, 20, 'Ben push yaptım, bench 90 × 8 geldi sonunda 🔥'),
  msg(108, 'u-6', 12, 'Yarın sabah 7de salona gelen var mı?'),
  msg(109, 'u-5', 4, 'Ben varım, kardiyo + karın yapacağım'),
];
const reactions = [
  { message_id: 105, user_id: 'u-3', emoji: '🔥' },
  { message_id: 105, user_id: 'u-4', emoji: '🔥' },
  { message_id: 105, user_id: ME, emoji: '💪' },
  { message_id: 104, user_id: 'u-3', emoji: '👏' },
  { message_id: 107, user_id: 'u-2', emoji: '🔥' },
  { message_id: 107, user_id: 'u-3', emoji: '👏' },
];

// ---- Sunucu tabloları (sahte) ----
// Check-in'ler: 8 hafta arayla üç kayıt, her birinde önden / yandan / arkadan örnek fotoğraf.
const checkins = [
  { back: 56, weight: 82.4, waist: 88, chest: 104, arm: 36, hip: 101, thigh: 60 },
  { back: 28, weight: 80.6, waist: 85.5, chest: 103, arm: 36.5, hip: 99, thigh: 59 },
  { back: 2, weight: 78.8, waist: 83, chest: 103, arm: 37, hip: 97.5, thigh: 58.5 },
].map((c, i) => ({
  id: `ci-${i}`,
  user_id: ME,
  week_start: dayKey(daysAgo(c.back + 3)),
  created_at: iso(c.back, 9),
  weight: c.weight,
  waist: c.waist,
  chest: c.chest,
  arm: c.arm,
  hip: c.hip,
  thigh: c.thigh,
  photos: ['front', 'side', 'back'].map((pose) => `${ME}/preview-${i}-${pose}.jpg`),
  note: null,
  coach_note: i === 1 ? 'Bel 2,5 cm inmiş, güzel gidiyor.' : null,
  reviewed_at: i === 1 ? iso(c.back - 1) : null,
}));

export function previewTables(): Record<string, Record<string, unknown>[]> {
  const all = tables();
  if (isNew) for (const t of ['notifications', 'league_status', 'checkins']) all[t] = [];
  for (const t of emptyTables) all[t] = [];
  return all;
}

// Panel > Geri bildirimler için örnek kayıtlar.
function feedbackRows() {
  const row = (id: number, kind: string, message: string, mins: number, extra: Record<string, unknown> = {}) => ({
    id,
    user_id: null,
    kind,
    message,
    contact: null,
    screen: null,
    source: 'app',
    platform: 'ios',
    app_version: '1.0.0',
    status: 'yeni',
    created_at: minsAgo(mins),
    profiles: null,
    ...extra,
  });
  return [
    row(6, 'oneri', 'Yemekleri favorilere ekleyebilsem çok iyi olur, her gün aynı kahvaltıyı tekrar arıyorum.', 12, {
      screen: 'Beslenme',
      user_id: 'u1',
      profiles: { username: 'elif_fit' },
    }),
    row(5, 'hata', 'Antrenmanı bitir deyince bir saniye ekran donuyor, sonra geçiyor.', 48, {
      screen: 'Antrenman',
      platform: 'android',
      user_id: 'u2',
      profiles: { username: 'mert.lifts' },
    }),
    row(4, 'sikayet', 'Lig bildirimleri akşam çok sık geliyor, günde bire indirilebilir mi?', 190, {
      screen: 'Topluluk',
      user_id: 'u3',
      profiles: { username: 'baris_gym' },
    }),
    row(3, 'oneri', 'Uygulamayı indirmeden denemek güzel, Android ne zaman gelecek?', 60 * 5, {
      source: 'web_onizleme',
      platform: 'web',
      contact: 'ornek@mail.com',
      app_version: null,
    }),
    row(2, 'oneri', 'Su hedefini kilogramıma göre otomatik ayarlasın.', 60 * 26, {
      screen: 'Bugün',
      status: 'okundu',
      user_id: 'u4',
      profiles: { username: 'zeynep.run' },
    }),
    row(1, 'hata', 'Karanlık modda kilo grafiğinin yazıları okunmuyordu.', 60 * 72, {
      screen: 'İlerleme',
      status: 'cozuldu',
      user_id: 'u1',
      profiles: { username: 'elif_fit' },
    }),
  ];
}

function tables(): Record<string, Record<string, unknown>[]> {
  return {
    checkins,
    feedback: feedbackRows(),
    form_checks: [],
    notifications: [
      [
        'Düello daveti',
        '@baris_gym seni 7 günlük düelloya çağırıyor. Kabul edersen hemen başlar.',
        { route: '/duel/b81f02ac', kind: 'duel_invite' },
        0,
        false,
      ],
      [
        'Seni geçti!',
        '@mert.lifts ligde seni geçti. Bir antrenmanla yerini geri al.',
        { route: '/league', kind: 'overtake' },
        0,
        false,
      ],
      [
        "Koçun check-in'ine yorum yaptı",
        'Bel çevresi iyi gidiyor, protein hedefini koru. Bu ay sırtta hacmi artır.',
        { route: '/checkin/1' },
        0,
        false,
      ],
      ['Düello bitti', '@elif_fit seni 188-142 geçti. Rövanş iste.', { route: '/duel', kind: 'duel_result' }, 1, true],
      ['Lig sonucu', '3. oldun, Elmas liginde kaldın.', { route: '/league', kind: 'league_result' }, 2, true],
      ['@zeynep.run 🔥', 'seni tebrik etti', { route: '/u/zeynep.run' }, 3, true],
      [
        'Yeni sezon ödülleri',
        'Aralık ayının ödülleri açıklandı.',
        { route: '/season', kind: 'broadcast', b: 1 },
        5,
        true,
      ],
    ].map(([title, body, data, days, read], i) => ({
      id: 100 - i,
      user_id: ME,
      title,
      body,
      data,
      created_at: iso(days as number, 9 - Math.min(i, 3)),
      read_at: read ? iso(days as number) : null,
    })),
    league_status: [{ user_id: ME, division: 3 }],
    profiles: people,
    user_data: Object.entries(localSeed())
      .filter(([k]) => !k.startsWith('device:'))
      .map(([key, value]) => ({ user_id: ME, key, value })),
    messages: messages.flatMap((m) => [
      m,
      ...['genel', 'ogunler', 'koca-sor', 'pro'].map((room) => ({ ...m, room_id: room })),
    ]),
    message_reactions: reactions,
    // Arkadaşlık örneği: mert ve elif arkadaş, baris istek göndermiş, kaan ve zeynep'e istek gitmiş.
    follows: [
      ...people
        .filter((p) => p.id !== ME && p.id !== 'u-6')
        .map((p) => ({
          follower_id: ME,
          followee_id: p.id,
          created_at: iso(30),
          user: { id: p.id, username: p.username, avatar_url: null, tier: p.tier },
        })),
      ...people
        .filter((p) => ['u-2', 'u-3', 'u-6'].includes(p.id))
        .map((p) => ({
          follower_id: p.id,
          followee_id: ME,
          created_at: iso(20),
          user: { id: p.id, username: p.username, avatar_url: null, tier: p.tier },
        })),
    ],
    blocks: [],
    message_hides: [],
    chat_reads: [],
    season_results: seasonResults,
    season_prizes: [1, 2, 3].map((place) => ({
      season: lastSeason,
      place,
      title: ['Kagainz tişört ve shaker', 'Kagainz shaker', 'Kagainz havlu'][place - 1],
      image_path: null,
    })),
    prize_claims: [
      {
        season: lastSeason,
        user_id: 'u-2',
        first_name: 'Mert',
        last_name: 'Yılmaz',
        phone: '5551234567',
        city: 'İstanbul',
        district: 'Kadıköy',
        address: 'Örnek Mah. Deneme Sok. No 1',
        status: 'shipped',
        tracking_code: 'YK123456',
      },
    ],
  };
}

// Geçen ayın sezon sonucu (koç panelindeki "Kazananlar ve kargo" için).
const lastSeason = (() => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
})();
const seasonResults = [
  { user_id: 'u-2', rank: 1, points: 1184, trophy: 'gold', prize: 'Kagainz tişört ve shaker' },
  { user_id: 'u-3', rank: 2, points: 1121, trophy: 'silver', prize: 'Kagainz shaker' },
  { user_id: 'u-6', rank: 3, points: 968, trophy: 'bronze', prize: 'Kagainz havlu' },
  { user_id: 'u-5', rank: 4, points: 902, trophy: 'finalist', prize: null },
].map((r) => ({
  ...r,
  season: lastSeason,
  profiles: { username: people.find((p) => p.id === r.user_id)?.username ?? null },
}));

const league = people
  .map((p, i) => ({
    rank: 0,
    user_id: p.id,
    username: p.username,
    avatar_url: null,
    tier: p.tier,
    points: [248, 286, 221, 0, 162, 188][i],
    is_me: p.id === ME,
    division: 3,
    size: 20,
    week: dayKey(daysAgo(new Date().getDay() || 7)),
  }))
  .filter((r) => r.points > 0)
  .concat(
    ['ayse.k', 'can_lifts', 'ozan', 'deniz.fit', 'melis_', 'emre.ptr'].map((u, i) => ({
      rank: 0,
      user_id: `x-${i}`,
      username: u,
      avatar_url: null,
      tier: 'free',
      points: 210 - i * 24,
      is_me: false,
      division: 3,
      size: 20,
      week: '',
    })),
  )
  .sort((a, b) => b.points - a.points)
  .map((r, i) => ({ ...r, rank: i + 1 }));

// Profil ızgarası için örnek gönderiler (fotoğraf: yerel çizim, video: oynatma simgeli kutu).
const samplePosts = [
  {
    id: 51,
    user_id: 'u-2',
    media_type: 'video',
    caption: '140 kg, 3 tekrar. Derinlik yeterli mi?',
    likes: 18,
    liked: true,
    created_at: minsAgo(60 * 5),
  },
  {
    id: 52,
    user_id: 'u-2',
    media_type: 'image',
    caption: 'Push günü bitti.',
    likes: 42,
    liked: false,
    created_at: minsAgo(60 * 26),
  },
  {
    id: 53,
    user_id: 'u-2',
    media_type: 'video',
    caption: 'Duraklamalı bench, 100 kg.',
    likes: 9,
    liked: false,
    created_at: minsAgo(60 * 50),
  },
  {
    id: 54,
    user_id: 'u-2',
    media_type: 'image',
    caption: '12 haftanın farkı.',
    likes: 77,
    liked: true,
    created_at: minsAgo(60 * 80),
  },
  {
    id: 55,
    user_id: 'u-2',
    media_type: 'video',
    caption: null,
    likes: 25,
    liked: false,
    created_at: minsAgo(60 * 120),
  },
  {
    id: 56,
    user_id: 'u-2',
    media_type: 'image',
    caption: 'Hazırlık öğünü.',
    likes: 13,
    liked: false,
    created_at: minsAgo(60 * 170),
  },
  {
    id: 61,
    user_id: ME,
    media_type: 'image',
    caption: 'Bacak günü.',
    likes: 11,
    liked: false,
    created_at: minsAgo(60 * 30),
  },
  {
    id: 62,
    user_id: ME,
    media_type: 'video',
    caption: 'Row formum nasıl?',
    likes: 6,
    liked: false,
    created_at: minsAgo(60 * 72),
  },
].map((x, i) => ({
  ...x,
  kind: 'post',
  media_path: x.media_type === 'image' ? `social-sample-${i % 4}` : `social-video-${i}`,
  pending: false,
}));

export function previewRpc(name: string, args?: Record<string, unknown>): unknown {
  if (isNew && ['my_league', 'my_duels', 'my_week_points'].includes(name)) return [];
  switch (name) {
    case 'room_previews':
      return [
        {
          room_id: 'duyurular',
          last_at: minsAgo(60 * 26),
          last_kind: 'text',
          last_body: 'Yeni sezon ödülleri açıklandı 🏆',
          last_user: 'coach.kaan',
          pinned_body: null,
        },
        {
          room_id: 'genel',
          last_at: minsAgo(9),
          last_kind: 'text',
          last_body: 'Günaydın, bugün kim ne çalışıyor?',
          last_user: 'elif_fit',
          pinned_body: null,
        },
        {
          room_id: 'ogunler',
          last_at: minsAgo(31),
          last_kind: 'meal',
          last_body: 'Tavuk, pilav, salata',
          last_user: 'baris_gym',
          pinned_body: null,
        },
        {
          room_id: 'antrenmanlar',
          last_at: minsAgo(4),
          last_kind: 'text',
          last_body: 'Ben varım, kardiyo + karın yapacağım',
          last_user: 'zeynep.run',
          pinned_body: null,
        },
        {
          room_id: 'koca-sor',
          last_at: minsAgo(140),
          last_kind: 'text',
          last_body: 'Deload haftası ne zaman yapılmalı?',
          last_user: 'mert.lifts',
          pinned_body: 'Soruların hafta içi 24 saat içinde yanıtlanır.',
        },
        {
          room_id: 'pro',
          last_at: minsAgo(55),
          last_kind: 'workout',
          last_body: 'Push günü',
          last_user: 'mert.lifts',
          pinned_body: null,
        },
      ];
    case 'room_unread':
      return [
        { room_id: 'genel', unread: 3, notify: 'mentions', last_read_id: 0 },
        { room_id: 'antrenmanlar', unread: 2, notify: 'all', last_read_id: 0 },
      ];
    case 'room_seen_upto':
      return 109;
    case 'public_profile': {
      const p = people.find((x) => x.username === args?.uname) ?? people[1];
      return [
        {
          ...p,
          streak: 23,
          week_workouts: 4,
          followers: 182,
          following: 64,
          is_following: p.id !== 'u-6',
          follows_me: ['u-2', 'u-3', 'u-6'].includes(p.id),
          kudos_today: false,
        },
      ];
    }
    case 'profile_posts':
      return samplePosts.filter((x) => x.user_id === args?.p_user);
    case 'post_detail': {
      const x = samplePosts.find((r) => r.id === Number(args?.p_id));
      const u = people.find((p) => p.id === x?.user_id);
      return x && u ? [{ ...x, username: u.username, avatar_url: null, tier: u.tier }] : [];
    }
    case 'profile_counts': {
      const mine = samplePosts.filter((x) => x.user_id === args?.p_user);
      return [
        {
          posts: mine.length,
          friends: args?.p_user === ME ? 2 : 38,
          has_story: args?.p_user !== 'u-6',
          story_unseen: args?.p_user === 'u-2',
        },
      ];
    }
    case 'story_rings':
      return ['u-2', 'u-3', 'u-5', 'u-4']
        .map((id, i) => ({ id, i, p: people.find((x) => x.id === id)! }))
        .map(({ id, i, p }) => ({
          user_id: id,
          username: p.username,
          avatar_url: null,
          tier: p.tier,
          stories: 2,
          unseen: i < 2 ? 2 : 0,
          last_at: minsAgo(30 + i * 40),
          is_me: false,
        }))
        .concat(
          params.get('previewNoStory') === '1'
            ? []
            : [
                {
                  user_id: ME,
                  username: MY_NAME,
                  avatar_url: null,
                  tier: myTier,
                  stories: 1,
                  unseen: 0,
                  last_at: minsAgo(120),
                  is_me: true,
                },
              ],
        )
        .sort((a, b) => Number(b.is_me) - Number(a.is_me));
    case 'user_stories': {
      const u = people.find((p) => p.id === args?.p_user) ?? people[1];
      const own = u.id === ME;
      return [0, 1].slice(0, own ? 1 : 2).map((i) => ({
        id: 900 + i,
        user_id: u.id,
        username: u.username,
        avatar_url: null,
        media_path: `social-sample-${own ? 2 : i}`,
        media_type: 'image',
        caption: own
          ? 'Bacak günü bitti, yarın dinlenme.'
          : i === 0
            ? 'Sabah 6, salon boş 💪'
            : 'Yeni rekor: 140 kg squat',
        created_at: minsAgo(own ? 120 : 90 - i * 50),
        expires_at: minsAgo(-600),
        likes: own ? 7 : 3,
        liked: i === 1,
        seen: own,
        views: own ? 24 : null,
        pending: false,
      }));
    }
    case 'story_viewers':
      return people
        .filter((p) => p.id !== ME)
        .map((p, i) => ({
          user_id: p.id,
          username: p.username,
          avatar_url: null,
          tier: p.tier,
          liked: i < 2,
          seen_at: minsAgo(20 + i * 7),
        }));
    case 'moderation_queue':
      return [
        {
          id: 71,
          user_id: 'u-6',
          username: 'baris_gym',
          kind: 'post',
          media_path: 'social-sample-3',
          media_type: 'image',
          caption: 'Takviye indirim kodu profilimde!',
          created_at: minsAgo(60 * 3),
          hidden: true,
          scan: null,
          reports: 3,
          reasons: ['spam'],
        },
        {
          id: 72,
          user_id: 'u-5',
          username: 'zeynep.run',
          kind: 'story',
          media_path: 'social-video-72',
          media_type: 'video',
          caption: null,
          created_at: minsAgo(60 * 6),
          hidden: false,
          scan: null,
          reports: 1,
          reasons: ['uygunsuz'],
        },
        {
          id: 73,
          user_id: 'u-3',
          username: 'elif_fit',
          kind: 'post',
          media_path: 'social-sample-1',
          media_type: 'image',
          caption: 'Plaj öncesi son hafta.',
          created_at: minsAgo(60 * 9),
          hidden: true,
          scan: 'review',
          reports: 0,
          reasons: [],
        },
      ];
    case 'friend_suggestions':
      return [
        { id: 'x-1', username: 'can_lifts', avatar_url: null, tier: 'pro', mutuals: 2 },
        { id: 'x-2', username: 'deniz.fit', avatar_url: null, tier: 'free', mutuals: 1 },
      ];
    case 'athlete_stats':
      if (args?.uid === ME)
        return {
          visible: true,
          workouts: 168,
          division: 3,
          week_points: 248,
          bests: [
            { e1rm: 147.5, updated_at: iso(2) },
            { e1rm: 105, updated_at: iso(4) },
            { e1rm: 180, updated_at: iso(12) },
          ],
          volume: Array.from({ length: 12 }, (_, i) => ({
            week: dayKey(daysAgo((11 - i) * 7)),
            volume: 16000 + ((i * 3119) % 8000),
            workouts: 3 + (i % 2),
          })),
        };
      return {
        visible: true,
        workouts: 214,
        division: 3,
        week_points: 286,
        bests: [
          { e1rm: 140, updated_at: iso(1) },
          { e1rm: 112.5, updated_at: iso(6) },
          { e1rm: 185, updated_at: iso(10) },
        ],
        volume: Array.from({ length: 12 }, (_, i) => ({
          week: dayKey(daysAgo((11 - i) * 7)),
          volume: 18000 + ((i * 3779) % 9000),
          workouts: 3 + (i % 3),
        })),
      };
    case 'leaderboard_top':
      // Meydan okuma listesinde podyum dışındayız: "kendi sıran üstte" satırı görünsün.
      if (args?.board === 'challenge')
        return league
          .filter((r) => !r.is_me)
          .slice(0, 6)
          .concat(league.filter((r) => r.is_me))
          .map((r, i) => ({
            rank: i + 1,
            user_id: r.user_id,
            username: r.username,
            avatar_url: null,
            tier: r.tier,
            value: 20 - i * 2,
            is_me: r.is_me,
          }));
      if (args?.board === 'week')
        return league.map((r) => ({
          rank: r.rank,
          user_id: r.user_id,
          username: r.username,
          avatar_url: null,
          tier: r.tier,
          value: r.points,
          is_me: r.is_me,
        }));
      return league.map((r) => ({
        rank: r.rank,
        user_id: r.user_id,
        username: r.username,
        avatar_url: null,
        tier: r.tier,
        value: Math.round(r.points / 12),
        is_me: r.is_me,
      }));
    case 'my_league':
      return league;
    case 'season_board':
      return [...league]
        .map((r) => ({ ...r, points: r.is_me ? 540 : r.points * 3 }))
        .sort((a, b) => b.points - a.points)
        .map((r, i) => ({ ...r, rank: i + 1 }));
    case 'my_week_points':
      return [
        { kind: 'workout', points: 120 },
        { kind: 'nutrition', points: 80 },
        { kind: 'weight', points: 12 },
        { kind: 'streak', points: 36 },
      ];
    case 'chat_divisions':
      return [
        { user_id: 'u-2', division: 3 },
        { user_id: 'u-3', division: 2 },
        { user_id: 'u-6', division: 1 },
      ];
    case 'my_duels': {
      // ?previewDuel=lost|won|draw: yeni bitmiş bir düello (sonuç ekranı için).
      const ended = params.get('previewDuel');
      const done = {
        created_at: iso(9),
        starts_at: iso(8),
        ends_at: iso(1),
        them_username: 'elif_fit',
        them_avatar: null,
        them_id: 'u-3',
        incoming: false,
      };
      return [
        {
          id: 3,
          code: 'b81f02ac',
          created_at: iso(0, 9),
          starts_at: null,
          ends_at: null,
          them_username: 'baris_gym',
          them_avatar: null,
          my_points: 0,
          their_points: 0,
          them_id: 'u-6',
          incoming: true,
        },
        {
          id: 1,
          code: 'KGZ7',
          created_at: iso(3),
          starts_at: iso(3),
          ends_at: iso(-4),
          them_username: 'mert.lifts',
          them_avatar: null,
          my_points: 186,
          their_points: 214,
          them_id: 'u-2',
          incoming: false,
        },
        ...(ended
          ? [
              {
                ...done,
                id: 2,
                code: 'aa11bb22',
                my_points: ended === 'lost' ? 142 : 188,
                their_points: ended === 'won' ? 142 : 188,
              },
            ]
          : []),
      ];
    }
    case 'my_league_result':
      return [];
    case 'setup_status':
      return {
        sql_0039: true,
        sql_0041: true,
        sql_0042: false,
        sql_0043: false,
        cron: true,
        cron_jobs: ['kagainz-week-close', 'kagainz-week-warn', 'kagainz-season-close', 'kagainz-broadcasts'],
        push_hook: false,
        push_tokens: 0,
      };
    case 'season_flags':
      return [
        { user_id: 'u-2', flagged: 0, workouts: 22 },
        { user_id: 'u-3', flagged: 3, workouts: 19 },
      ];
    default:
      return null;
  }
}
