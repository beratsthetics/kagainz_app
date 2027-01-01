# Kagainz

iOS, Android ve web için tek kod tabanlı fitness uygulaması (Expo / React Native + Supabase).

## Özellikler
- **Makro:** yazarak hesaplama, 150+ besin (Türk yemekleri dahil), Open Food Facts araması, barkod okutma (ücretsiz günde 3), kişisel hedef sihirbazı, öğün bölümleri, su takibi, favoriler, haftalık yemek planı ve alışveriş listesi (Pro).
- **Antrenman:** kas haritası ve hareket animasyonları, 36 hareketlik kütüphane, set/kg/tekrar kaydı (önceki değerler gri), dinlenme sayacı ve bildirimi, rekorlar (e1RM), kas grubu başına haftalık set, koçun atadığı program.
- **Topluluk:** kanallar: #duyurular (sadece koç yazar), #genel, #öğünler, #antrenmanlar, #koça-sor (herkes okur, Pro ve üstü yazar), #pro-salon, #max-salonu; fotoğraf, tepkiler, yanıt, antrenmanı kart olarak paylaşma, koç rozeti ve sabitleme, şikayet / engelle / sustur / sil, haftalık meydan okuma.
- **Koçluk:** tek koç (uygulamanın sahibi). Üyeyle birebir mesaj yok; sorular #koça-sor kanalından sorulur. Check-in ve koç yorumu (Plus ayda bir, Max her hafta), form check (Max, ayda bir; ön/yan/arka fotoğraf, isteğe bağlı video), yönetim paneli (check-in, form check, şikayetler, üye paketi, program atama).
- **Paketler:** Ücretsiz / Pro (150 TL) / Plus / Max. Plus ve Max'ın fiyatı belli olana kadar paket ekranında görünmez. Ayrıntı: `lib/tiers.ts`.
- **İlerleme:** seri, rozet duvarı, kalori/protein/kilo grafikleri, kutlamalar, açık/koyu tema, akşam hatırlatması, push bildirimleri.
- **Hesap senkronu:** günlük, hedefler, antrenmanlar ve rozetler `user_data` tablosuyla her cihazda aynı.

## Kurulum
```bash
npm install
npx expo start
```

## Supabase
1. supabase.com'da proje aç.
2. `supabase/migrations/0001_init.sql` dosyasını SQL Editor'de çalıştır.
3. Giriş yöntemleri (Authentication):
   - **E-posta:** Email templates > "Magic Link" ve "Confirm signup" şablonlarına `{{ .Token }}` ekle; böylece e-postaya 6 haneli kod gider.
   - **Telefon:** Sign In / Providers > Phone'u aç, SMS sağlayıcısı (Twilio vb.) bağla, sonra `.env`'e `EXPO_PUBLIC_PHONE_LOGIN=1` ekle. Bu ayar olmadan giriş ekranında telefon butonu görünmez. Chat'e yazmak için telefon gerekmez.
   - **Google:** Google Cloud'da OAuth istemcisi oluştur, Sign In / Providers > Google'a Client ID ve Secret'ı gir.
   - URL Configuration > Redirect URLs: `kagainz://**`, `exp://**`, `http://localhost:8081/**`.
4. `supabase/migrations/0002_features.sql` dosyasını SQL Editor'de çalıştır (tekrar çalıştırılabilir).
5. Kendini koç yap: `update public.profiles set role = 'coach' where username = 'KULLANICI_ADIN';`
6. Fonksiyonlar (Supabase CLI ile):
   ```bash
   npx supabase login
   npx supabase link --project-ref PROJE_REF
   npx supabase functions deploy push
   npx supabase functions deploy delete-account
   ```
   `delete-account` hesap silinirken üyenin bütün dosyalarını sunucuda siler (JWT denetimi açık kalır, `--no-verify-jwt` kullanma).
