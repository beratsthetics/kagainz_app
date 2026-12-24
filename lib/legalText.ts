// Gizlilik politikası ve kullanım şartları metni. Uygulamadaki ekranlar (app/legal) ve
// mağazalar için web sayfaları (scripts/legal-pages.mjs -> public/gizlilik, public/kullanim-sartlari) bunu kullanır.
export type LegalSection = { title: string; body: string[] };
export type LegalText = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const PRIVACY: LegalText = {
  title: 'Gizlilik politikası',
  updated: '17 Aralık 2026',
  intro: "Bu politika, Kagainz uygulamasını kullanırken hangi verilerini topladığımızı, neden kullandığımızı ve haklarını anlatır. Verilerini 6698 sayılı Kişisel Verilerin Korunması Kanunu'na (KVKK) uygun işleriz.",
  sections: [
        {
          title: 'Topladığımız veriler',
          body: [
            "Hesap bilgileri: e-posta adresin, telefon numaran (girersen), Google ile girersen Google hesabının adı ve e-postası, Apple ile girersen Apple'ın paylaştığı ad ve e-posta (e-postanı gizlersen Apple'ın verdiği yönlendirme adresi).",
            'Profil: kullanıcı adın, profil fotoğrafın, hedefin, boyun, kilon, yaşın ve cinsiyetin.',
            'Kayıtların: öğünlerin, makroların, su, antrenmanların, setlerin, kilo ölçümlerin ve rozetlerin.',
            'Fotoğraflar: check-in ve form check için yüklediğin vücut fotoğrafları. Bunlar gizli depoda tutulur; sadece sen ve paketin koç yorumu içeriyorsa koçun görür.',
            'Sohbet: topluluk sohbetine yazdığın mesajlar, fotoğraflar ve sesli mesajlar diğer üyelere görünür.',
            'Sağlık verisi: izin verirsen Apple Sağlık veya Health Connect üzerinden adım sayını ve kilonu okuruz. Bu veriyi yalnızca uygulamada sana göstermek için kullanırız; reklam için kullanmaz, kimseyle paylaşmayız ve Sağlık uygulamasına bir şey yazmayız.',
            'Satın almalar: abonelik durumun. Ödeme bilgilerini biz görmeyiz; ödemeyi App Store veya Google Play alır.',
            'Teknik veriler: uygulama çöktüğünde hata kaydı ve bildirim gönderebilmek için cihazının bildirim anahtarı.',
            'Kullanım istatistiği: uygulamayı hangi gün açtığın ve hangi özellikleri (antrenman, öğün, sohbet gibi) günde kaç kez kullandığın. Bu sayıları uygulamayı geliştirmek için kullanırız. Koç, sana destek olabilmek için yönetim panelinde senin hangi gün uygulamayı açtığını ve hangi özelliği kaç kez kullandığını ayrı ayrı görebilir. Mesajlarının, öğünlerinin veya antrenmanlarının içeriği bu istatistiğe girmez; reklam için kullanmayız, dış analiz servisine göndermeyiz.',
            'Ödül kargosu: aylık sezonda ödül kazanırsan ödülü gönderebilmek için girdiğin ad soyad, telefon ve adres. Bunları sadece sen ve koç görür; yalnızca kargo için kullanılır.',
          ],
        },
        {
          title: 'Verileri neden kullanıyoruz',
          body: [
            'Hesabını açmak ve korumak, kayıtlarını cihazların arasında eşitlemek, makro hedefini ve programını hesaplamak, sıralama ve ligleri göstermek, abonelik özelliklerini açmak, hatırlatma göndermek ve uygulamadaki hataları düzeltmek için.',
            'Verilerini satmayız ve reklam için kullanmayız.',
          ],
        },
        {
          title: 'Kimlerle paylaşıyoruz',
          body: [
            'Sohbet ve profil fotoğrafların, uygunsuz içeriği engellemek için yayınlanmadan önce OpenAI tarafından otomatik olarak taranır; OpenAI sunucuları yurt dışındadır. Form check ve check-in fotoğrafları taranmaz.',
            'Hizmeti çalıştırmak için şu hizmet sağlayıcıları kullanıyoruz: Supabase (veritabanı, giriş ve dosya depolama), RevenueCat (abonelik takibi), Sentry (hata kayıtları), Expo (bildirim gönderimi), Apple ve Google (giriş, ödeme ve sağlık verisi). Bu şirketlerin sunucuları yurt dışında olabilir.',
            'Kullanıcı adın, profil fotoğrafın, seviyen, puanların, sezon kupaların ve sohbet mesajların diğer üyelere görünür.',
            'Hayalet modu için son antrenmanlarının hareketleri, ağırlıkları ve tekrarları, karşılıklı takipleştiğin üyelere görünür.',
            'Yasal bir zorunluluk olursa yetkili kurumlarla paylaşabiliriz.',
          ],
        },
        {
          title: 'Saklama ve silme',
          body: [
            'Verilerini hesabın açık olduğu sürece saklarız.',
            'Hesabını istediğin zaman Profil > Ayarlar > Hesabımı sil ile silebilirsin; uygulaman yoksa kagainz.com/hesap-silme sayfasındaki adımları izle. Hesabın, kayıtların ve yüklediğin fotoğraflar silinir. Yasal olarak saklamamız gereken kayıtlar varsa yalnızca o süre kadar tutulur.',
          ],
        },
        {
          title: 'Hakların',
          body: [
            'KVKK kapsamında verilerinin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve itiraz etme hakkın var. Bunun için destek@kagainz.com adresinden bize yazabilirsin.',
          ],
        },
        {
          title: 'Çocuklar',
          body: ['Kagainz 13 yaşından küçükler için değildir. 18 yaşından küçüksen uygulamayı velinin izniyle kullan.'],
        },
        {
          title: 'Değişiklikler',
          body: ['Bu politikayı değiştirirsek güncel hâlini bu sayfada yayınlarız; önemli değişiklikleri uygulamada ayrıca duyururuz.'],
        },
      ],
};

