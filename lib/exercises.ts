// Hareket kütüphanesi: çalışan kaslar (vücut haritasında parlar), hareket animasyonu tipi ve
// adım adım anlatım. free: true olanlar başlangıç programında; kütüphane
// Pro'ya geçse de (tiers.ts LIBRARY_FREE) ücretsiz üyede açık kalır.

export type Muscle =
  | 'chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'traps'
  | 'lats'
  | 'lower_back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export const MUSCLES: Record<Muscle, { name: string; group: MuscleGroup }> = {
  chest: { name: 'Göğüs', group: 'Göğüs' },
  front_delts: { name: 'Ön omuz', group: 'Omuz' },
  side_delts: { name: 'Yan omuz', group: 'Omuz' },
  rear_delts: { name: 'Arka omuz', group: 'Omuz' },
  biceps: { name: 'Ön kol (biceps)', group: 'Kol' },
  triceps: { name: 'Arka kol (triceps)', group: 'Kol' },
  forearms: { name: 'Önkol (bilek)', group: 'Kol' },
  abs: { name: 'Karın', group: 'Karın' },
  obliques: { name: 'Yan karın', group: 'Karın' },
  traps: { name: 'Trapez', group: 'Sırt' },
  lats: { name: 'Kanat (lat)', group: 'Sırt' },
  lower_back: { name: 'Bel', group: 'Sırt' },
  glutes: { name: 'Kalça', group: 'Bacak' },
  quads: { name: 'Ön bacak', group: 'Bacak' },
  hamstrings: { name: 'Arka bacak', group: 'Bacak' },
  adductors: { name: 'İç bacak', group: 'Bacak' },
  calves: { name: 'Kalf', group: 'Bacak' },
};

export type MuscleGroup = 'Göğüs' | 'Sırt' | 'Omuz' | 'Kol' | 'Bacak' | 'Karın';
export const GROUPS: MuscleGroup[] = ['Göğüs', 'Sırt', 'Omuz', 'Kol', 'Bacak', 'Karın'];

export type Pattern =
  | 'bench_press'
  | 'incline_press'
  | 'fly'
  | 'pushup'
  | 'dip'
  | 'overhead_press'
  | 'lateral_raise'
  | 'rear_fly'
  | 'pulldown'
  | 'pullup'
  | 'row'
  | 'curl'
  | 'pushdown'
  | 'overhead_extension'
  | 'squat'
  | 'leg_press'
  | 'lunge'
  | 'hinge'
  | 'hip_thrust'
  | 'leg_extension'
  | 'leg_curl'
  | 'calf_raise'
  | 'crunch'
  | 'plank'
  | 'shrug';

export type Equipment = 'Barbell' | 'Dumbbell' | 'Makine' | 'Kablo' | 'Vücut ağırlığı' | 'Smith';

export type Exercise = {
  id: string;
  // name: Türkçe adı (aramada ve hareket sayfasında alt başlık). trName: uygulamada gösterilen İngilizce adı.
  name: string;
  trName: string;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: Equipment;
  pattern: Pattern;
  steps: string[];
  tip: string;
  free?: boolean;
};

