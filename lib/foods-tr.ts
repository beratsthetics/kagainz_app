import type { Food, FoodCategory } from './foods';

// Türk yemekleri ve ek temel gıdalar. 100 g başına değerler; porsiyon gramları ev ve
// esnaf porsiyonlarının ortalaması. Kaynak: TürKomp ve USDA değerlerine yakın yuvarlanmış.
type Row = [
  key: string,
  name: string,
  aliases: string[],
  macros: [kcal: number, protein: number, fat: number, carb: number],
  unitGrams?: number,
  unitName?: string,
];

function make(category: FoodCategory, rows: Row[]): Food[] {
  return rows.map(([key, name, aliases, [kcal, protein, fat, carb], unitGrams, unitName]) => ({
    key,
    name,
    aliases,
    per100g: { kcal, protein, fat, carb },
    unitGrams,
    unitName,
    category,
  }));
}

const DISHES = make('yemek', [
  ['mercimek_soup', 'Mercimek çorbası', ['mercimek çorbası', 'mercimek corbasi'], [60, 3.5, 1.8, 8], 250, 'kase'],
  ['ezogelin', 'Ezogelin çorbası', ['ezogelin'], [65, 3, 2, 9], 250, 'kase'],
  ['chicken_soup', 'Tavuk suyu çorbası', ['tavuk çorbası', 'tavuk suyu çorbası'], [45, 3.5, 1.5, 5], 250, 'kase'],
  ['kuru_fasulye', 'Kuru fasulye (etli)', ['kuru fasulye', 'kurufasulye'], [120, 7, 4.5, 13], 250, 'porsiyon'],
  ['nohut_yemegi', 'Nohut yemeği', ['nohut yemeği', 'etli nohut'], [130, 6.5, 5, 15], 250, 'porsiyon'],
  ['lahmacun', 'Lahmacun', ['lahmacun'], [230, 10, 7, 32], 120, 'adet'],
  ['pide', 'Kıymalı pide', ['pide', 'kıymalı pide', 'kasarli pide', 'kaşarlı pide'], [260, 12, 9, 33], 300, 'adet'],
  ['tavuk_doner', 'Tavuk döner', ['tavuk döner', 'tavuk doner'], [200, 20, 11, 4], 150, 'porsiyon'],
  ['et_doner', 'Et döner', ['et döner', 'döner', 'doner'], [250, 19, 18, 3], 150, 'porsiyon'],
  ['durum', 'Tavuk dürüm', ['dürüm', 'durum', 'tavuk dürüm'], [230, 12, 9, 26], 300, 'adet'],
  ['iskender', 'İskender', ['iskender'], [190, 11, 11, 12], 400, 'porsiyon'],
  ['menemen', 'Menemen', ['menemen'], [95, 5.5, 7, 3.5], 250, 'porsiyon'],
  ['karniyarik', 'Karnıyarık', ['karnıyarık', 'karniyarik'], [120, 5, 8, 8], 300, 'porsiyon'],
  ['imam_bayildi', 'İmam bayıldı', ['imam bayıldı', 'imambayildi'], [110, 1.5, 9, 7], 250, 'porsiyon'],
  ['kofte', 'Izgara köfte', ['köfte', 'kofte', 'ızgara köfte', 'inegöl köfte'], [250, 18, 18, 5], 30, 'adet'],
  ['adana', 'Adana kebap', ['adana', 'adana kebap', 'urfa kebap', 'kebap'], [280, 17, 23, 2], 200, 'porsiyon'],
  ['tavuk_sis', 'Tavuk şiş', ['tavuk şiş', 'tavuk sis', 'şiş tavuk'], [160, 25, 6, 2], 200, 'porsiyon'],
  ['manti', 'Mantı (yoğurtlu)', ['mantı', 'manti'], [165, 7, 6, 21], 300, 'porsiyon'],
  ['sarma', 'Yaprak sarma', ['sarma', 'yaprak sarma', 'dolma'], [150, 2.5, 7, 19], 25, 'adet'],
  ['biber_dolma', 'Biber dolması', ['biber dolması', 'biber dolma'], [130, 5, 6, 14], 120, 'adet'],
  ['taze_fasulye', 'Zeytinyağlı taze fasulye', ['taze fasulye'], [70, 1.8, 4.5, 6.5], 250, 'porsiyon'],
  ['kisir', 'Kısır', ['kısır', 'kisir'], [150, 3.5, 5, 23], 200, 'porsiyon'],
  ['coban_salata', 'Çoban salata', ['çoban salata', 'coban salata', 'salata'], [40, 1, 2.5, 4], 200, 'porsiyon'],
  ['cacik', 'Cacık', ['cacık', 'cacik'], [45, 2.5, 2.5, 3.5], 200, 'kase'],
  ['borek', 'Su böreği', ['börek', 'borek', 'su böreği'], [260, 9, 14, 24], 120, 'dilim'],
  ['simit', 'Simit', ['simit'], [290, 9.5, 6, 50], 120, 'adet'],
  ['pogaca', 'Poğaça', ['poğaça', 'pogaca'], [330, 7.5, 16, 38], 70, 'adet'],
  ['gozleme', 'Peynirli gözleme', ['gözleme', 'gozleme'], [230, 9, 9, 28], 250, 'adet'],
  ['tost', 'Kaşarlı tost', ['tost'], [280, 12, 12, 30], 150, 'adet'],
  ['hamburger', 'Hamburger', ['hamburger', 'burger'], [250, 13, 11, 25], 220, 'adet'],
  ['pizza', 'Pizza', ['pizza'], [265, 11, 10, 33], 110, 'dilim'],
  ['kumpir', 'Kumpir', ['kumpir'], [140, 4, 6, 18], 450, 'adet'],
  ['balik_ekmek', 'Balık ekmek', ['balık ekmek', 'balik ekmek'], [210, 12, 7, 24], 250, 'adet'],
  ['cig_kofte', 'Çiğ köfte', ['çiğ köfte', 'cig kofte'], [170, 5, 3.5, 30], 150, 'porsiyon'],
  ['hunkar', 'Hünkar beğendi', ['hünkar beğendi', 'hunkar begendi'], [160, 9, 10, 8], 350, 'porsiyon'],
  ['sucuklu_yumurta', 'Sucuklu yumurta', ['sucuklu yumurta'], [270, 15, 22, 2], 150, 'porsiyon'],
  ['omlet', 'Omlet', ['omlet'], [155, 11, 12, 1], 120, 'porsiyon'],
  ['tavuk_sote', 'Tavuk sote', ['tavuk sote'], [140, 18, 6, 4], 250, 'porsiyon'],
  ['izgara_tavuk', 'Izgara tavuk but', ['tavuk but', 'pirzola tavuk'], [210, 26, 11, 0]],
  ['baklava', 'Baklava', ['baklava'], [430, 6, 23, 50], 40, 'dilim'],
  ['sutlac', 'Sütlaç', ['sütlaç', 'sutlac'], [130, 3.5, 3, 22], 200, 'kase'],
  ['kunefe', 'Künefe', ['künefe', 'kunefe'], [380, 8, 20, 42], 150, 'porsiyon'],
]);