export const TERMS: LegalText = {
  title: 'Kullanım şartları',
  updated: '12 Aralık 2026',
  intro: "Kagainz'ı kullanarak bu şartları kabul etmiş olursun. Lütfen dikkatlice oku.",
  sections: [
        {
          title: 'Sağlık uyarısı',
          body: [
            'Kagainz bir fitness ve beslenme takip uygulamasıdır; tıbbi tavsiye vermez. Makro hedefleri, programlar ve koç yorumları genel bilgi amaçlıdır.',
            'Yeni bir diyete veya antrenman programına başlamadan önce, özellikle bir sağlık sorunun varsa, doktoruna danış. Antrenman sırasında ağrı, baş dönmesi veya rahatsızlık hissedersen hemen dur.',
          ],
        },
        {
          title: 'Hesabın',
          body: [
            'Uygulamayı kullanmak için hesap açman gerekir. Bilgilerinin doğru olmasından ve şifreni korumaktan sen sorumlusun.',
            'Hesabını istediğin zaman Profil > Ayarlar > Hesabımı sil ile silebilirsin; uygulaman yoksa kagainz.com/hesap-silme sayfasındaki adımları izle.',
          ],
        },
        {
          title: 'Abonelikler',
          body: [
            'Pro, Max ve Plus aylık veya yıllık otomatik yenilenen aboneliklerdir. Ödeme, satın alma onayıyla App Store veya Google Play hesabından alınır.',
            'Abonelik, dönem bitmeden en az 24 saat önce iptal edilmezse aynı süre ve fiyatla otomatik yenilenir. Yenileme ücreti dönem bitmeden önceki 24 saat içinde alınır.',
            'Aboneliğini App Store veya Google Play hesap ayarlarından yönetebilir ve iptal edebilirsin. İptal, mevcut dönemin sonunda geçerli olur; kullanılmayan süre için iade mağazanın kurallarına tabidir.',
            'Ücretsiz deneme sunulursa, deneme bitmeden iptal etmezsen ücretli aboneliğe geçilir.',
          ],
        },
        {
          title: 'Sezon ve ödüller',
          body: [
            'Aylık sezon sıralaması, ay boyunca ligde kazanılan puana göre yapılır. Sıralama şansa değil, kayıtlı antrenman ve beslenme puanına dayanır; çekiliş yapılmaz.',
            'Ayın ilk 3 sırası için ödüller her ay uygulamada duyurulur. Ödül nakde çevrilemez, değiştirilemez ve yalnızca Türkiye içindeki adreslere gönderilir.',
            'Kazanan, kargo bilgisini sezonun bittiği ayı izleyen ayın sonuna kadar girmezse ödül hakkı düşer. Sahte kayıt, hile veya kural ihlali tespit edilirse puanlar ve ödül iptal edilir.',
          ],
        },
        {
          title: 'Topluluk kuralları',
          body: [
            'Sohbette ve profilinde hakaret, taciz, nefret söylemi, cinsel içerik, spam, yanıltıcı sağlık iddiaları ve başkasına ait içerik paylaşmak yasaktır.',
            'Uygunsuz içeriği şikâyet edebilirsin. Şikâyet edilen içerikleri inceler, kuralları çiğneyen içerikleri kaldırır ve gerekirse hesabı kapatırız.',
            'Fotoğraflar otomatik taranır; +18 fotoğraf paylaşan hesap anında kapatılır. Küfürde ısrar edenler geçici olarak susturulur. Karara uygulamadan itiraz edebilir ya da destek@kagainz.com adresine yazabilirsin.',
          ],
        },
        {
          title: 'İçeriğin',
          body: [
            'Paylaştığın içerik sana aittir. Paylaşarak, onu uygulamada diğer üyelere göstermemiz için bize izin vermiş olursun.',
          ],
        },
        {
          title: 'Sorumluluk',
          body: [
            'Uygulamayı olduğu gibi sunuyoruz. Kesintisiz veya hatasız çalışacağını garanti etmiyoruz. Uygulamadaki bilgilere dayanarak yaptığın antrenman ve beslenme kararlarının sonuçlarından yasaların izin verdiği ölçüde sorumlu değiliz.',
          ],
        },
        {
          title: 'Değişiklikler',
          body: ['Bu şartları değiştirirsek güncel hâlini bu sayfada yayınlarız. Değişiklikten sonra uygulamayı kullanmaya devam etmen, yeni şartları kabul ettiğin anlamına gelir.'],
        },
      ],
};

