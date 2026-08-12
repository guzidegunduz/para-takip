import Link from "next/link";

const features = [
  {
    title: "Gelir ve gider takibi",
    description:
      "Bütün para hareketlerini hesap, tarih ve kategori bilgileriyle takip et.",
  },
  {
    title: "Ekstre yükleme",
    description:
      "Desteklenen PDF, Excel ve CSV ekstrelerini yükleyerek işlemlerini aktar.",
  },
  {
    title: "Akıllı kategoriler",
    description:
      "İşlemlerini yemek, market, ulaşım, fatura ve diğer kategorilere ayır.",
  },
  {
    title: "Bütçe kontrolü",
    description:
      "Kategori bütçeleri oluştur, harcama durumunu ve kalan bütçeni gör.",
  },
  {
    title: "Aylık raporlar",
    description:
      "Gelirlerini, giderlerini ve en çok harcama yaptığın yerleri incele.",
  },
  {
    title: "Döviz desteği",
    description:
      "Farklı para birimlerindeki hesaplarını seçtiğin ana para biriminde görüntüle.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-50">
      <nav className="border-b border-zinc-800">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-xl font-bold">
            Para Takip
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-zinc-900 hover:text-white"
            >
              Giriş yap
            </Link>

            <Link
              href="/auth/sign-up"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Kayıt ol
            </Link>
          </div>
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-center gap-14 px-6 py-20 lg:grid-cols-2 lg:py-28">
        <div>
          <p className="mb-5 inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-400">
            Kişisel finansını tek yerden yönet
          </p>

          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Paranın nereye gittiğini kolayca gör.
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-400">
            Gelirlerini, giderlerini, bütçelerini ve banka ekstrelerini
            düzenli şekilde takip et. Aylık harcamalarını kategorilere göre
            incele.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/auth/sign-up"
              className="rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Ücretsiz hesap oluştur
            </Link>

            <Link
              href="/protected"
              className="rounded-xl border border-zinc-700 px-6 py-3 font-semibold transition hover:border-zinc-500 hover:bg-zinc-900"
            >
              Paneli aç
            </Link>
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-2xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-500">Aylık durum</p>
              <p className="mt-1 text-2xl font-bold">Genel bakış</p>
            </div>

            <span className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
              Bu ay
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
              <p className="text-sm text-zinc-500">Toplam gelir</p>
              <p className="mt-2 text-2xl font-bold text-emerald-400">
                ₺24.500
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
              <p className="text-sm text-zinc-500">Toplam gider</p>
              <p className="mt-2 text-2xl font-bold text-red-400">
                ₺16.250
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:col-span-2">
              <div className="flex items-center justify-between">
                <p className="text-sm text-zinc-500">Aylık net durum</p>
                <p className="font-semibold text-emerald-400">₺8.250</p>
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full w-2/3 rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-zinc-800 bg-zinc-900/30">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-emerald-400">
              Uygulama özellikleri
            </p>

            <h2 className="mt-3 text-3xl font-bold">
              Finansal durumunu anlaşılır hâle getir.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6"
              >
                <div className="mb-4 h-2 w-10 rounded-full bg-emerald-500" />

                <h3 className="text-lg font-semibold">{feature.title}</h3>

                <p className="mt-3 leading-7 text-zinc-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <p className="font-medium text-zinc-300">
      Para Takip Uygulaması
    </p>
    <p className="mt-1">
      Kişisel finans takibi için geliştirildi.
    </p>
  </div>

  <Link
    href="/privacy"
    className="transition hover:text-zinc-200"
  >
    Gizlilik ve Veri Kullanımı
  </Link>
</footer>
    </main>
  );
}