const BASICS = make('temel', [
  ['kasar', 'Kaşar peyniri', ['kaşar', 'kasar'], [350, 25, 27, 2], 20, 'dilim'],
  ['sucuk', 'Sucuk', ['sucuk'], [450, 18, 40, 2], 10, 'dilim'],
  ['hindi_fume', 'Hindi füme', ['hindi füme', 'hindi fume'], [105, 18, 2, 3], 15, 'dilim'],
  ['zeytin', 'Siyah zeytin', ['zeytin'], [115, 0.8, 11, 6], 4, 'adet'],
  ['tereyagi', 'Tereyağı', ['tereyağı', 'tereyagi'], [717, 0.9, 81, 0.1], 14, 'yemek kaşığı'],
  ['recel', 'Reçel', ['reçel', 'recel'], [250, 0.4, 0.1, 62], 20, 'yemek kaşığı'],
  ['kinoa', 'Kinoa (pişmiş)', ['kinoa', 'quinoa'], [120, 4.4, 1.9, 21]],
  ['tatli_patates', 'Tatlı patates', ['tatlı patates', 'tatli patates'], [86, 1.6, 0.1, 20], 130, 'adet'],
  ['brokoli', 'Brokoli', ['brokoli'], [34, 2.8, 0.4, 6.6]],
  ['ispanak', 'Ispanak', ['ıspanak', 'ispanak'], [23, 2.9, 0.4, 3.6]],
  ['portakal', 'Portakal', ['portakal'], [47, 0.9, 0.1, 12], 150, 'adet'],
  ['cilek', 'Çilek', ['çilek', 'cilek'], [32, 0.7, 0.3, 7.7]],
  ['hurma', 'Hurma', ['hurma'], [280, 2.5, 0.4, 75], 8, 'adet'],
  ['biftek', 'Dana biftek', ['biftek', 'bonfile', 'antrikot', 'dana eti'], [217, 26, 12, 0]],
  ['hindi_gogsu', 'Hindi göğsü', ['hindi göğsü', 'hindi'], [147, 30.1, 2.1, 0]],
  ['levrek', 'Levrek', ['levrek', 'çupra', 'cupra'], [124, 24, 2.6, 0]],
  ['karides', 'Karides', ['karides'], [99, 24, 0.3, 0.2]],
  ['granola', 'Granola', ['granola'], [470, 10, 20, 64]],
  ['misir_gevregi', 'Mısır gevreği', ['mısır gevreği', 'corn flakes'], [357, 7.5, 0.4, 84]],
  ['lavas', 'Lavaş', ['lavaş', 'lavas', 'tortilla'], [275, 9, 1.2, 56], 80, 'adet'],
  ['eriste', 'Erişte (pişmiş)', ['erişte', 'eriste'], [138, 4.5, 2.1, 25.2]],
  ['kefir', 'Kefir', ['kefir'], [55, 3.3, 3, 4], 200, 'bardak'],
]);