// Google Play'in istediği, uygulama dışından da açılabilen hesap silme sayfası (kagainz.com/hesap-silme).
export const DELETION: LegalText = {
  title: 'Hesabını sil',
  updated: '16 Aralık 2026',
  intro: 'Kagainz hesabını ve hesabındaki verileri istediğin zaman silebilirsin. Silme kalıcıdır, geri alınamaz.',
  sections: [
    {
      title: 'Uygulamadan',
      body: ['Kagainz uygulamasında Profil sekmesini aç, sağ üstteki dişliye (Ayarlar) dokun, en alttaki "Hesabımı sil"e dokun ve onayla.'],
    },
    {
      title: 'Uygulaman yoksa',
      body: [
        'Bir tarayıcıdan kagainz.com adresine git ve Kagainz hesabınla giriş yap.',
        'Profil > Ayarlar > "Hesabımı sil" adımlarını izle.',
      ],
    },
    {
      title: 'Neler silinir',
      body: [
        'Hesabın, profilin, öğün ve antrenman kayıtların, check-in ve form check fotoğrafların, sohbet mesajların ve yüklediğin dosyalar hemen silinir.',
        'Yasal olarak saklamamız gereken kayıtlar (ör. satın alma kayıtları) varsa yalnızca yasal süre kadar, hesabınla eşleşmeyecek şekilde tutulur.',
      ],
    },
    {
      title: 'Abonelik',
      body: ['Hesabını silmek aboneliğini iptal etmez. Ücretli üyeliğin varsa App Store ya da Google Play abonelik ayarlarından ayrıca iptal et.'],
    },
  ],
};
