# 💰 Para Takip

Gelirlerini, giderlerini, bütçelerini ve banka ekstrelerini tek yerden takip edebileceğin kişisel finans uygulaması. Next.js, TypeScript ve Supabase ile geliştirildi; telefona uygulama gibi kurulabilir (PWA).

**Canlı demo:** [para-takip-plum.vercel.app](https://para-takip-plum.vercel.app)

## 🎯 Özellikler

- ✅ **Banka ekstresi içe aktarma:** Garanti ve Kuveyt Türk PDF ekstreleri, CSV ve Excel (`.xls` / `.xlsx`) dosyaları
- ✅ **İçe aktarmadan önce önizleme:** İşlemleri kaydetmeden önce gözden geçirme ve kategorilerini düzenleme
- ✅ **Otomatik kategori kuralları:** "Aranacak kelime → kategori" kurallarıyla işlemlerin otomatik kategorilenmesi
- ✅ **Çoklu hesap ve çoklu döviz:** TRY, USD, EUR, GBP, CHF ve diğer para birimlerinde hesaplar; işlem tarihindeki kura göre ana para birimine dönüşüm
- ✅ **Hesaplar arası aktarım**
- ✅ **Aylık bütçeler:** Kategori bazında bütçe belirleme ve harcamayı takip etme
- ✅ **Dashboard:** Kategori harcamaları, geçen aya göre değişim, en çok harcanan yerler ve **olası tekrarlayan ödemeler**
- ✅ **İşlem filtreleme ve CSV olarak dışa aktarma**
- ✅ **Hesap yönetimi:** Kayıt, giriş, şifre sıfırlama ve hesap silme
- ✅ **Mobil uyumlu arayüz**, karanlık/aydınlık tema ve PWA desteği

## 🛠️ Teknik Detaylar

- **Ekstre Ayrıştırma:** PDF ekstreleri `pdf.js` ile tarayıcıda okunur; her banka için ayrı bir ayrıştırıcı (`lib/pdf/garanti.ts`, `lib/pdf/kuveyt-turk.ts`) işlem satırlarını tarih, açıklama ve tutar olarak çıkarır. CSV dosyaları `PapaParse`, Excel dosyaları `SheetJS` ile işlenir.
- **Döviz Dönüşümü:** Kurlar [Frankfurter API](https://frankfurter.dev) üzerinden **işlemin yapıldığı tarihe göre** alınır ve günlük olarak önbelleğe alınır. Böylece geçmiş işlemler bugünkü kurla değil, kendi tarihlerindeki kurla hesaplanır.
- **Kimlik Doğrulama:** Supabase Auth, `@supabase/ssr` ile çerez tabanlı oturum yönetimi kullanır; oturum hem sunucu hem istemci bileşenlerinde erişilebilir.
- **Sunucu Tarafı İşlemler:** Veri ekleme, düzenleme ve silme işlemleri Next.js Server Actions ile yapılır.
- **Veri Modeli:** `accounts`, `transactions`, `categories`, `category_rules`, `budgets` ve `user_settings` tabloları (PostgreSQL / Supabase). Her tabloda Row Level Security açık; kullanıcılar yalnızca kendi verilerine erişebilir. Şemanın tamamı: [`supabase/schema.sql`](supabase/schema.sql)

## 🧰 Teknolojiler

**Frontend:** Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui

**Backend:** Supabase (PostgreSQL, Auth) · Next.js Server Actions

**Kütüphaneler:** pdf.js · PapaParse · SheetJS · Frankfurter API

## 🚀 Çalıştırma

1. Bağımlılıkları yükle:

   ```bash
   npm install
   ```

2. Yeni bir Supabase projesi aç ve SQL Editor'de [`supabase/schema.sql`](supabase/schema.sql) dosyasını çalıştır.

3. `.env.example` dosyasını `.env.local` olarak kopyala ve kendi Supabase proje bilgilerini gir:

   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   ```

4. Geliştirme sunucusunu başlat:

   ```bash
   npm run dev
   ```

Uygulama [http://localhost:3000](http://localhost:3000) adresinde açılır.

## 🗺️ Yol Haritası

- [ ] Mobil uygulama sürümü
- [ ] Daha fazla banka için PDF ekstre desteği