// Çiğ (pişmemiş) değerler: tartıp pişirenler için. Pişince su çektiği için 100 g çiğ pirinç yaklaşık 300 g pilav eder.
const RAW = make('temel', [
  ['pirinc_cig', 'Pirinç (çiğ)', ['çiğ pirinç', 'cig pirinc', 'pirinç çiğ', 'pirinc cig', 'kuru pirinç'], [365, 7.1, 0.7, 80]],
  ['esmer_pirinc_cig', 'Esmer pirinç (çiğ)', ['çiğ esmer pirinç', 'esmer pirinç', 'esmer pirinc', 'esmer pirinç çiğ'], [367, 7.5, 2.7, 76]],
  ['bulgur_cig', 'Bulgur (çiğ)', ['çiğ bulgur', 'cig bulgur', 'bulgur çiğ', 'bulgur cig', 'kuru bulgur'], [342, 12.3, 1.3, 76]],
  ['makarna_cig', 'Makarna (çiğ)', ['çiğ makarna', 'cig makarna', 'makarna çiğ', 'makarna cig', 'kuru makarna'], [371, 13, 1.5, 75]],
  ['tam_makarna_cig', 'Tam buğday makarna (çiğ)', ['tam buğday makarna', 'tam bugday makarna', 'çiğ tam buğday makarna'], [352, 14, 2.5, 72]],
  ['eriste_cig', 'Erişte (çiğ)', ['çiğ erişte', 'cig eriste', 'erişte çiğ', 'eriste cig'], [384, 14, 4.4, 71]],
  ['kinoa_cig', 'Kinoa (çiğ)', ['çiğ kinoa', 'cig kinoa', 'kinoa çiğ', 'kinoa cig'], [368, 14, 6, 64]],
  ['mercimek_cig', 'Kırmızı mercimek (çiğ)', ['çiğ mercimek', 'cig mercimek', 'mercimek çiğ', 'kuru mercimek', 'kırmızı mercimek', 'kirmizi mercimek'], [358, 24, 2.2, 63]],
  ['nohut_cig', 'Nohut (kuru, çiğ)', ['çiğ nohut', 'cig nohut', 'nohut çiğ', 'kuru nohut'], [378, 20.5, 6, 63]],
  ['fasulye_cig', 'Kuru fasulye (çiğ)', ['çiğ kuru fasulye', 'cig kuru fasulye', 'kuru fasulye çiğ', 'çiğ fasulye'], [333, 23.4, 0.9, 60]],
  ['patates_cig', 'Patates (çiğ)', ['çiğ patates', 'cig patates', 'patates çiğ'], [77, 2, 0.1, 17], 170, 'adet'],
  ['tavuk_gogsu_cig', 'Tavuk göğsü (çiğ)', ['çiğ tavuk göğsü', 'cig tavuk gogsu', 'tavuk göğsü çiğ', 'çiğ tavuk', 'cig tavuk'], [120, 22.5, 2.6, 0]],
  ['kiyma_cig', 'Dana kıyma (çiğ, %20 yağlı)', ['çiğ kıyma', 'cig kiyma', 'kıyma çiğ', 'çiğ dana kıyma'], [254, 17.2, 20, 0]],
]);