export const EXERCISES: Exercise[] = [
  // Göğüs
  {
    id: 'bench_press',
    name: 'Düz bench press',
    trName: 'Barbell bench press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Barbell',
    pattern: 'bench_press',
    steps: [
      'Sehpaya uzan, gözlerin barın hizasında olsun. Kürek kemiklerini geriye ve aşağı sık.',
      'Barı omuz genişliğinden biraz geniş tut, kilitli kollarla raftan al.',
      'Kontrollü şekilde göğsünün alt kısmına indir, dirsekler gövdeye ~45° açıda.',
      'Ayaklarla yere basarak barı yukarı it, tepede kolları tam kilitleme.',
    ],
    tip: 'Kalçanı sehpadan kaldırma; sırtındaki doğal kavis kalsın.',
    free: true,
  },
  {
    id: 'incline_smith_press',
    name: 'Smith eğimli press',
    trName: 'Smith machine incline press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Smith',
    pattern: 'incline_press',
    steps: [
      'Sehpayı 30° eğime ayarla, bar üst göğüs hizasına insin.',
      'Kürek kemiklerini sık, barı kancalardan çevirerek çöz.',
      'Üst göğse doğru 2-3 saniyede indir.',
      'Göğsünü sıkarak yukarı it.',
    ],
    tip: 'Eğim 30-45° arası olsun; daha dik açı yükü omza kaydırır.',
  },
  {
    id: 'incline_db_press',
    name: 'Eğimli dumbbell press',
    trName: 'Incline dumbbell press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Dumbbell',
    pattern: 'incline_press',
    steps: [
      'Sehpayı 30° eğime ayarla, dambılları dizlerinden göğüs hizasına kaldır.',
      'Dambılları göğsün yanında, avuçlar ileri bakacak şekilde tut.',
      'Yukarı ve hafif içe doğru it, tepede dambıllar birbirine değmesin.',
      'Kontrollü şekilde başlangıca indir.',
    ],
    tip: 'Altta göğsünde hafif bir esneme hissetmelisin.',
  },
  {
    id: 'chest_press',
    name: 'Makine göğüs press',
    trName: 'Machine chest press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Makine',
    pattern: 'bench_press',
    steps: [
      'Koltuğu tutamaçlar göğüs ortası hizasında olacak şekilde ayarla.',
      'Sırtını pede yasla, kürek kemiklerini sık.',
      'Tutamaçları ileri it, kolları tam kilitleme.',
      'Göğsünde esneme hissedene kadar geri gel.',
    ],
    tip: 'Başlangıç için en güvenli göğüs hareketi.',
    free: true,
  },
  {
    id: 'machine_fly',
    name: 'Makine fly (pec deck)',
    trName: 'Pec deck fly',
    primary: ['chest'],
    secondary: ['front_delts'],
    equipment: 'Makine',
    pattern: 'fly',
    steps: [
      'Koltuğu kollar omuz hizasında olacak şekilde ayarla.',
      'Dirsekler hafif bükük, kolları yay çizerek önde birleştir.',
      'Ortada 1 saniye göğsünü sık.',
      'Göğsün esneyene kadar yavaşça aç.',
    ],
    tip: 'Hareket boyunca dirsek açısını sabit tut.',
  },
  {
    id: 'cable_crossover',
    name: 'Kablo crossover',
    trName: 'Cable crossover',
    primary: ['chest'],
    secondary: ['front_delts'],
    equipment: 'Kablo',
    pattern: 'fly',
    steps: [
      'Makaraları omuz üstüne ayarla, bir adım öne çık.',
      'Gövdeni hafif öne eğ, dirsekler hafif bükük.',
      'Elleri aşağı ve öne doğru yay çizerek birleştir.',
      'Kontrollü şekilde aç.',
    ],
    tip: 'Ellerin birleştiği noktada göğsünü bilinçli sık.',
  },
  {
    id: 'pushup',
    name: 'Şınav',
    trName: 'Push-up',
    primary: ['chest'],
    secondary: ['triceps', 'front_delts', 'abs'],
    equipment: 'Vücut ağırlığı',
    pattern: 'pushup',
    steps: [
      'Eller omuz genişliğinden biraz geniş, vücut baştan topuğa düz.',
      'Göğsün yere yaklaşana kadar in.',
      'Karnını sıkarak yukarı it.',
    ],
    tip: 'Kalça düşmesin ya da yükselmesin; karın sıkı.',
  },
  {
    id: 'dip',
    name: 'Paralel bar dips',
    trName: 'Parallel bar dips',
    primary: ['triceps', 'chest'],
    secondary: ['front_delts'],
    equipment: 'Vücut ağırlığı',
    pattern: 'dip',
    steps: [
      'Paralel barda kollar düz, vücudu taşı.',
      'Dirsekleri bükerek omuzlar dirsek hizasına inene kadar alçal.',
      'Kolları iterek yukarı çık.',
    ],
    tip: 'Öne eğilirsen göğüs, dik durursan arka kol daha çok çalışır.',
  },
  {
    id: 'db_bench_press',
    name: 'Dumbbell bench press',
    trName: 'Dumbbell bench press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Dumbbell',
    pattern: 'bench_press',
    steps: [
      'Sehpaya uzan, dambılları göğüs hizasında tut, avuçlar ayaklarına baksın.',
      'Kürek kemiklerini sık, dambılları yukarı it.',
      'Göğsünde esneme hissedene kadar yavaşça indir.',
    ],
    tip: "Barbell'den daha derine inebilirsin; ağırlığı biraz düşük seç.",
  },
  {
    id: 'incline_barbell_press',
    name: 'Eğimli barbell press',
    trName: 'Incline barbell press',
    primary: ['chest'],
    secondary: ['front_delts', 'triceps'],
    equipment: 'Barbell',
    pattern: 'incline_press',
    steps: [
      'Sehpayı 30° eğime ayarla, barı omuz genişliğinden biraz geniş tut.',
      'Barı üst göğsüne kontrollü indir.',
      'Ayaklarını yere basarak barı yukarı it.',
    ],
    tip: 'Bar boynuna değil köprücük kemiğinin biraz altına insin.',
  },
  // Sırt
  {
    id: 'lat_pulldown',
    name: 'Lat pulldown',
    trName: 'Lat pulldown',
    primary: ['lats'],
    secondary: ['biceps', 'rear_delts', 'traps'],
    equipment: 'Kablo',
    pattern: 'pulldown',
    steps: [
      'Dizlerini pedin altına sabitle, barı omuz genişliğinden geniş tut.',
      'Göğsünü yukarı kaldır, hafif geriye yaslan.',
      'Dirsekleri aşağı ve geriye çekerek barı üst göğse getir.',
      'Kanatlarında esneme hissederek kolları yukarı uzat.',
    ],
    tip: 'Elle değil dirsekle çektiğini düşün.',
    free: true,
  },
  {
    id: 'pullup',
    name: 'Barfiks',
    trName: 'Pull-up',
    primary: ['lats'],
    secondary: ['biceps', 'rear_delts', 'forearms'],
    equipment: 'Vücut ağırlığı',
    pattern: 'pullup',
    steps: [
      'Barı omuz genişliğinden geniş tut, kollar tam açık asıl.',
      'Kürek kemiklerini aşağı çekerek başla.',
      'Çenen barı geçene kadar yukarı çek.',
      'Kontrollü şekilde tam aşağı in.',
    ],
    tip: 'Sallanmadan, her tekrarda tam açılarak yap.',
  },
  {
    id: 'seated_row',
    name: 'Oturarak kablo row',
    trName: 'Seated cable row',
    primary: ['lats', 'traps'],
    secondary: ['biceps', 'rear_delts'],
    equipment: 'Kablo',
    pattern: 'row',
    steps: [
      'Ayaklarını platforma koy, dizler hafif bükük, sırt dik.',
      'Tutamacı karnına doğru çek, dirsekler gövdeye yakın.',
      'Kürek kemiklerini 1 saniye sık.',
      'Kolları uzatırken omuzların hafif öne gelmesine izin ver.',
    ],
    tip: 'Gövdeni sallayarak çekme; hareket sırttan gelsin.',
    free: true,
  },
  {
    id: 'barbell_row',
    name: 'Barbell row',
    trName: 'Barbell row',
    primary: ['lats', 'traps'],
    secondary: ['rear_delts', 'biceps', 'lower_back'],
    equipment: 'Barbell',
    pattern: 'row',
    steps: [
      'Barı omuz genişliğinde tut, kalçadan menteşelenip gövdeyi ~45° eğ.',
      'Sırt düz, barı göbek hizasına çek.',
      'Tepede kürek kemiklerini sık.',
      'Kollar düzleşene kadar indir.',
    ],
    tip: 'Belini yuvarlama; ağırlık artırmadan önce formu oturt.',
  },
  {
    id: 'db_row',
    name: 'Tek kol dumbbell row',
    trName: 'Single-arm dumbbell row',
    primary: ['lats'],
    secondary: ['rear_delts', 'biceps', 'traps'],
    equipment: 'Dumbbell',
    pattern: 'row',
    steps: [
      'Bir el ve dizini sehpaya koy, sırt yere paralel.',
      'Dambılı kalçana doğru çek.',
      'Tepede kanadını sık, sonra yavaşça indir.',
    ],
    tip: 'Dambılı yukarı değil kalçaya doğru çek.',
    free: true,
  },
  {
    id: 'straight_arm_pulldown',
    name: 'Düz kol pulldown',
    trName: 'Straight-arm pulldown',
    primary: ['lats'],
    secondary: ['triceps'],
    equipment: 'Kablo',
    pattern: 'pulldown',
    steps: [
      'Makarayı en üste al, barı omuz genişliğinde tut.',
      'Kollar neredeyse düz, gövde hafif önde.',
      'Barı yay çizerek uyluklarına indir.',
      'Kanatlarda esneme hissedene kadar geri bırak.',
    ],
    tip: 'Dirsek açısı değişmesin; arka kol değil kanat çalışsın.',
  },
  {
    id: 'deadlift',
    name: 'Deadlift',
    trName: 'Deadlift',
    primary: ['hamstrings', 'glutes', 'lower_back'],
    secondary: ['traps', 'forearms', 'quads'],
    equipment: 'Barbell',
    pattern: 'hinge',
    steps: [
      'Ayaklar kalça genişliğinde, bar ayak ortasının üstünde.',
      'Kalçadan menteşelen, barı omuz genişliğinde tut, sırt düz.',
      'Göğsü kaldır, bacaklarla yeri iterek barı vücuduna yakın kaldır.',
      'Tepede kalçayı sık, aynı yoldan indir.',
    ],
    tip: 'Bar hareket boyunca bacaklarına değecek kadar yakın olsun.',
    free: true,
  },
  {
    id: 'shrug',
    name: 'Dumbbell shrug',
    trName: 'Dumbbell shrug',
    primary: ['traps'],
    secondary: ['forearms'],
    equipment: 'Dumbbell',
    pattern: 'shrug',
    steps: ['Dambılları yanlarda tut, kollar düz.', 'Omuzlarını kulaklarına doğru kaldır.', '1 saniye tut ve indir.'],
    tip: 'Omuzları döndürme; düz yukarı-aşağı.',
  },
  {
    id: 'chest_supported_tbar_row',
    name: 'Göğüs destekli T-bar row',
    trName: 'Chest-supported T-bar row',
    primary: ['lats'],
    secondary: ['traps', 'rear_delts', 'biceps'],
    equipment: 'Makine',
    pattern: 'row',
    steps: [
      'Göğsünü pede daya, ayaklarını platforma sağlam bas.',
      'Tutamakları kollar düz olacak şekilde kavra.',
      'Dirsekleri gövdene yakın tutarak tutamakları karnına doğru çek.',
      'Kürek kemiklerini sık, sonra yavaşça indir.',
    ],
    tip: 'Göğsünü pedden kaldırma; hareketi belinle değil sırtınla yap.',
  },
  {
    id: 'machine_row',
    name: 'Makine row',
    trName: 'Machine row',
    primary: ['lats'],
    secondary: ['traps', 'rear_delts', 'biceps'],
    equipment: 'Makine',
    pattern: 'row',
    steps: [
      'Koltuğu tutamaklar göğüs hizasında olacak şekilde ayarla, göğsünü pede daya.',
      'Tutamakları kavra, omuzlarını geriye ve aşağı al.',
      'Dirseklerini geriye sürerek tutamakları gövdene çek.',
      'Kontrollü şekilde kollarını uzatarak başa dön.',
    ],
    tip: 'Tepede 1 saniye bekle; ağırlığı savurma.',
  },
  {
    id: 'high_row',
    name: 'Makine high row',
    trName: 'Machine high row',
    primary: ['lats'],
    secondary: ['traps', 'rear_delts', 'biceps'],
    equipment: 'Makine',
    pattern: 'pulldown',
    steps: [
      'Dizlerini pedin altına sabitle, tutamakları yukarıdan kavra.',
      'Göğsünü dik tut, omuzlarını aşağı indir.',
      'Dirseklerini aşağı ve geriye çekerek tutamakları omuz hizasına getir.',
      'Kollar tam uzayana kadar yavaşça bırak.',
    ],
    tip: 'Gövdeni geriye yatırma; çekişi kanatlarınla yap.',
  },
  {
    id: 'back_extension',
    name: 'Sırt ekstansiyonu',
    trName: 'Back extension',
    primary: ['lower_back'],
    secondary: ['glutes', 'hamstrings'],
    equipment: 'Vücut ağırlığı',
    pattern: 'hinge',
    steps: [
      'Pedi kalça kemiğinin hemen altına ayarla, topuklarını desteğe sabitle.',
      'Kollarını göğsünde çaprazla, vücudun düz bir çizgide olsun.',
      'Kalçadan bükülerek gövdeni kontrollü şekilde indir.',
      'Kalçanı ve belini sıkarak vücudun düz olana kadar kalk.',
    ],
    tip: 'Tepede belini aşırı bükme; düz çizgi yeterli.',
  },
  {
    id: 'weighted_pullup',
    name: 'Ağırlıklı barfiks',
    trName: 'Weighted pull-up',
    primary: ['lats'],
    secondary: ['biceps', 'rear_delts'],
    equipment: 'Vücut ağırlığı',
    pattern: 'pullup',
    steps: [
      'Kemerle ağırlığı beline tak ya da dumbbelli ayaklarının arasına sıkıştır.',
      'Barı omuz genişliğinden biraz geniş kavra, kollar tam uzasın.',
      'Göğsünü bara doğru çekerek çeneni barın üstüne getir.',
      'Kontrollü şekilde kollar tam uzayana kadar in.',
    ],
    tip: 'Ağırlığı ancak 8 temiz barfiks yapabiliyorsan ekle.',
  },
  {
    id: 'chinup',
    name: 'Ters tutuş barfiks',
    trName: 'Chin-up',
    primary: ['lats', 'biceps'],
    secondary: ['rear_delts', 'forearms'],
    equipment: 'Vücut ağırlığı',
    pattern: 'pullup',
    steps: [
      'Barı omuz genişliğinde, avuçlar sana bakacak şekilde tut.',
      'Göğsünü bara doğru çekerek çeneni barın üstüne getir.',
      'Kollar düzleşene kadar yavaşça in.',
    ],
    tip: 'Barfiks yapamıyorsan önce sadece yavaş iniş tekrarları yap.',
  },
  {
    id: 'inverted_row',
    name: 'Ters row',
    trName: 'Inverted row',
    primary: ['lats', 'traps'],
    secondary: ['biceps', 'rear_delts'],
    equipment: 'Vücut ağırlığı',
    pattern: 'row',
    steps: [
      'Barı bel hizasına kur, altına uzan ve barı kollar düz tut.',
      'Vücudun baştan topuğa düz kalsın, göğsünü bara çek.',
      'Üstte 1 saniye sık, yavaşça in.',
    ],
    tip: 'Zor geliyorsa dizlerini bük, kolay geliyorsa ayaklarını yükselt.',
  },
  {
    id: 'db_pullover',
    name: 'Dumbbell pullover',
    trName: 'Dumbbell pullover',
    primary: ['lats'],
    secondary: ['chest', 'triceps'],
    equipment: 'Dumbbell',
    pattern: 'bench_press',
    steps: [
      'Sehpaya uzan, tek dambılı iki elinle göğsünün üstünde tut.',
      'Dirsekler hafif bükük, dambılı başının arkasına indir.',
      'Kanatlarını sıkarak başlangıca getir.',
    ],
    tip: 'Belini kaldırma; esneme kanatta hissedilsin.',
  },
  {
    id: 'sumo_deadlift',
    name: 'Sumo deadlift',
    trName: 'Sumo deadlift',
    primary: ['glutes', 'hamstrings', 'quads'],
    secondary: ['adductors', 'lower_back', 'traps'],
    equipment: 'Barbell',
    pattern: 'hinge',
    steps: [
      'Ayaklarını omuzdan geniş aç, parmak uçları dışarı baksın.',
      'Barı bacaklarının içinden tut, göğsünü kaldır, sırtını düz tut.',
      'Yeri iter gibi kalk, tepede kalçanı sık.',
    ],
    tip: 'Dizlerin ayak parmaklarınla aynı yöne baksın.',
  },
  // Omuz
  {
    id: 'overhead_press',
    name: 'Ayakta omuz press',
    trName: 'Standing overhead press',
    primary: ['front_delts'],
    secondary: ['side_delts', 'triceps', 'traps'],
    equipment: 'Barbell',
    pattern: 'overhead_press',
    steps: [
      'Barı köprücük kemiği hizasında tut, ayaklar kalça genişliğinde.',
      'Karnını ve kalçanı sık.',
      'Barı başının üstüne it, tepede baş hafif öne gelsin.',
      'Kontrollü şekilde omuz hizasına indir.',
    ],
    tip: 'Belinden geriye yaslanma; karın sıkı kalsın.',
  },
  {
    id: 'db_shoulder_press',
    name: 'Oturarak dumbbell omuz press',
    trName: 'Seated dumbbell shoulder press',
    primary: ['front_delts'],
    secondary: ['side_delts', 'triceps'],
    equipment: 'Dumbbell',
    pattern: 'overhead_press',
    steps: [
      'Sehpayı dik ayarla, dambıllar kulak hizasında.',
      'Yukarı it, tepede dambıllar birbirine yaklaşsın.',
      'Dirsekler omuz hizasının biraz altına inene kadar indir.',
    ],
    tip: 'Dirsekler biraz önde olsun, omuz eklemi rahatlar.',
    free: true,
  },
  {
    id: 'lateral_raise',
    name: 'Yana açış',
    trName: 'Dumbbell lateral raise',
    primary: ['side_delts'],
    secondary: ['traps'],
    equipment: 'Dumbbell',
    pattern: 'lateral_raise',
    steps: [
      'Dambılları yanlarda tut, dirsekler hafif bükük.',
      'Kolları yana, omuz hizasına kadar kaldır.',
      'Serçe parmak hafif yukarıda kalsın.',
      'Yavaşça indir.',
    ],
    tip: 'Ağır değil kontrollü; trapez devreye girmesin.',
    free: true,
  },
  {
    id: 'cable_lateral',
    name: 'Kablo yana açış',
    trName: 'Cable lateral raise',
    primary: ['side_delts'],
    secondary: [],
    equipment: 'Kablo',
    pattern: 'lateral_raise',
    steps: [
      'Makarayı en alta al, yan dur ve uzak elinle tut.',
      'Kolu yana omuz hizasına kaldır.',
      'Yavaşça indir; kablo gergin kalsın.',
    ],
    tip: 'Hareketin altında da gerilim olduğu için dambıldan daha etkili olabilir.',
  },
  {
    id: 'rear_delt_fly',
    name: 'Ters fly (arka omuz)',
    trName: 'Reverse pec deck',
    primary: ['rear_delts'],
    secondary: ['traps'],
    equipment: 'Makine',
    pattern: 'rear_fly',
    steps: [
      'Makineye yüzün pede dönük otur, tutamaçlar omuz hizasında.',
      'Kolları yana doğru geriye aç.',
      'Arkada 1 saniye sık, yavaşça geri gel.',
    ],
    tip: 'Kürek kemiklerini fazla sıkma; hareket omuzdan gelsin.',
  },
  {
    id: 'face_pull',
    name: 'Face pull',
    trName: 'Face pull',
    primary: ['rear_delts'],
    secondary: ['traps', 'side_delts'],
    equipment: 'Kablo',
    pattern: 'row',
    steps: [
      'Halatı göz hizasına ayarla.',
      'Halatı yüzüne doğru çek, elleri kulakların yanına aç.',
      'Dirsekler omuz hizasında kalsın.',
    ],
    tip: 'Omuz sağlığı için her hafta yapılabilecek bir hareket.',
  },
  {
    id: 'machine_shoulder_press',
    name: 'Makine omuz press',
    trName: 'Machine shoulder press',
    primary: ['front_delts'],
    secondary: ['side_delts', 'triceps'],
    equipment: 'Makine',
    pattern: 'overhead_press',
    steps: [
      'Koltuğu tutamaklar omuz hizasında olacak şekilde ayarla.',
      'Sırtını pede daya, tutamakları kavra.',
      'Tutamakları yukarı it, kolları tam kilitleme.',
      'Omuz hizasına kadar yavaşça indir.',
    ],
    tip: 'Belini pedden ayırma; karnını sıkı tut.',
  },
  {
    id: 'machine_lateral_raise',
    name: 'Makine yana açış',
    trName: 'Machine lateral raise',
    primary: ['side_delts'],
    secondary: ['traps'],
    equipment: 'Makine',
    pattern: 'lateral_raise',
    steps: [
      'Koltuğu omuzların makinenin dönme noktasıyla aynı hizada olacak şekilde ayarla.',
      'Kollarını pedlere yerleştir, tutamakları hafifçe kavra.',
      'Dirseklerinle iterek kollarını omuz hizasına kadar yana aç.',
      'Yavaşça indir, ağırlığı tam bırakma.',
    ],
    tip: 'Omuzlarını kulağına doğru kaldırma; trapez değil yan omuz çalışsın.',
  },
  {
    id: 'arnold_press',
    name: 'Arnold press',
    trName: 'Arnold press',
    primary: ['front_delts', 'side_delts'],
    secondary: ['triceps'],
    equipment: 'Dumbbell',
    pattern: 'overhead_press',
    steps: [
      'Otur, dambılları omuz hizasında avuçlar sana bakacak şekilde tut.',
      'Yukarı iterken bileklerini çevir, tepede avuçlar ileri baksın.',
      'Aynı yoldan çevirerek indir.',
    ],
    tip: "Dönüşü acele etme; ağırlık normal press'ten hafif olsun.",
  },
  {
    id: 'front_raise',
    name: 'Öne kaldırış',
    trName: 'Dumbbell front raise',
    primary: ['front_delts'],
    secondary: ['side_delts'],
    equipment: 'Dumbbell',
    pattern: 'lateral_raise',
    steps: [
      'Dambılları uyluklarının önünde tut, dirsekler hafif bükük.',
      'Kollarını öne, omuz hizasına kadar kaldır.',
      'Sallanmadan yavaşça indir.',
    ],
    tip: 'Pres günlerinde ön omuz zaten çalışır; 2 set yeterli.',
  },
  {
    id: 'upright_row',
    name: 'Dik row',
    trName: 'Cable upright row',
    primary: ['side_delts', 'traps'],
    secondary: ['front_delts', 'biceps'],
    equipment: 'Kablo',
    pattern: 'shrug',
    steps: [
      'Makarayı en alta al, barı omuz genişliğinde tut.',
      'Dirsekler önde gidecek şekilde barı göğsünün altına çek.',
      'Kontrollü şekilde indir.',
    ],
    tip: 'Dirseklerini omuz hizasının üstüne çıkarma.',
  },
  {
    id: 'db_rear_fly',
    name: 'Eğilerek arka omuz açış',
    trName: 'Bent-over rear delt fly',
    primary: ['rear_delts'],
    secondary: ['traps'],
    equipment: 'Dumbbell',
    pattern: 'rear_fly',
    steps: [
      'Kalçadan eğil, sırtın düz, dambıllar aşağıda.',
      'Kollarını yana doğru, omuz hizasına aç.',
      'Arkada 1 saniye sık, yavaşça indir.',
    ],
    tip: 'Hafif ağırlık seç; sallanıyorsan fazladır.',
  },
  // Kol
  {
    id: 'barbell_curl',
    name: 'Barbell curl',
    trName: 'Barbell curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    equipment: 'Barbell',
    pattern: 'curl',
    steps: [
      'Barı omuz genişliğinde, avuçlar yukarı tut.',
      'Dirsekler gövdeye yapışık, barı omuzlarına kaldır.',
      'Yavaşça indir.',
    ],
    tip: 'Gövdeyi sallamadan; dirsekler öne kaymasın.',
    free: true,
  },
  {
    id: 'hammer_curl',
    name: 'Çekiç curl',
    trName: 'Hammer curl',
    primary: ['biceps', 'forearms'],
    secondary: [],
    equipment: 'Dumbbell',
    pattern: 'curl',
    steps: [
      'Dambılları avuçlar birbirine bakacak şekilde tut.',
      'Dirsekleri sabit tutarak omuza kaldır.',
      'Kontrollü indir.',
    ],
    tip: 'Önkol ve brachialis için çok iyi.',
  },
  {
    id: 'incline_curl',
    name: 'Eğimli dumbbell curl',
    trName: 'Incline dumbbell curl',
    primary: ['biceps'],
    secondary: [],
    equipment: 'Dumbbell',
    pattern: 'curl',
    steps: [
      'Sehpayı 45-60° eğime ayarla, kollar arkada sarksın.',
      'Dirsekler sabit, dambılları kaldır.',
      'Altta tam aç.',
    ],
    tip: 'Biceps uzun başını esnetilmiş pozisyonda çalıştırır.',
  },
  {
    id: 'triceps_pushdown',
    name: 'Triceps pushdown',
    trName: 'Cable triceps pushdown',
    primary: ['triceps'],
    secondary: [],
    equipment: 'Kablo',
    pattern: 'pushdown',
    steps: [
      'Makarayı en üste al, bar ya da halatı tut.',
      'Dirsekler gövdeye yapışık, kolları aşağı düzleştir.',
      'Altta arka kolu sık, yavaşça geri bırak.',
    ],
    tip: 'Dirsekler sabit; sadece önkol hareket etsin.',
    free: true,
  },
  {
    id: 'overhead_extension',
    name: 'Baş üstü triceps extension',
    trName: 'Overhead cable triceps extension',
    primary: ['triceps'],
    secondary: [],
    equipment: 'Kablo',
    pattern: 'overhead_extension',
    steps: [
      'Makaraya sırtını dön, halatı başının arkasında tut.',
      'Dirsekler yukarıda sabit, kolları ileri-yukarı düzleştir.',
      'Arka kol esneyene kadar geri bırak.',
    ],
    tip: 'Triceps uzun başı için en etkili hareketlerden.',
  },
  {
    id: 'db_curl',
    name: 'Dumbbell biceps curl',
    trName: 'Dumbbell biceps curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    equipment: 'Dumbbell',
    pattern: 'curl',
    steps: [
      'Ayakta dur, dumbbelları avuçların öne bakacak şekilde tut.',
      'Dirseklerini gövdenin yanında sabit tut.',
      'Dumbbelları omuz hizasına doğru kıvırarak kaldır.',
      'Kolların tam uzayana kadar yavaşça indir.',
    ],
    tip: 'Gövdeni sallama; ağırlığı biceps kaldırsın.',
  },
  {
    id: 'machine_preacher_curl',
    name: 'Makine preacher curl',
    trName: 'Machine preacher curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    equipment: 'Makine',
    pattern: 'curl',
    steps: [
      'Koltuğu kolların pedin üstüne tam yaslanacak şekilde ayarla.',
      'Tutamakları avuçlar yukarı bakacak şekilde kavra.',
      'Tutamakları omuzlarına doğru kıvır, tepede sık.',
      'Kollar neredeyse düz olana kadar yavaşça indir.',
    ],
    tip: 'Altta kolu tamamen kilitleme; dirseği zorlamadan gergin tut.',
  },
  {
    id: 'skullcrusher',
    name: 'Yatarak triceps extension',
    trName: 'Skull crusher',
    primary: ['triceps'],
    secondary: [],
    equipment: 'Barbell',
    pattern: 'bench_press',
    steps: [
      'Sehpaya uzan, barı göğsünün üstünde kollar düz tut.',
      'Üst kolun sabit, sadece dirsekten bükerek barı alnına doğru indir.',
      'Arka kolunu sıkarak kollarını düzleştir.',
    ],
    tip: 'Dirsekler yana açılmasın; bileğin düz kalsın.',
  },
  {
    id: 'close_grip_bench',
    name: 'Dar tutuş bench press',
    trName: 'Close-grip bench press',
    primary: ['triceps'],
    secondary: ['chest', 'front_delts'],
    equipment: 'Barbell',
    pattern: 'bench_press',
    steps: [
      'Barı omuz genişliğinde tut, daha dar değil.',
      'Dirsekler gövdeye yakın, barı alt göğsüne indir.',
      'Arka kolunla iterek kollarını düzleştir.',
    ],
    tip: 'Çok dar tutuş bileği zorlar, arka kolu daha çok çalıştırmaz.',
  },
  {
    id: 'ez_bar_curl',
    name: 'EZ bar curl',
    trName: 'EZ-bar curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    equipment: 'Barbell',
    pattern: 'curl',
    steps: [
      'EZ barı eğimli yerlerinden, omuz genişliğinde tut.',
      'Dirsekler gövdende sabit, barı omzuna kaldır.',
      '2-3 saniyede indir.',
    ],
    tip: 'Düz bar bileğini ağrıtıyorsa iyi bir seçenek.',
  },
  {
    id: 'concentration_curl',
    name: 'Konsantrasyon curl',
    trName: 'Concentration curl',
    primary: ['biceps'],
    secondary: [],
    equipment: 'Dumbbell',
    pattern: 'curl',
    steps: [
      'Otur, dirseğini uyluğunun iç yüzüne daya.',
      'Dambılı omzuna doğru kaldır, tepede sık.',
      'Kolun düzleşene kadar yavaşça indir.',
    ],
    tip: 'Hafif ağırlıkla tam sıkışma, ağırdan daha iyi.',
  },
  {
    id: 'cable_curl',
    name: 'Kablo curl',
    trName: 'Cable curl',
    primary: ['biceps'],
    secondary: ['forearms'],
    equipment: 'Kablo',
    pattern: 'curl',
    steps: [
      'Makarayı en alta al, barı avuçlar yukarı tut.',
      'Dirsekler sabit, barı omuzlarına kaldır.',
      'Kablo gergin kalacak şekilde indir.',
    ],
    tip: 'Altta da gerilim sürer; ağırlık bloğuna değdirme.',
  },
  // Bacak
  {
    id: 'squat',
    name: 'Squat',
    trName: 'Barbell back squat',
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'hamstrings', 'lower_back'],
    equipment: 'Barbell',
    pattern: 'squat',
    steps: [
      'Barı trapezinin üstüne yerleştir, ayaklar omuz genişliğinde.',
      'Nefes al, karnını sık.',
      'Kalçayı geri ve aşağı göndererek uyluk yere paralel olana kadar in.',
      'Topuklardan iterek kalk, dizler ayak yönünde.',
    ],
    tip: 'Dizler içe kaçmasın; topuklar yerden kalkmasın.',
    free: true,
  },
  {
    id: 'hack_squat',
    name: 'Hack squat',
    trName: 'Hack squat',
    primary: ['quads'],
    secondary: ['glutes', 'adductors'],
    equipment: 'Makine',
    pattern: 'squat',
    steps: [
      'Sırtını pede yasla, ayaklar platformun ortasında.',
      'Kilidi aç, dizler 90° ve altına bükülene kadar in.',
      'Platformu iterek kalk, tepede dizleri kilitleme.',
    ],
    tip: 'Ayaklar aşağıda olursa ön bacak, yukarıda olursa kalça daha çok çalışır.',
  },
  {
    id: 'leg_press',
    name: 'Leg press',
    trName: 'Leg press',
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'hamstrings'],
    equipment: 'Makine',
    pattern: 'leg_press',
    steps: [
      'Sırtın ve kalçan pede tam yaslı, ayaklar omuz genişliğinde.',
      'Platformu dizler göğse yaklaşana kadar indir.',
      'Topuklardan it, dizleri kilitlemeden dur.',
    ],
    tip: 'Altta kalçan pedden kalkıyorsa fazla iniyorsun.',
    free: true,
  },
  {
    id: 'bulgarian_split_squat',
    name: 'Bulgar split squat',
    trName: 'Bulgarian split squat',
    primary: ['quads', 'glutes'],
    secondary: ['adductors'],
    equipment: 'Dumbbell',
    pattern: 'lunge',
    steps: [
      'Arka ayağını sehpaya koy, ön ayak bir adım ileride.',
      'Ön diz 90° olana kadar dikey in.',
      'Ön topuktan iterek kalk.',
    ],
    tip: 'Gövde öne eğilirse kalça, dik durursa ön bacak daha çok çalışır.',
  },
  {
    id: 'rdl',
    name: 'Romen deadlift',
    trName: 'Romanian deadlift',
    primary: ['hamstrings', 'glutes'],
    secondary: ['lower_back'],
    equipment: 'Barbell',
    pattern: 'hinge',
    steps: [
      'Barı kalça hizasında tut, dizler hafif bükük.',
      'Kalçayı geriye iterek gövdeni öne eğ, bar bacaklara yakın insin.',
      'Arka bacakta esneme hissedince kalçayı öne iterek kalk.',
    ],
    tip: 'Dizler hareket boyunca neredeyse sabit kalır.',
  },
  {
    id: 'hip_thrust',
    name: 'Hip thrust',
    trName: 'Barbell hip thrust',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    equipment: 'Barbell',
    pattern: 'hip_thrust',
    steps: [
      'Sırtının üst kısmını sehpaya yasla, bar kalçanın üstünde.',
      'Ayaklar yerde, dizler 90° olacak mesafede.',
      'Kalçanı sıkarak yukarı it, gövde düz bir çizgi olsun.',
      'Kontrollü indir.',
    ],
    tip: 'Tepede çeneni hafif göğse yaklaştır, beli zorlamazsın.',
  },
  {
    id: 'leg_extension',
    name: 'Leg extension',
    trName: 'Leg extension',
    primary: ['quads'],
    secondary: [],
    equipment: 'Makine',
    pattern: 'leg_extension',
    steps: [
      'Dizini makinenin dönüş noktasıyla hizala.',
      'Bacakları tam düzleşene kadar kaldır.',
      'Tepede 1 saniye sık, yavaşça indir.',
    ],
    tip: 'Ön bacağı izole etmek için ideal.',
  },
  {
    id: 'lying_leg_curl',
    name: 'Yatarak leg curl',
    trName: 'Lying leg curl',
    primary: ['hamstrings'],
    secondary: ['calves'],
    equipment: 'Makine',
    pattern: 'leg_curl',
    steps: [
      'Yüzüstü uzan, ped aşil tendonunun üstünde.',
      'Topukları kalçana doğru çek.',
      'Yavaşça indir, altta tam açma.',
    ],
    tip: 'Kalçanı pedden kaldırma.',
  },
  {
    id: 'standing_calf_raise',
    name: 'Ayakta kalf raise',
    trName: 'Standing calf raise',
    primary: ['calves'],
    secondary: [],
    equipment: 'Makine',
    pattern: 'calf_raise',
    steps: [
      'Parmak uçların basamakta, topuklar boşta.',
      'Topukları olabildiğince aşağı indir.',
      'Parmak ucunda yüksel, tepede 1 saniye tut.',
    ],
    tip: 'Altta 1-2 saniye esnemede bekle; zıplatma.',
    free: true,
  },
  {
    id: 'hip_adduction',
    name: 'İç bacak makinesi',
    trName: 'Hip adduction machine',
    primary: ['adductors'],
    secondary: [],
    equipment: 'Makine',
    pattern: 'leg_extension',
    steps: [
      'Makineye otur, pedleri dizlerinin iç tarafına yerleştir.',
      'Sırtını desteğe daya, tutamakları tut.',
      'Bacaklarını birbirine doğru kontrollü şekilde kapat.',
      'Yavaşça aç, ağırlığı tam bırakma.',
    ],
    tip: 'Açılmayı yavaş yap; iç bacak en çok bu kısımda çalışır.',
  },
  {
    id: 'seated_calf_raise',
    name: 'Oturarak kalf raise',
    trName: 'Seated calf raise',
    primary: ['calves'],
    secondary: [],
    equipment: 'Makine',
    pattern: 'calf_raise',
    steps: [
      'Otur, pedi dizlerinin hemen üstüne yerleştir.',
      'Ayak uçlarını platforma bas, topukların boşta kalsın.',
      'Topuklarını olabildiğince yukarı kaldır, tepede sık.',
      'Topuklarını aşağı indirerek tam esnet.',
    ],
    tip: 'Altta 1 saniye bekle; sekerek çalışma.',
  },
  {
    id: 'front_squat',
    name: 'Ön squat',
    trName: 'Front squat',
    primary: ['quads'],
    secondary: ['glutes', 'abs'],
    equipment: 'Barbell',
    pattern: 'squat',
    steps: [
      'Barı ön omuzlarının üstüne yerleştir, dirsekler yukarıda.',
      'Gövden dik kalacak şekilde in.',
      'Topuklardan iterek kalk.',
    ],
    tip: 'Dirseklerin düşerse bar öne kayar; hep yukarıda tut.',
  },
  {
    id: 'goblet_squat',
    name: 'Goblet squat',
    trName: 'Goblet squat',
    primary: ['quads', 'glutes'],
    secondary: ['adductors', 'abs'],
    equipment: 'Dumbbell',
    pattern: 'squat',
    steps: [
      'Dambılı göğsünün önünde iki elinle dik tut.',
      'Dirseklerin dizlerinin içine girecek kadar in.',
      'Göğsün dik, topuklarından iterek kalk.',
    ],
    tip: 'Squat öğrenmek için en iyi başlangıç.',
  },
  {
    id: 'walking_lunge',
    name: 'Yürüyerek lunge',
    trName: 'Walking lunge',
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings', 'adductors'],
    equipment: 'Dumbbell',
    pattern: 'lunge',
    steps: [
      'Dambılları yanlarda tut, öne uzun bir adım at.',
      'Arka dizin yere yaklaşana kadar in.',
      'Ön topuğundan iterek diğer adıma geç.',
    ],
    tip: 'Tekrarı tek bacak için say.',
  },
  {
    id: 'step_up',
    name: 'Basamağa çıkış',
    trName: 'Dumbbell step-up',
    primary: ['quads', 'glutes'],
    secondary: ['hamstrings'],
    equipment: 'Dumbbell',
    pattern: 'lunge',
    steps: [
      'Diz hizasını geçmeyen bir kutunun önünde dur.',
      'Bir ayağını tam bas, o bacakla itip yukarı çık.',
      'Aynı bacakla yavaşça in.',
    ],
    tip: 'Yerdeki ayağınla zıplama; işi üstteki bacak yapsın.',
  },
  {
    id: 'seated_leg_curl',
    name: 'Oturarak leg curl',
    trName: 'Seated leg curl',
    primary: ['hamstrings'],
    secondary: ['calves'],
    equipment: 'Makine',
    pattern: 'leg_curl',
    steps: [
      'Dizini makinenin dönüş noktasıyla hizala, uyluk pedini sabitle.',
      'Topuklarını aşağı ve geriye çek.',
      'Bacakların neredeyse düzleşene kadar yavaşça bırak.',
    ],
    tip: 'Gövdeni hafif öne eğmek arka bacağı daha çok esnetir.',
  },
  {
    id: 'glute_bridge',
    name: 'Kalça köprüsü',
    trName: 'Glute bridge',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    equipment: 'Vücut ağırlığı',
    pattern: 'hip_thrust',
    steps: [
      'Sırtüstü uzan, dizler bükük, ayaklar kalça genişliğinde.',
      'Kalçanı sıkarak yukarı kaldır.',
      'Tepede 2 saniye tut, yavaşça indir.',
    ],
    tip: 'Belinle değil kalçanla kaldır; kaburgaların aşağıda kalsın.',
  },
  {
    id: 'cable_kickback',
    name: 'Kablo kickback',
    trName: 'Cable glute kickback',
    primary: ['glutes'],
    secondary: ['hamstrings'],
    equipment: 'Kablo',
    pattern: 'hinge',
    steps: [
      'Bilekliği alt makaraya tak, makineye tutun.',
      'Bacağını kalçadan geriye doğru uzat.',
      'Tepede sık, yavaşça geri getir.',
    ],
    tip: 'Belini bükerek yükseltme; hareket kalçadan gelsin.',
  },
  // Karın
  {
    id: 'cable_crunch',
    name: 'Kablo crunch',
    trName: 'Cable crunch',
    primary: ['abs'],
    secondary: ['obliques'],
    equipment: 'Kablo',
    pattern: 'crunch',
    steps: [
      'Makaranın önünde diz çök, halatı başının yanında tut.',
      'Kalçanı sabit tutarak omurganı kıvırıp dirsekleri dizlere getir.',
      'Yavaşça geri açıl.',
    ],
    tip: 'Kalçadan eğilme; hareket karından gelsin.',
  },
  {
    id: 'plank',
    name: 'Plank',
    trName: 'Plank',
    primary: ['abs'],
    secondary: ['obliques', 'front_delts'],
    equipment: 'Vücut ağırlığı',
    pattern: 'plank',
    steps: [
      'Önkollarının üstünde, dirsekler omuz altında.',
      'Vücudun baştan topuğa düz bir çizgi olsun.',
      'Karnını ve kalçanı sıkarak süre boyunca tut.',
    ],
    tip: 'Kalitesiz 2 dakika yerine sıkı 30 saniye daha değerli.',
  },
  {
    id: 'machine_crunch',
    name: 'Makine crunch',
    trName: 'Machine crunch',
    primary: ['abs'],
    secondary: ['obliques'],
    equipment: 'Makine',
    pattern: 'crunch',
    steps: [
      'Koltuğu ayarla, ayaklarını pedlerin altına sabitle.',
      'Tutamakları kavra, sırtını desteğe daya.',
      'Karnını sıkarak gövdeni öne doğru kıvır.',
      'Kontrollü şekilde başa dön.',
    ],
    tip: 'Kollarınla çekme; hareketi karın kasların yapsın.',
  },
  {
    id: 'crunch',
    name: 'Mekik (crunch)',
    trName: 'Crunch',
    primary: ['abs'],
    secondary: ['obliques'],
    equipment: 'Vücut ağırlığı',
    pattern: 'crunch',
    steps: [
      'Sırtüstü uzan, dizler bükük, eller başının yanında.',
      'Kürek kemiklerin yerden kalkana kadar kıvrıl.',
      'Yavaşça geri in.',
    ],
    tip: 'Boynunu elinle çekme; bakışın tavanda olsun.',
  },
  {
    id: 'lying_leg_raise',
    name: 'Yatarak bacak kaldırma',
    trName: 'Lying leg raise',
    primary: ['abs'],
    secondary: ['obliques'],
    equipment: 'Vücut ağırlığı',
    pattern: 'crunch',
    steps: [
      'Sırtüstü uzan, ellerin yanında, bacakların düz.',
      'Bacaklarını yere dik olana kadar kaldır.',
      'Belin yerden kalkmadan yavaşça indir.',
    ],
    tip: 'Belin kalkıyorsa dizlerini biraz bük.',
  },
  {
    id: 'hanging_leg_raise',
    name: 'Asılarak bacak kaldırma',
    trName: 'Hanging leg raise',
    primary: ['abs'],
    secondary: ['obliques', 'forearms'],
    equipment: 'Vücut ağırlığı',
    pattern: 'crunch',
    steps: [
      'Barfiks barına omuz genişliğinde asıl.',
      'Sallanmadan bacaklarını kalça hizasına kaldır.',
      'Kontrollü şekilde indir.',
    ],
    tip: 'Zorsa dizlerini bükerek başla.',
  },
  {
    id: 'mountain_climber',
    name: 'Dağcı',
    trName: 'Mountain climber',
    primary: ['abs'],
    secondary: ['front_delts', 'quads'],
    equipment: 'Vücut ağırlığı',
    pattern: 'plank',
    steps: [
      'Şınav pozisyonuna geç, eller omuzların altında.',
      'Dizlerini sırayla göğsüne doğru çek.',
      'Kalçan yükselmeden süre boyunca devam et.',
    ],
    tip: 'Hızdan önce düz sırt; kalça havaya kalkmasın.',
  },
  {
    id: 'side_plank',
    name: 'Yan plank',
    trName: 'Side plank',
    primary: ['obliques'],
    secondary: ['abs', 'side_delts'],
    equipment: 'Vücut ağırlığı',
    pattern: 'plank',
    steps: [
      'Yan yat, dirseğin omzunun altında olsun.',
      'Kalçanı kaldır, vücudun düz bir çizgi olsun.',
      'Süre dolunca diğer tarafa geç.',
    ],
    tip: 'Süreyi tek taraf için yaz.',
  },
];

