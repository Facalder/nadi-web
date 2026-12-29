import type { Metadata } from 'next'
import Link from 'next/link'
import { getPublicEnv } from '@/shared/env'
import { ROUTES } from '@/shared/routes'
import { buildPageSocialMetadata, SITE_METADATA } from '@/shared/site-metadata'

const PAGE_DESCRIPTION =
  'Penjelasan data yang disimpan dan cara Nadi Web menjaga keamanan informasi akun serta tokomu.'

export const metadata: Metadata = {
  title: 'Kebijakan Privasi',
  description: PAGE_DESCRIPTION,
  alternates: { canonical: ROUTES.PRIVACY },
  ...buildPageSocialMetadata({
    title: `Kebijakan Privasi | ${SITE_METADATA.name}`,
    description: PAGE_DESCRIPTION,
    url: ROUTES.PRIVACY
  })
}

const PRIVACY_SECTIONS = [
  {
    title: 'Data yang disimpan',
    items: [
      'Data akun: nama, alamat email, kata sandi yang di-hash, peran akses, dan riwayat sesi perangkat aktif.',
      'Data operasional toko: profil toko, menu, bahan, stok, pemasok, belanja stok, promo, transaksi kasir, antrean dapur, catatan kas, pengeluaran, dan data pelanggan yang kamu masukkan.',
      'Berkas media: gambar logo toko, foto menu, atau lampiran yang kamu unggah melalui halaman pengaturan atau katalog.'
    ]
  },
  {
    title: 'Penggunaan data',
    items: [
      'Menjalankan autentikasi, menjaga sesi masuk tetap aman, dan membatasi akses sesuai jabatan karyawan di tiap toko.',
      'Menyajikan rekap harian, laporan arus kas, pemantauan stok, serta perkiraan ramai berdasarkan riwayat tokomu.',
      'Mengirim email transaksional seperti kode verifikasi, pengaturan ulang kata sandi, pemberitahuan keamanan, dan ringkasan toko yang kamu aktifkan.'
    ]
  },
  {
    title: 'Layanan infrastruktur dan penyamaran data',
    items: [
      'Data aplikasi disimpan pada layanan Cloudflare (basis data D1, cache sementara KV, dan penyimpanan berkas R2). Email transaksional dikirim melalui layanan Resend.',
      'Saat kamu memakai fitur asisten atau pemindaian teks, teks bebas disamarkan dari informasi pribadi dasar sebelum dikirim ke layanan pemrosesan bahasa.',
      `Data toko yang kamu hapus dipindahkan ke Sampah terlebih dahulu dan disimpan sementara selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari sebelum dapat dibersihkan permanen.`
    ]
  },
  {
    title: 'Cookie dan penyimpanan lokal',
    items: [
      'Nadi Web memakai cookie sesi untuk mengenali akun yang sedang masuk serta menyimpan status buka atau tutup navigasi samping.',
      'Penyimpanan lokal peramban dipakai untuk preferensi antarmuka seperti tema tampilan dan draf isian yang belum disimpan, dipisahkan per toko.'
    ]
  },
  {
    title: 'Kendali atas datamu',
    items: [
      'Kamu dapat memperbarui profil akun, mengganti kata sandi, mengeluarkan sesi perangkat lain, dan mengatur preferensi notifikasi di halaman Pengaturan.',
      'Pemilik toko dapat mengelola karyawan, memulihkan data dari Sampah, atau meminta penghapusan toko beserta datanya melalui menu Pengaturan.'
    ]
  }
] as const

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <header className="flex flex-col gap-3">
        <p className="type-label text-muted-foreground">
          Diperbarui {SITE_METADATA.lastPolicyUpdate}
        </p>
        <h1 className="type-headline text-foreground">Kebijakan Privasi</h1>
        <p className="type-lead prose-measure text-muted-foreground">
          Ringkasan jelas mengenai data akun dan operasional toko yang dikelola oleh{' '}
          {SITE_METADATA.name}.
        </p>
      </header>

      <div className="flex flex-col gap-8">
        {PRIVACY_SECTIONS.map((section) => (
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
          href={ROUTES.TERMS}
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline"
        >
          Baca Syarat & Ketentuan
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