const SNACKS = make('atıştırmalık', [
  ['findik', 'Fındık', ['fındık', 'findik'], [628, 15, 61, 17]],
  ['yer_fistigi', 'Yer fıstığı', ['yer fıstığı', 'fıstık'], [567, 26, 49, 16]],
  ['protein_bar', 'Protein bar', ['protein bar', 'protein barı'], [350, 30, 10, 35], 60, 'adet'],
  ['bitter', 'Bitter çikolata', ['bitter çikolata', 'çikolata', 'cikolata'], [550, 7, 35, 46], 10, 'kare'],
  ['pirinc_patlagi', 'Pirinç patlağı', ['pirinç patlağı', 'pirinc patlagi'], [385, 8, 3, 81], 9, 'adet'],
]);

const DRINKS = make('içecek', [
  ['ayran', 'Ayran', ['ayran'], [35, 1.7, 1.8, 2.7], 200, 'bardak'],
  ['kola', 'Kola', ['kola', 'coca cola'], [42, 0, 0, 10.6], 330, 'kutu'],
  ['portakal_suyu', 'Portakal suyu', ['portakal suyu'], [45, 0.7, 0.2, 10.4], 200, 'bardak'],
  ['latte', 'Latte', ['latte', 'sütlü kahve'], [56, 3, 3, 4.6], 350, 'bardak'],
  ['cay_sekerli', 'Şekerli çay', ['şekerli çay'], [16, 0, 0, 4], 100, 'bardak'],
]);

// Sporcu ürünleri: jenerik ürünler, piyasadaki etiketlerin ortalaması (marka değil).
const SPORT = make('sporcu', [
  ['whey_isolate', 'Whey izolat', ['whey izolat', 'izolat protein', 'whey isolate'], [370, 88, 1, 2], 30, 'ölçek'],
  ['casein', 'Kazein protein', ['kazein', 'casein'], [360, 80, 1.5, 6], 30, 'ölçek'],
  ['gainer', 'Gainer (kilo aldırıcı toz)', ['gainer', 'mass gainer', 'kilo aldırıcı'], [380, 20, 3, 68], 50, 'ölçek'],
  ['kreatin', 'Kreatin', ['kreatin', 'creatine'], [0, 0, 0, 0], 5, 'ölçek'],
  ['protein_puding', 'Protein puding', ['protein puding', 'protein pudingi'], [80, 10, 1.5, 6.5], 200, 'kase'],
  ['protein_icecek', 'Hazır protein içeceği', ['protein içeceği', 'protein shake', 'proteinli süt'], [60, 8, 1, 5], 250, 'şişe'],
  ['protein_yogurt', 'Proteinli yoğurt', ['proteinli yoğurt', 'protein yoğurt', 'yüksek proteinli yoğurt'], [65, 10, 0.5, 5], 150, 'kase'],
  ['enerji_jeli', 'Enerji jeli', ['enerji jeli', 'koşu jeli'], [250, 0, 0, 62], 40, 'adet'],
  ['izotonik', 'İzotonik içecek', ['izotonik', 'sporcu içeceği'], [26, 0, 0, 6.5], 500, 'şişe'],
  ['yulaf_unu', 'Yulaf unu', ['yulaf unu'], [404, 14.7, 9.1, 65.7], 10, 'yemek kaşığı'],
]);

