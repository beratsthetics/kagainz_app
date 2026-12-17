# Kagainz yayın planı

Hedef: **13–15 Ocak 2027** App Store ve Google Play'de yayın.
Bu listedeki adımlar senin hesaplarında yapılır (hesap açma, ödeme, şartları kabul etme, mağaza formları). Kod tarafı bu repoda hazır tutulur.

## Önce bil: Google Play'in 14 günlük test kuralı

2023 sonrasında açılan **kişisel** Google Play geliştirici hesapları, uygulamayı herkese açmadan önce kapalı testte **en az 12 test kullanıcısıyla 14 gün üst üste** test yapmak zorunda (2026 ortasındaki kural; Play Console'da güncelini kontrol et). Ocak ortasına yetişmek için kapalı test **en geç 22 Aralık'ta** başlamalı. Şirket (kurumsal) hesapta bu kural yok, ama kurumsal hesap D-U-N-S numarası istediği için açılması daha uzun sürer.

## Tarihli adımlar

### 14–15 Aralık: hesaplar ve kararlar
- [ ] **Apple Developer Program** üyeliği (yıllık 99 USD). Kişisel hesap genelde 1–2 günde onaylanır.
- [ ] **Google Play Console** hesabı (tek seferlik 25 USD) ve kimlik doğrulaması.
- [ ] **Paket fiyatları:** Pro 150 TL. Plus ve Max için fiyat ve ne vereceklerine karar ver; Plus'ın Pro'dan farkı net değilse 3 pakete (Ücretsiz, Pro, Max) inmeyi düşün. Fiyatsız paketler uygulamada zaten gizleniyor.
- [ ] 12+ kişilik test grubunu topla (arkadaşlar, salon üyeleri). Gmail adresleri lazım.

### 15–16 Aralık: EAS ve uygulama kayıtları
- [ ] `npx eas-cli@latest login` ve repo klasöründe `npx eas-cli@latest init` (app.json'a projectId yazar; bu değişikliği commit'le).
- [ ] **App Store Connect**'te uygulama kaydı: Bundle ID `com.kagainz.app`, Sign in with Apple ve HealthKit yetenekleri açık.
- [ ] **Play Console**'da uygulama kaydı: paket adı `com.kagainz.app`.
- [ ] expo.dev > Proje > Environment variables: `.env.example`'daki `EXPO_PUBLIC_*` değerlerini development, preview ve production ortamlarına ekle.

### 16–18 Aralık: veritabanı ve abonelikler
- [ ] Açık PR'ları birleştirdikten sonra bekleyen SQL'leri **sırayla** çalıştır: `0033` (PR 26), `0035` (PR 28), `0036` (PR 29), `0037` (PR 32). Daha önce çalıştırmadığın eski bir dosya varsa onu da sırasına göre çalıştır.
  - Tek seferde almak için: `npm run migrations:bundle 0033 0037 > bekleyen.sql`, sonra Supabase > SQL Editor'e yapıştır.
- [ ] Supabase > Database > Extensions > **pg_cron**'u aç; 0031 ve 0034'teki `cron.schedule` bloklarını tekrar çalıştır (lig kapanışı, sezon, planlı duyurular bunlara bağlı).
- [ ] App Store Connect ve Play Console'da abonelik ürünlerini oluştur (Pro, gerekiyorsa Plus ve Max; aylık/yıllık).
- [ ] **RevenueCat:** proje, iOS ve Android uygulamaları, entitlement kimlikleri tam olarak `pro`, `plus`, `max`; ürünleri bunlara bağla, bir "default" offering kur.
- [ ] RevenueCat webhook'u: `supabase functions deploy revenuecat --no-verify-jwt`, ardından `supabase secrets set REVENUECAT_WEBHOOK_AUTH=... REVENUECAT_SECRET_KEY=...`, RevenueCat > Integrations > Webhooks'a fonksiyon adresini ve aynı Authorization değerini gir.
- [ ] Push bildirimleri: `supabase functions deploy push`.
- [ ] Her şeyin kurulu olduğunu **Panel > Yayın kontrolü**'nden kontrol et (SQL'ler, pg_cron görevleri, bildirim tetikleyicisi, EAS proje kimliği, RevenueCat anahtarları).

