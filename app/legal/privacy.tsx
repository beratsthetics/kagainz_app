import { LegalDoc } from '@/components/LegalDoc';

export default function PrivacyScreen() {
  return (
    <LegalDoc
      updated="10 Aralık 2026"
      intro="Bu politika, Kagainz uygulamasını kullanırken hangi verilerini topladığımızı, neden kullandığımızı ve haklarını anlatır. Verilerini 6698 sayılı Kişisel Verilerin Korunması Kanunu'na (KVKK) uygun işleriz."
      sections={[
        {
          title: 'Topladığımız veriler',
          body: [
            'Hesap bilgileri: e-posta adresin, telefon numaran (girersen) ve Google ile girersen Google hesabının adı ve e-postası.',
            'Profil: kullanıcı adın, profil fotoğrafın, hedefin, boyun, kilon, yaşın ve cinsiyetin.',
            'Kayıtların: öğünlerin, makroların, su, antrenmanların, setlerin, kilo ölçümlerin ve rozetlerin.',
            'Fotoğraflar: check-in ve form check için yüklediğin vücut fotoğrafları. Bunlar gizli depoda tutulur; sadece sen ve paketin koç yorumu içeriyorsa koçun görür.',
            'Sohbet: topluluk sohbetine yazdığın mesajlar, fotoğraflar ve sesli mesajlar diğer üyelere görünür.',
            'Sağlık verisi: izin verirsen Apple Sağlık veya Health Connect üzerinden adım sayını ve kilonu okuruz. Bu veriyi yalnızca uygulamada sana göstermek için kullanırız; reklam için kullanmaz, kimseyle paylaşmayız ve Sağlık uygulamasına bir şey yazmayız.',
            'Satın almalar: abonelik durumun. Ödeme bilgilerini biz görmeyiz; ödemeyi App Store veya Google Play alır.',
            'Teknik veriler: uygulama çöktüğünde hata kaydı ve bildirim gönderebilmek için cihazının bildirim anahtarı.',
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
            'Hizmeti çalıştırmak için şu hizmet sağlayıcıları kullanıyoruz: Supabase (veritabanı, giriş ve dosya depolama), RevenueCat (abonelik takibi), Sentry (hata kayıtları), Expo (bildirim gönderimi), Apple ve Google (giriş, ödeme ve sağlık verisi). Bu şirketlerin sunucuları yurt dışında olabilir.',
            'Kullanıcı adın, profil fotoğrafın, seviyen, puanların ve sohbet mesajların diğer üyelere görünür.',
            'Yasal bir zorunluluk olursa yetkili kurumlarla paylaşabiliriz.',
          ],
        },
        {
          title: 'Saklama ve silme',
          body: [
            'Verilerini hesabın açık olduğu sürece saklarız.',
            'Hesabını istediğin zaman Profil > Hesabı sil ile silebilirsin. Hesabın, kayıtların ve yüklediğin fotoğraflar silinir. Yasal olarak saklamamız gereken kayıtlar varsa yalnızca o süre kadar tutulur.',
          ],
        },
        {
          title: 'Hakların',
          body: [
            'KVKK kapsamında verilerinin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve itiraz etme hakkın var. Bunun için mağaza sayfamızdaki destek adresinden bize yazabilirsin.',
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
      ]}
    />
  );
}