// Ek temel gıdalar, meyve ve sebzeler: USDA FoodData Central (SR Legacy) değerleri, yuvarlanmış.
const EXTRA = make('temel', [
  ['sut_az_yagli', 'Süt (az yağlı)', ['az yağlı süt', 'yarım yağlı süt', 'light süt'], [46, 3.3, 1.5, 4.8], 200, 'bardak'],
  ['sut_yagsiz', 'Süt (yağsız)', ['yağsız süt'], [34, 3.4, 0.1, 5], 200, 'bardak'],
  ['yogurt_az_yagli', 'Yoğurt (az yağlı)', ['az yağlı yoğurt', 'light yoğurt'], [46, 3.8, 1.5, 4.5]],
  ['labne', 'Labne', ['labne', 'krem peynir'], [235, 6, 22, 3], 20, 'yemek kaşığı'],
  ['tulum', 'Tulum peyniri', ['tulum peyniri', 'tulum'], [380, 22, 32, 2]],
  ['tavuk_kanat', 'Tavuk kanat (pişmiş)', ['tavuk kanat', 'kanat'], [290, 26.9, 19.5, 0], 30, 'adet'],
  ['kuzu', 'Kuzu eti (pişmiş)', ['kuzu eti', 'kuzu', 'kuzu pirzola'], [258, 25.6, 16.5, 0]],
  ['sardalya', 'Sardalya (konserve)', ['sardalya', 'sardalye'], [208, 24.6, 11.5, 0]],
  ['uskumru', 'Uskumru (pişmiş)', ['uskumru'], [262, 23.9, 17.8, 0]],
  ['ton_yagli', 'Ton balığı (konserve, yağlı)', ['yağlı ton', 'zeytinyağlı ton balığı'], [198, 29.1, 8.2, 0]],
  ['cavdar_ekmegi', 'Çavdar ekmeği', ['çavdar ekmeği', 'çavdar'], [259, 8.5, 3.3, 48.3], 30, 'dilim'],
  ['bazlama', 'Bazlama', ['bazlama'], [270, 8, 3, 53], 150, 'adet'],
  ['kuskus', 'Kuskus (pişmiş)', ['kuskus'], [112, 3.8, 0.2, 23.2]],
  ['misir', 'Mısır (haşlanmış)', ['mısır', 'haşlanmış mısır', 'közde mısır'], [96, 3.4, 1.5, 21], 90, 'koçan'],
  ['beyaz_un', 'Beyaz un', ['beyaz un', 'buğday unu'], [364, 10.3, 1, 76.3], 10, 'yemek kaşığı'],
  ['tam_bugday_unu', 'Tam buğday unu', ['tam buğday unu'], [340, 13.2, 2.5, 72], 10, 'yemek kaşığı'],
  ['armut', 'Armut', ['armut'], [57, 0.4, 0.1, 15.2], 180, 'adet'],
  ['mandalina', 'Mandalina', ['mandalina'], [53, 0.8, 0.3, 13.3], 80, 'adet'],
  ['uzum', 'Üzüm', ['üzüm', 'uzum'], [69, 0.7, 0.2, 18.1]],
  ['karpuz', 'Karpuz', ['karpuz'], [30, 0.6, 0.2, 7.6]],
  ['kavun', 'Kavun', ['kavun'], [34, 0.8, 0.2, 8.2]],
  ['kivi', 'Kivi', ['kivi'], [61, 1.1, 0.5, 14.7], 75, 'adet'],
  ['seftali', 'Şeftali', ['şeftali', 'seftali'], [39, 0.9, 0.3, 9.5], 150, 'adet'],
  ['ananas', 'Ananas', ['ananas'], [50, 0.5, 0.1, 13.1]],
  ['yaban_mersini', 'Yaban mersini', ['yaban mersini'], [57, 0.7, 0.3, 14.5]],
  ['nar', 'Nar', ['nar', 'nar tanesi'], [83, 1.7, 1.2, 18.7]],
  ['kiraz', 'Kiraz', ['kiraz'], [63, 1.1, 0.2, 16]],
  ['kayisi', 'Kayısı', ['kayısı', 'kayisi'], [48, 1.4, 0.4, 11.1], 35, 'adet'],
  ['kuru_kayisi', 'Kuru kayısı', ['kuru kayısı'], [241, 3.4, 0.5, 62.6], 8, 'adet'],
  ['kuru_uzum', 'Kuru üzüm', ['kuru üzüm'], [299, 3.1, 0.5, 79.2]],
  ['kuru_incir', 'Kuru incir', ['kuru incir', 'incir'], [249, 3.3, 0.9, 63.9], 20, 'adet'],
  ['havuc', 'Havuç', ['havuç', 'havuc'], [41, 0.9, 0.2, 9.6], 60, 'adet'],
  ['marul', 'Marul', ['marul', 'yeşillik'], [15, 1.4, 0.2, 2.9]],
  ['biber', 'Yeşil biber', ['yeşil biber', 'biber'], [20, 0.9, 0.2, 4.6]],
  ['sogan', 'Soğan', ['soğan', 'sogan'], [40, 1.1, 0.1, 9.3], 110, 'adet'],
  ['kabak', 'Kabak', ['kabak'], [17, 1.2, 0.3, 3.1]],
  ['patlican', 'Patlıcan', ['patlıcan', 'patlican'], [25, 1, 0.2, 5.9]],
  ['karnabahar', 'Karnabahar', ['karnabahar'], [25, 1.9, 0.3, 5]],
  ['mantar', 'Mantar', ['mantar'], [22, 3.1, 0.3, 3.3]],
  ['bezelye', 'Bezelye (haşlanmış)', ['bezelye'], [78, 5.2, 0.3, 14.3]],
  ['roka', 'Roka', ['roka'], [25, 2.6, 0.7, 3.7]],
]);