### 18–20 Aralık: telefonla giriş ve ilk gerçek cihaz testi
- [ ] Telefonla giriş için Supabase > Authentication > Providers > Phone'da bir SMS sağlayıcısı (Twilio, Vonage, MessageBird) bağla, sonra `.env`'e `EXPO_PUBLIC_PHONE_LOGIN=1` ekle. Bu ayar olmadan giriş ekranında telefon butonu görünmez.
- [ ] `npx eas-cli@latest build --profile development --platform all` ile geliştirme build'i al ve kendi telefonuna kur.
- [ ] `npx eas-cli@latest build --profile preview --platform android` (APK) ile hızlı test.
- [ ] Sentry: proje aç, DSN'i EAS ortamlarına ekle. Kaynak haritaları için production ortamına `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` ekle (eklenmezse build yine geçer, sadece hata satırları okunaksız olur).

### En geç 22 Aralık: kapalı testler başlar
- [ ] `npx eas-cli@latest build --profile production --platform all`
- [ ] Android: Play Console > Test > **Kapalı test** kanalına yükle, 12+ test kullanıcısını ekle. 14 günlük sayaç başlar.
- [ ] iOS: `npx eas-cli@latest submit -p ios` ile **TestFlight**'a gönder, iç test grubuna kendini ekle.
- [ ] Sandbox hesabıyla satın alma testi: Pro alınca `profiles.tier` RevenueCat webhook'u ile `pro` oluyor mu?

### 27 Aralık – 3 Ocak: mağaza formları ve görseller
- [ ] Gizlilik, şartlar ve hesap silme sayfalarını yayınla (`scripts/legal-pages.mjs` ile üretilir; kagainz.com/gizlilik, /kullanim-sartlari ve /hesap-silme).
- [ ] Play Console > Uygulama içeriği > Veri güvenliği'nde **hesap silme** adresi olarak kagainz.com/hesap-silme'yi gir.
- [ ] Apple **App Privacy** ve Google **Data safety** formları: hesap, sağlık (adım/kilo), fotoğraf/video, ses, mesajlar, satın almalar, Sentry hata kayıtları.
- [ ] Google **Health Connect** izin beyanı (READ_STEPS, READ_WEIGHT) ve Apple HealthKit açıklaması.
- [ ] Yaş derecelendirmesi anketleri; uygulamada kullanıcı sohbeti ve şikayet/engelleme olduğunu belirt.
- [ ] Ekran görüntüleri: iPhone 6.9", Android telefon; ikon, kısa ve uzun açıklama (TR, istersen EN).
- [ ] Apple inceleme ekibi için demo hesap (e-posta ile giriş).

### 5–8 Ocak: son build ve incelemeye gönderme
- [ ] Testlerden gelen hataları düzelt, son production build.
- [ ] iOS: App Store incelemesine gönder (genelde 1–3 gün; red gelirse düzeltip tekrar).
- [ ] Android: 14 gün dolunca (≈5 Ocak) Play Console'da **üretime erişim başvurusu**, onaydan sonra üretim sürümü.

### 13–15 Ocak: yayın
- [ ] İki mağazada yayınla, Sentry ve RevenueCat panelini ilk günlerde izle.

## Repoda hazır olanlar
- **CI** (`.github/workflows/ci.yml`): her PR'da tip kontrolü, testler, migration numarası kontrolü.
- **EAS profilleri** (`eas.json`): development (geliştirme build'i), preview (Android'de APK), production (otomatik sürüm numarası).
- **`.env.example`**: uygulamanın okuduğu tüm değişkenler.
- **Migration betiği**: `npm run migrations:list`, `npm run check:migrations`, `npm run migrations:bundle <baş> [son]`.
- `npm run typecheck`, `npm test`.
