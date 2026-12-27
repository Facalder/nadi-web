import type { Metadata } from 'next'
import Link from 'next/link'
import { ROUTES } from '@/shared/routes'
import { buildPageSocialMetadata, SITE_METADATA } from '@/shared/site-metadata'

const PAGE_DESCRIPTION =
  'Ketentuan penggunaan akun, pengelolaan toko, dan tanggung jawab data di Nadi Web.'

export const metadata: Metadata = {
  title: 'Syarat & Ketentuan',
  description: PAGE_DESCRIPTION,
  alternates: { canonical: ROUTES.TERMS },
  ...buildPageSocialMetadata({
    title: `Syarat & Ketentuan | ${SITE_METADATA.name}`,
    description: PAGE_DESCRIPTION,
    url: ROUTES.TERMS
  })
}

const TERMS_SECTIONS = [
  {
    title: 'Akun dan keamanan akses',
    items: [
      'Kamu bertanggung jawab menjaga kerahasiaan kata sandi serta seluruh aktivitas yang terjadi melalui akunmu.',
      'Pemilik toko mengatur jabatan dan hak akses karyawan di setiap toko. Segera cabut akses perangkat atau karyawan yang sudah tidak bertugas.'
    ]
  },
  {
    title: 'Penggunaan layanan yang wajar',
    items: [
      'Gunakan Nadi Web untuk mencatat operasional usaha makanan dan minuman atau retail yang sah sesuai hukum yang berlaku.',
      'Dilarang mencoba mengakses data toko lain tanpa izin, mengganggu ketersediaan layanan, atau mengunggah berkas berbahaya.'
    ]
  },
  {
    title: 'Saran otomatis dan keputusan pemilik',
    items: [
      'Perkiraan ramai dan saran operasional dihitung sebagai alat bantu kerja. Perubahan penting tetap memerlukan pemeriksaan serta persetujuanmu sebelum dijalankan.',
      'Pastikan angka harga, pajak, stok, dan laporan keuangan tetap diperiksa kembali sesuai pembukuan tokomu.'
    ]
  },
  {
    title: 'Kepemilikan dan penghapusan data',
    items: [
      'Data menu, transaksi, dan catatan keuangan yang kamu masukkan tetap menjadi milik tokomu.',
      'Penghapusan data memindahkan catatan ke Sampah terlebih dahulu sebelum penghapusan permanen sesuai ketentuan penyimpanan layanan.'
    ]
  },
  {
    title: 'Perubahan ketentuan',
    items: [
      'Ketentuan ini dapat diperbarui mengikuti pengembangan fitur atau penyesuaian keamanan layanan. Tanggal pembaruan terbaru selalu ditampilkan di bagian atas halaman.'
    ]
  }
] as const

export default function TermsPage() {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="flex flex-col gap-3">
        <p className="type-label text-muted-foreground">
          Diperbarui {SITE_METADATA.lastPolicyUpdate}
        </p>
        <h1 className="type-headline text-foreground">Syarat & Ketentuan</h1>
        <p className="type-lead prose-measure text-muted-foreground">
          Aturan dasar penggunaan akun dan pengelolaan operasional toko melalui {SITE_METADATA.name}
          .
        </p>
      </header>

      <div className="flex flex-col gap-8">
        {TERMS_SECTIONS.map((section) => (
          <section key={section.title} className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 className="type-title text-foreground">{section.title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {section.items.map((item) => (
                <li key={item} className="type-body prose-measure text-muted-foreground">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <footer className="flex flex-wrap items-center gap-4 border-t border-border pt-6 text-sm text-muted-foreground">
        <Link
          href={ROUTES.PRIVACY}
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
        >
          Baca Kebijakan Privasi
        </Link>
        <Link
          href={ROUTES.HOME}
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
        >
          Kembali ke Beranda
        </Link>
      </footer>
    </article>
  )
}