const MORE_SNACKS = make('atıştırmalık', [
  ['kaju', 'Kaju', ['kaju'], [553, 18.2, 43.8, 30.2]],
  ['kabak_cekirdegi', 'Kabak çekirdeği', ['kabak çekirdeği'], [559, 30.2, 49, 10.7]],
  ['ay_cekirdegi', 'Ay çekirdeği', ['ay çekirdeği', 'çekirdek'], [584, 20.8, 51.5, 20]],
  ['leblebi', 'Leblebi', ['leblebi'], [370, 22, 6, 58]],
  ['chia', 'Chia tohumu', ['chia'], [486, 16.5, 30.7, 42.1], 12, 'yemek kaşığı'],
  ['keten', 'Keten tohumu', ['keten tohumu'], [534, 18.3, 42.2, 28.9], 10, 'yemek kaşığı'],
  ['tahin', 'Tahin', ['tahin'], [595, 17, 53.8, 21.2], 15, 'yemek kaşığı'],
  ['pekmez', 'Pekmez', ['pekmez'], [290, 0.5, 0, 72], 20, 'yemek kaşığı'],
  ['sutlu_cikolata', 'Sütlü çikolata', ['sütlü çikolata'], [535, 7.7, 29.7, 59.4], 10, 'kare'],
  ['cips', 'Patates cipsi', ['cips'], [536, 7, 34.6, 52.9]],
  ['dondurma', 'Dondurma', ['dondurma'], [207, 3.5, 11, 23.6], 60, 'top'],
]);

