import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-4xl px-6 py-12">
        <div className="mb-10">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← Ana sayfaya dön
          </Link>

          <h1 className="mt-6 text-4xl font-bold">
            Gizlilik ve Veri Kullanımı
          </h1>

          <p className="mt-3 text-muted-foreground">
            Son güncelleme: 12 Ağustos 2026
          </p>
        </div>

        <div className="space-y-8 rounded-2xl border bg-card p-6 md:p-10">
          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Uygulama hakkında
            </h2>

            <p className="leading-7 text-muted-foreground">
              Para Takip, kullanıcıların hesaplarını, gelirlerini,
              giderlerini ve bütçelerini takip edebilmesi amacıyla
              geliştirilmiş kişisel bir staj ve portföy projesidir.
              Veriler yalnızca uygulamanın özelliklerini sunmak için
              kullanılır.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              İşlenen bilgiler
            </h2>

            <p className="leading-7 text-muted-foreground">
              Uygulamada aşağıdaki bilgiler saklanabilir:
            </p>

            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>Kayıt ve giriş için kullanılan e-posta adresi</li>
              <li>Hesap adı, hesap türü ve para birimi</li>
              <li>Banka adı ve başlangıç bakiyesi</li>
              <li>Gelir ve gider işlemleri</li>
              <li>İşlem tarihi, açıklaması, tutarı ve kategorisi</li>
              <li>Bütçeler ve otomatik kategori kuralları</li>
              <li>Tercih edilen ana para birimi</li>
            </ul>

            <p className="leading-7 text-muted-foreground">
              Kullanıcı parolaları uygulama tarafından açık biçimde
              görülmez veya saklanmaz. Kayıt ve oturum işlemleri
              Supabase kimlik doğrulama sistemi üzerinden yürütülür.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Ekstre dosyaları
            </h2>

            <p className="leading-7 text-muted-foreground">
              Seçilen CSV, XLS, XLSX veya PDF ekstre dosyası
              kullanıcının tarayıcısında okunur. Dosyanın kendisi
              uygulamanın veritabanına yüklenmez.
            </p>

            <p className="leading-7 text-muted-foreground">
              Kullanıcı ön izleme ekranını kontrol edip onay verdikten
              sonra yalnızca geçerli işlem kayıtları hesabına
              kaydedilir.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Bilgilerin kullanım amaçları
            </h2>

            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>Kullanıcı hesabı oluşturmak ve oturumu yönetmek</li>
              <li>Gelir ve gider kayıtlarını göstermek</li>
              <li>Aylık özetler ve harcama raporları hazırlamak</li>
              <li>Ekstrelerdeki işlemleri sınıflandırmak</li>
              <li>Bütçe kullanımını hesaplamak</li>
              <li>Farklı para birimlerindeki tutarları dönüştürmek</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Kullanılan hizmetler
            </h2>

            <p className="leading-7 text-muted-foreground">
              Kullanıcı doğrulaması ve veritabanı işlemleri için
              Supabase, uygulamanın internette yayımlanması için
              Vercel kullanılmaktadır.
            </p>

            <p className="leading-7 text-muted-foreground">
              Döviz dönüşümü gerektiğinde para birimi, işlem tarihi ve
              kur çifti Frankfurter kur hizmetine gönderilebilir.
              Kullanıcının adı, e-posta adresi veya işlem açıklaması
              kur hizmetine gönderilmez.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Güvenlik ve erişim
            </h2>

            <p className="leading-7 text-muted-foreground">
              Kullanıcı oturumu güvenli oturum bilgileriyle yönetilir.
              Veritabanındaki erişim kuralları, giriş yapan
              kullanıcıların yalnızca kendi kayıtlarına ulaşabilmesi
              amacıyla yapılandırılmıştır.
            </p>

            <p className="leading-7 text-muted-foreground">
              Bununla birlikte internette çalışan hiçbir sistem için
              mutlak güvenlik garantisi verilemez. Kullanıcıların
              güçlü ve başka sitelerde kullanmadıkları bir parola
              seçmeleri önerilir.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Verilerin silinmesi
            </h2>

            <p className="leading-7 text-muted-foreground">
              Hesaplar, işlemler, kategoriler, kurallar ve bütçeler
              uygulama içindeki ilgili ekranlardan silinebilir.
              Kullanıcı hesabının ve hesaba bağlı bütün verilerin
              tamamen silinmesi için uygulamayı paylaşan geliştiriciyle
              iletişime geçilebilir.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-semibold">
              Önemli bilgilendirme
            </h2>

            <p className="leading-7 text-muted-foreground">
              Bu sayfa, uygulamanın mevcut veri kullanımını anlaşılır
              biçimde açıklayan başlangıç bilgilendirmesidir. Ticari
              veya geniş kapsamlı kullanıma geçilmesi durumunda
              profesyonel hukuk değerlendirmesiyle güncellenmelidir.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}