7. Bildirim webhook'u: Database > Webhooks > Create: tablo `notifications`, olay `Insert`, tür "Supabase Edge Functions", fonksiyon `push`.
8. Push bildirimleri için bir kez `npx eas init` (app.json'a proje kimliği ekler) ve geliştirme derlemesi (`npx eas build --profile development`). Expo Go'da uzak bildirim çalışmaz; yerel hatırlatmalar çalışır.
9. Üyelik seviyesi `profiles.tier` sütunundadır; istemci değiştiremez. Koç panelinden elle verilebilir; mağaza satın almalarında RevenueCat webhook'u yazar.
10. **RevenueCat (abonelik):**
    - RevenueCat'te iOS ve Android uygulamalarını ekle; entitlement'lar `pro`, `plus`, `max`.
    - Varsayılan offering'de paket kimlikleri: `pro_month`, `pro_year`, `plus_month`, `plus_year`, `max_month`, `max_year`.
    - `.env` ve EAS ortam değişkenleri: `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (public SDK anahtarları).
    - Webhook fonksiyonu:
      ```bash
      npx supabase secrets set REVENUECAT_WEBHOOK_AUTH=UZUN_RASTGELE_DEGER REVENUECAT_SECRET_KEY=sk_...
      npx supabase functions deploy revenuecat --no-verify-jwt
      # Uygulama satın almadan hemen sonra da bu fonksiyonu kendi oturumuyla çağırır; paket webhook beklenmeden açılır.
      ```
      RevenueCat > Integrations > Webhooks: URL `https://PROJE_REF.supabase.co/functions/v1/revenuecat`, Authorization başlığı `REVENUECAT_WEBHOOK_AUTH` değeri.
11. **Sentry (çökme raporları):** `EXPO_PUBLIC_SENTRY_DSN` ortam değişkeni; derlemede kaynak haritaları için EAS'te `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` (gizli). DSN yoksa ya da geliştirme modunda Sentry kapalıdır.
12. **Derleme:** `npx eas init`, sonra `npx eas build --profile development` (geliştirme), `preview` (test), `production` (mağaza). Ayarlar `eas.json`'da.
13. **Lig ve düello:** `0031_competition.sql` çalıştırmadan önce Supabase > Database > Extensions'tan `pg_cron`'u aç (haftalık kapanış ve pazar bildirimi bununla çalışır).
14. **Instagram hikâyesi paylaşımı:** developers.facebook.com'da bir uygulama oluştur, App ID'yi `EXPO_PUBLIC_FACEBOOK_APP_ID` olarak EAS'e ekle (gizli değildir). Yoksa paylaşım normal menüyle çalışır. Sadece EAS build'de çalışır, Expo Go'da çalışmaz.

## Önizleme modu ve ekran görüntüleri

`EXPO_PUBLIC_PREVIEW=1` ile derlenen web sürümü gerçek ekranları örnek verilerle açar. Supabase'e hiç bağlanmaz: `lib/supabase.ts` bu bayrakla `lib/preview/mockSupabase.ts` içindeki sahte istemciyi kullanır, örnek veriler `lib/preview/fixtures.ts` içindedir ve cihaz deposuna bir kez yazılır. Bayrak verilmeyen derlemelerde (uygulama mağazası, EAS) hiçbir şey değişmez.

```bash
npm run screenshots                                   # derler, screenshots/ klasörüne PNG yazar (440x956)
npm run screenshots -- --only bugun,profil --no-build # sadece seçili ekranlar, derlemeden
npm run screenshots -- --out ./ekranlar               # başka klasöre
```

Ekran listesi `scripts/screenshots/screens.json` dosyasındadır (`click` ile bir öğeye basılıp açılan pencere de çekilebilir). Adrese `?previewTier=max` eklenirse örnek kullanıcının paketi değişir, `?previewEmpty=checkins,form_checks` ile o tablolar boş gelir (boş durum ekranları için), `?previewWorkout=1` ile süren bir antrenman açılır. Tarayıcı olarak önce Playwright denenir (`npm i -D playwright && npx playwright install chromium`); yoksa Qt WebEngine kullanılır (Ubuntu: `apt install python3-pyqt6.qtwebengine python3-pyqt6.sip xvfb`).

## Web önizlemesi (kagainz.com/app)

Uygulama çıkmadan bekleyenlerin tarayıcıdan gezebildiği sürüm. Önizleme modunun örnek verilerini kullanır: hesap açılmaz, Supabase'e bağlanılmaz, yazılanlar yalnız o tarayıcıda kalır. Geniş ekranda solda rehber (ekran listesi, kısa tur, paket seçici), sağda telefon boyutunda uygulama açılır; telefonda uygulama tam ekrandır, üstte "Önizleme" çubuğu ve Rehber düğmesi vardır. Satın alma web'de yoktur (paketler ekranı bunu yazar), barkod ekranı kamera istemez, yönetim ve koç ekranları açılmaz.

```bash
npm run web:app     # EXPO_PUBLIC_DEMO=1 ile derler, dist-app/ klasörüne yazar (adresler /app ile başlar)
```

`dist-app/` içeriği sunucuda `/app` klasörüne konur. Tek sayfalık uygulama olduğu için sunucu `/app` altındaki bilinmeyen adresleri (`/app/macros` gibi) `/app/index.html`'e göndermelidir. Başka bir yol için `KAGAINZ_WEB_BASE=/yol npm run web:app`. Kod: `lib/demo.ts`, `components/demo/DemoShell.tsx`, `app.config.js`.

## Sıradaki adımlar
- Ana ekran widget'ı (geliştirme derlemesi ve native kod gerektirir)
