import { getPublicEnv } from '@/shared/env'
import {
  ADMIN_SUBPATHS,
  buildAdminPath,
  buildDashboardPath,
  DASHBOARD_SUBPATHS,
  parseDashboardPath,
  ROUTES
} from '@/shared/routes'
import { ADMIN_PAGE_META, type PageMeta } from './admin-page-meta'

export type { PageMeta }

const PAGE_META_MAP: Record<string, PageMeta> = {
  [DASHBOARD_SUBPATHS.ROOT]: {
    title: 'Hari Ini',
    subtitle: 'Ringkasan omzet dan tugas toko',
    helpTips: [
      'Lihat angka omzet, jumlah transaksi, stok yang hampir habis, dan saran yang menunggu izinmu.',
      'Klik tombol Buka pada daftar Perlu Dicek untuk langsung menindaklanjuti.',
      'Tekan Cek Kondisi Toko di kanan atas untuk meminta pemeriksaan terbaru. Di HP, tombolnya ada di menu titik tiga.'
    ]
  },
  [DASHBOARD_SUBPATHS.POS]: {
    title: 'Kasir',
    subtitle: 'Catat penjualan dan antrean',
    helpTips: [
      'Buka shift kasir terlebih dahulu sebelum menerima transaksi tunai.',
      'Gunakan tombol Bayar untuk menyelesaikan pesanan dan mencetak atau menyimpan nomor struk.'
    ]
  },
  [DASHBOARD_SUBPATHS.KITCHEN]: {
    title: 'Antrean Dapur',
    subtitle: 'Pantau pesanan yang sedang dibuat',
    helpTips: [
      'Ubah status pesanan dari Menunggu menjadi Dibuat, Siap, lalu Selesai.',
      'Pesanan yang sudah dibatalkan otomatis hilang dari antrean aktif.'
    ]
  },
  [DASHBOARD_SUBPATHS.CUSTOMERS]: {
    title: 'Pelanggan',
    subtitle: 'Catat pelanggan dan kelompok belanja',
    helpTips: [
      'Kelompok pelanggan membantu kamu mengenali pelanggan rutin, VIP, atau yang lama tidak berkunjung.',
      'Saat asisten membaca data pelanggan, nama dan nomor telepon selalu disamarkan.'
    ]
  },
  [DASHBOARD_SUBPATHS.APPROVALS]: {
    title: 'Perlu Keputusan',
    subtitle: 'Saran asisten yang menunggu jawabanmu',
    helpTips: [
      'Tekan Ubah dulu kalau jumlah atau harganya belum pas.',
      'Yang ditolak tidak muncul lagi selama 7 hari.'
    ]
  },
  [DASHBOARD_SUBPATHS.APPROVAL_MESSAGES]: {
    title: 'Pesan Pelanggan',
    subtitle: 'Pesan yang siap kamu kirim lewat WhatsApp',
    helpTips: ['Pesan tidak terkirim sendiri. Buka di WhatsApp, lalu tekan kirim.']
  },
  [DASHBOARD_SUBPATHS.SCREENING]: {
    title: 'Pemeriksaan Toko',
    subtitle: 'Skor toko, pemasok, dan pelanggan',
    helpTips: [
      'Skor dihitung dari data tokomu. Saran harga atau sapaan baru jalan setelah kamu setujui.'
    ]
  },
  [DASHBOARD_SUBPATHS.APPROVAL_HISTORY]: {
    title: 'Riwayat Cek',
    subtitle: 'Catatan pemeriksaan toko oleh asisten',
    helpTips: [
      'Lihat kapan asisten terakhir memeriksa tokomu dan apa hasilnya.',
      'Tekan Tandai dibaca pada catatan yang sudah kamu periksa.'
    ]
  },
  [DASHBOARD_SUBPATHS.PRODUCTS]: {
    title: 'Menu Jual',
    subtitle: 'Kelola menu siap jual, harga kasir, dan resep',
    helpTips: [
      'Gunakan tombol Ubah Stok untuk menambah atau mengurangi stok menu tanpa resep.',
      `Menu yang dihapus masuk ke Tempat Sampah dan masih bisa dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
    ]
  },
  [DASHBOARD_SUBPATHS.RAW_MATERIALS]: {
    title: 'Bahan Baku',
    subtitle: 'Kelola stok bahan baku dapur dan harga modal',
    helpTips: [
      'Gunakan satuan dapur yang konsisten (gram, ml, kg, liter, pcs) agar perhitungan resep akurat.',
      `Bahan baku yang dihapus masuk ke Tempat Sampah dan masih bisa dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
    ]
  },
  [DASHBOARD_SUBPATHS.CATEGORIES]: {
    title: 'Kategori',
    subtitle: 'Kelompokkan menu dan atur urutannya',
    helpTips: [
      'Tekan panah naik atau turun untuk mengatur urutan tab kategori di kasir.',
      'Menu dari kategori yang dihapus pindah ke Umum.'
    ]
  },
  [DASHBOARD_SUBPATHS.MENU_OPTIONS]: {
    title: 'Pilihan Menu',
    subtitle: 'Varian dan topping untuk menu',
    helpTips: [
      'Isi Minimal pilih 1 kalau pelanggan wajib memilih, misalnya Ukuran.',
      'Pasang pilihan ke menu lewat formulir di Menu & Stok.'
    ]
  },
  [DASHBOARD_SUBPATHS.SUPPLIERS]: {
    title: 'Pemasok',
    subtitle: 'Simpan kontak pemasok',
    helpTips: [
      'Simpan nama dan nomor telepon pemasok agar mudah dihubungi saat stok menipis.',
      'Pemasok yang tersimpan bisa dipilih saat membuat Belanja Stok.'
    ]
  },
  [DASHBOARD_SUBPATHS.PURCHASE_ORDERS]: {
    title: 'Belanja Stok',
    subtitle: 'Catat belanja ke pemasok',
    helpTips: [
      'Buat catatan belanja saat stok menipis, lalu tandai saat kiriman tiba agar stok bertambah otomatis.'
    ]
  },
  [DASHBOARD_SUBPATHS.PROMOS]: {
    title: 'Promo',
    subtitle: 'Atur potongan harga',
    helpTips: ['Promo yang aktif bisa dipilih kasir saat pembayaran.']
  },
  [DASHBOARD_SUBPATHS.FINANCE]: {
    title: 'Uang Masuk & Keluar',
    subtitle: 'Catat biaya dan pemasukan lain',
    helpTips: [
      'Catat pengeluaran seperti bahan baku, listrik, atau gaji agar hitungan kas toko tetap rapi.'
    ]
  },
  [DASHBOARD_SUBPATHS.TRANSACTIONS]: {
    title: 'Transaksi',
    subtitle: 'Lihat semua struk penjualan',
    helpTips: ['Cari nomor struk untuk melihat rincian belanja atau riwayat pembatalan.']
  },
  [DASHBOARD_SUBPATHS.SHIFTS]: {
    title: 'Riwayat Shift',
    subtitle: 'Periksa kas setiap tutup shift',
    helpTips: ['Periksa apakah ada selisih uang kas saat tutup toko.']
  },
  [DASHBOARD_SUBPATHS.PLANNING]: {
    title: 'Perkiraan Ramai',
    subtitle: 'Tahu kapan harus beli stok',
    helpTips: ['Daftar belanja dihitung sendiri dari penjualan, stok, dan hari libur.']
  },
  [DASHBOARD_SUBPATHS.CALENDAR]: {
    title: 'Kalender Toko',
    subtitle: 'Lihat hari libur, gajian, dan acara',
    helpTips: ['Libur nasional dan tanggal gajian sudah terisi dan ikut dihitung di perkiraan.']
  },
  [DASHBOARD_SUBPATHS.IMPORTS]: {
    title: 'Impor Data',
    subtitle: 'Masukkan data dari CSV atau Excel',
    helpTips: [
      'Unduh contoh CSV lebih dulu, lalu unggah berkasmu untuk diperiksa sebelum disimpan.'
    ]
  },
  [DASHBOARD_SUBPATHS.SETTINGS]: {
    title: 'Pengaturan',
    subtitle: 'Akun pribadimu dan toko yang sedang dibuka',
    helpTips: [
      'Pilih Akun Saya untuk profil, kata sandi, tampilan, perangkat aktif, dan notifikasi pribadimu.',
      'Pilih Toko untuk profil dan struk toko, karyawan, jabatan, aturan asisten, serta data toko.',
      'Lengkapi alamat, telepon, dan logo di Profil Toko agar tercetak di struk kasir.',
      `Data yang dihapus bisa dikembalikan dari Tempat Sampah selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
    ]
  },
  ...ADMIN_PAGE_META
}

export function resolvePageMeta(pathname: string): PageMeta {
  const parsed = parseDashboardPath(pathname)
  if (parsed.isAdmin) {
    const adminPath = buildAdminPath(parsed.subpath)
    return PAGE_META_MAP[adminPath] ?? PAGE_META_MAP[ROUTES.ADMIN]
  }
  return (
    PAGE_META_MAP[parsed.subpath] ??
    PAGE_META_MAP[pathname] ??
    PAGE_META_MAP[DASHBOARD_SUBPATHS.ROOT]
  )
}

export type BreadcrumbEntry = { label: string; href?: string }

export function resolveBreadcrumbTrail(
  pathname: string,
  roleSlug?: string | null
): readonly BreadcrumbEntry[] {
  const parsed = parseDashboardPath(pathname)
  if (parsed.isAdmin) {
    if (parsed.subpath === ADMIN_SUBPATHS.ROOT) {
      return [{ label: PAGE_META_MAP[ROUTES.ADMIN].title }]
    }
    return [
      { label: PAGE_META_MAP[ROUTES.ADMIN].title, href: ROUTES.ADMIN },
      { label: resolvePageMeta(pathname).title }
    ]
  }
  const homeTitle = PAGE_META_MAP[DASHBOARD_SUBPATHS.ROOT].title
  if (parsed.subpath === DASHBOARD_SUBPATHS.ROOT && pathname !== ROUTES.ADMIN) {
    return [{ label: homeTitle }]
  }
  const activeRole = roleSlug ?? parsed.roleSlug
  const homeHref = activeRole ? buildDashboardPath(activeRole) : ROUTES.DASHBOARD
  return [{ label: homeTitle, href: homeHref }, { label: resolvePageMeta(pathname).title }]
}