const MORE_DRINKS = make('içecek', [
  ['kahve', 'Sade kahve', ['kahve', 'türk kahvesi', 'filtre kahve', 'americano'], [1, 0.1, 0, 0], 150, 'fincan'],
  ['light_kola', 'Şekersiz kola', ['şekersiz kola', 'light kola', 'zero kola'], [0, 0, 0, 0], 330, 'kutu'],
  ['maden_suyu', 'Maden suyu', ['maden suyu', 'soda'], [0, 0, 0, 0], 200, 'şişe'],
  ['meyve_suyu', 'Meyve suyu', ['meyve suyu', 'elma suyu'], [46, 0.1, 0.1, 11.3], 200, 'bardak'],
  ['enerji_icecegi', 'Enerji içeceği', ['enerji içeceği'], [45, 0, 0, 11], 250, 'kutu'],
]);

// Ek Türk yemekleri: ev ve esnaf tariflerinin ortalaması (TÜRKOMP değerlerine yakın), 100 g başına.
const MORE_DISHES = make('yemek', [
  ['tavuklu_pilav', 'Tavuklu pilav', ['tavuklu pilav', 'pilav üstü tavuk', 'tavuk pilav'], [165, 9, 5, 21], 300, 'porsiyon'],
  ['mercimek_kofte', 'Mercimek köftesi', ['mercimek köftesi'], [170, 6, 5, 25], 30, 'adet'],
  ['sigara_boregi', 'Sigara böreği', ['sigara böreği'], [300, 9, 18, 26], 30, 'adet'],
  ['tantuni', 'Tantuni', ['tantuni'], [210, 13, 9, 19], 250, 'adet'],
  ['kokorec', 'Kokoreç', ['kokoreç', 'kokorec'], [270, 12, 18, 15], 250, 'porsiyon'],
  ['midye_dolma', 'Midye dolma', ['midye dolma', 'midye'], [180, 6, 6, 26], 20, 'adet'],
  ['tarhana', 'Tarhana çorbası', ['tarhana'], [60, 2, 2, 8.5], 250, 'kase'],
  ['yayla_corbasi', 'Yayla çorbası', ['yayla çorbası', 'yayla'], [55, 2.5, 2.2, 6.5], 250, 'kase'],
  ['domates_corbasi', 'Domates çorbası', ['domates çorbası'], [50, 1.2, 2.2, 6.5], 250, 'kase'],
  ['turlu', 'Türlü', ['türlü', 'turlu'], [80, 2, 5, 7], 250, 'porsiyon'],
  ['ispanak_yemegi', 'Ispanak yemeği', ['ıspanak yemeği', 'ispanak yemeği'], [70, 3, 4.5, 4.5], 250, 'porsiyon'],
  ['et_sote', 'Et sote', ['et sote'], [170, 17, 10, 3], 250, 'porsiyon'],
  ['tas_kebabi', 'Tas kebabı', ['tas kebabı', 'tas kebap'], [150, 13, 9, 4.5], 300, 'porsiyon'],
  ['islak_hamburger', 'Islak hamburger', ['ıslak hamburger', 'ıslak burger'], [270, 11, 13, 27], 120, 'adet'],
  ['muhallebi', 'Muhallebi', ['muhallebi'], [115, 3.3, 3, 18.5], 150, 'kase'],
  ['patates_kizartmasi', 'Patates kızartması', ['patates kızartması', 'patates tava'], [312, 3.4, 14.7, 41.4], 120, 'porsiyon'],
  ['pankek', 'Pankek', ['pankek', 'pancake'], [227, 6.4, 9.7, 28.3], 40, 'adet'],
]);

