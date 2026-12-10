import { LegalDoc } from '@/components/LegalDoc';

export default function TermsScreen() {
  return (
    <LegalDoc
      updated="10 Aralık 2026"
      intro="Kagainz'ı kullanarak bu şartları kabul etmiş olursun. Lütfen dikkatlice oku."
      sections={[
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
            'Hesabını istediğin zaman Profil > Hesabı sil ile silebilirsin.',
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
          title: 'Topluluk kuralları',
          body: [
            'Sohbette ve profilinde hakaret, taciz, nefret söylemi, cinsel içerik, spam, yanıltıcı sağlık iddiaları ve başkasına ait içerik paylaşmak yasaktır.',
            'Uygunsuz içeriği şikâyet edebilirsin. Şikâyet edilen içerikleri inceler, kuralları çiğneyen içerikleri kaldırır ve gerekirse hesabı kapatırız.',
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
      ]}
    />
  );
}