// Koçun eklediği hareketler ve listeden kaldırdığı hazır hareketler (0011, lib/exerciseCatalog.ts yükler).
// Kaldırılan hareket geçmişte ve programlarda adıyla görünmeye devam eder, sadece listelerden çıkar.
// Koçun yeni adını verdiği hazır hareketler de burada (0013); ad değişince her ekranda yeni ad görünür.
export type ExerciseName = { id: string; trName: string; name: string };
let custom: Exercise[] = [];
let hidden = new Set<string>();
let builtins = EXERCISES;
const listeners = new Set<() => void>();

export function setCatalog(next: { custom: Exercise[]; hidden: string[]; names?: ExerciseName[] }) {
  custom = next.custom;
  hidden = new Set(next.hidden);
  const names = new Map((next.names ?? []).map((n) => [n.id, n]));
  builtins = EXERCISES.map((e) => {
    const n = names.get(e.id);
    return n ? { ...e, trName: n.trName, name: n.name } : e;
  });
  listeners.forEach((l) => l());
}

// Uygulamayla gelen ilk ad; koç adı bununla aynı yaparsa değişiklik silinir.
export function originalName(id: string) {
  return EXERCISES.find((e) => e.id === id);
}

export function onCatalogChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isHidden(id: string) {
  return hidden.has(id);
}

export function isCustom(id: string) {
  return custom.some((e) => e.id === id);
}

// Listelerde gösterilecek hareketler; koç kaldırdıklarını da görür (includeHidden).
export function visibleExercises(includeHidden = false) {
  return [...builtins, ...custom].filter((e) => includeHidden || !hidden.has(e.id));
}

export function exerciseById(id: string) {
  return builtins.find((e) => e.id === id) ?? custom.find((e) => e.id === id);
}

export function exercisesForGroup(group: MuscleGroup) {
  return visibleExercises().filter((e) => e.primary.some((m) => MUSCLES[m].group === group));
}

export function isUnlocked(e: Exercise, fullLibrary: boolean) {
  return fullLibrary || Boolean(e.free);
}