// Sofrada sık geçen ama listede olmayanlar. Porsiyonlar ev ve esnaf ölçüsü.
const TABLE = make('yemek', [
  ['humus', 'Humus', ['humus', 'hummus'], [166, 7.9, 9.6, 14.3], 60, 'porsiyon'],
  ['haydari', 'Haydari', ['haydari'], [105, 5, 7.5, 4.5], 60, 'porsiyon'],
  ['acili_ezme', 'Acılı ezme', ['acılı ezme', 'ezme salata'], [75, 1.5, 4.5, 7], 60, 'porsiyon'],
  ['mucver', 'Mücver', ['mücver', 'mucver'], [170, 6, 11, 12], 50, 'adet'],
  ['pisi', 'Pişi', ['pişi'], [320, 7, 16, 37], 50, 'adet'],
  ['acma', 'Açma', ['açma', 'acma'], [360, 8, 14, 50], 90, 'adet'],
  ['cilbir', 'Çılbır', ['çılbır', 'cilbir'], [135, 8.5, 9.5, 3.5], 250, 'porsiyon'],
  ['hamsi_tava', 'Hamsi tava', ['hamsi tava', 'hamsi'], [235, 19, 14.5, 7], 150, 'porsiyon'],
  ['icli_kofte', 'İçli köfte', ['içli köfte', 'icli kofte'], [235, 8.5, 12, 23], 70, 'adet'],
  ['kagit_kebabi', 'Kağıt kebabı', ['kağıt kebabı'], [165, 14, 9.5, 6], 300, 'porsiyon'],
  ['guvec', 'Etli güveç', ['güveç', 'guvec'], [120, 9, 6.5, 6], 300, 'porsiyon'],
  ['kapuska', 'Kapuska', ['kapuska', 'lahana yemeği'], [75, 3.5, 4.5, 5.5], 250, 'porsiyon'],
  ['pirasa', 'Zeytinyağlı pırasa', ['pırasa', 'pirasa'], [80, 1.5, 4.5, 8.5], 250, 'porsiyon'],
  ['barbunya', 'Zeytinyağlı barbunya', ['barbunya'], [130, 6, 5, 15.5], 200, 'porsiyon'],
  ['patates_puresi', 'Patates püresi', ['patates püresi', 'püre'], [106, 2, 4.2, 15.5], 200, 'porsiyon'],
  ['iskembe', 'İşkembe çorbası', ['işkembe'], [55, 5, 3, 2], 250, 'kase'],
  ['revani', 'Revani', ['revani'], [320, 4.5, 9.5, 54], 80, 'dilim'],
  ['tahin_helva', 'Tahin helvası', ['tahin helvası', 'helva'], [520, 12.5, 30, 50], 30, 'dilim'],
  ['lokma', 'Lokma tatlısı', ['lokma'], [340, 4, 13, 52], 15, 'adet'],
  ['tulumba', 'Tulumba tatlısı', ['tulumba'], [370, 3, 17, 51], 25, 'adet'],
]);

const TABLE_DRINKS = make('içecek', [
  ['salgam', 'Şalgam suyu', ['şalgam', 'salgam'], [15, 0.4, 0, 3.2], 250, 'bardak'],
  ['boza', 'Boza', ['boza'], [100, 1, 0.2, 23], 250, 'bardak'],
  ['sahlep', 'Salep', ['salep', 'sahlep'], [85, 2.8, 2.6, 13], 200, 'fincan'],
  ['limonata', 'Limonata', ['limonata'], [42, 0.1, 0, 10.5], 250, 'bardak'],
]);

export const MORE_FOODS: Food[] = [
  ...DISHES,
  ...MORE_DISHES,
  ...TABLE,
  ...TABLE_DRINKS,
  ...BASICS,
  ...RAW,
  ...EXTRA,
  ...SPORT,
  ...SNACKS,
  ...MORE_SNACKS,
  ...DRINKS,
  ...MORE_DRINKS,
];
