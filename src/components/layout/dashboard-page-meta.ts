import { ROUTES } from '@/shared/routes'

export type PageMeta = {
  title: string
  subtitle: string
  helpTips: readonly string[]
}

const PAGE_META_MAP: Record<string, PageMeta> = {
  [ROUTES.DASHBOARD]: {
    title: 'Hari Ini',
    subtitle: 'Ringkasan omzet dan tugas toko',
    helpTips: [
      'Lihat angka omzet, jumlah transaksi, stok yang hampir habis, dan saran yang menunggu izinmu.',
      'Klik tombol Buka pada daftar Perlu Dicek untuk langsung menindaklanjuti.',
      'Tekan Cek Kondisi Toko di kanan atas untuk meminta pemeriksaan terbaru. Di HP, tombolnya ada di menu titik tiga.'
    ]
  },
  [ROUTES.POS]: {
    title: 'Kasir',
    subtitle: 'Catat penjualan dan antrean',
    helpTips: [
      'Buka shift kasir terlebih dahulu sebelum menerima transaksi tunai.',
      'Gunakan tombol Bayar untuk menyelesaikan pesanan dan mencetak atau menyimpan nomor struk.'
    ]
  },
  [ROUTES.KITCHEN]: {
    title: 'Antrean Dapur',
    subtitle: 'Pantau pesanan yang sedang dibuat',
    helpTips: [
      'Ubah status pesanan dari Menunggu menjadi Dibuat, Siap, lalu Selesai.',
      'Pesanan yang sudah dibatalkan otomatis hilang dari antrean aktif.'
    ]
  },
  [ROUTES.CUSTOMERS]: {
    title: 'Pelanggan',
    subtitle: 'Catat pelanggan dan kelompok belanja',
    helpTips: [
      'Kelompok pelanggan membantu kamu mengenali pelanggan rutin, VIP, atau yang lama tidak berkunjung.',
      'Saat asisten membaca data pelanggan, nama dan nomor telepon selalu disamarkan.'
    ]
  },
  [ROUTES.APPROVALS]: {
    title: 'Perlu Izin',
    subtitle: 'Tinjau saran penting sebelum berjalan',
    helpTips: [
      'Periksa ringkasan Sebelum dan Sesudah dalam Rupiah sebelum menekan tombol Setujui.',
      'Saran yang ditolak tidak mengubah apa pun di tokomu.'
    ]
  },
  [ROUTES.APPROVAL_SUGGESTIONS]: {
    title: 'Saran Ringan',
    subtitle: 'Ide dari asisten yang belum diajukan',
    helpTips: [
      'Tekan Ajukan Izin jika saran ingin kamu kerjakan. Saran itu pindah ke halaman Perlu Izin.',
      'Pilih Lewati jika saran tidak perlu dikerjakan sekarang.'
    ]
  },
  [ROUTES.APPROVAL_MESSAGES]: {
    title: 'Pesan Pelanggan',
    subtitle: 'Contoh pesan yang disiapkan asisten',
    helpTips: ['Pesan di halaman ini hanya contoh dan tidak dikirim ke nomor pelanggan.']
  },
  [ROUTES.APPROVAL_HISTORY]: {
    title: 'Riwayat Cek',
    subtitle: 'Catatan pemeriksaan toko oleh asisten',
    helpTips: [
      'Lihat kapan asisten terakhir memeriksa tokomu dan apa hasilnya.',
      'Tekan Tandai dibaca pada catatan yang sudah kamu periksa.'
    ]
  },
  [ROUTES.PRODUCTS]: {
    title: 'Barang & Stok',
    subtitle: 'Kelola harga jual dan sisa stok',
    helpTips: [
      'Gunakan tombol Ubah Stok untuk menambah atau mengurangi stok dengan catatan alasan yang jelas.',
      'Barang yang dihapus masuk ke Tempat Sampah dan masih bisa dikembalikan selama 30 hari.'
    ]
  },
  [ROUTES.SUPPLIERS]: {
    title: 'Pemasok',
    subtitle: 'Simpan kontak pemasok',
    helpTips: [
      'Simpan nama dan nomor telepon pemasok agar mudah dihubungi saat stok menipis.',
      'Pemasok yang tersimpan bisa dipilih saat membuat Pesanan Stok.'
    ]
  },
  [ROUTES.PURCHASE_ORDERS]: {
    title: 'Pesanan Stok (PO)',
    subtitle: 'Catat pesanan ke pemasok',
    helpTips: [
      'Buat pesanan saat stok menipis, lalu tandai saat barang tiba agar stok bertambah otomatis.'
    ]
  },
  [ROUTES.PROMOS]: {
    title: 'Promo',
    subtitle: 'Atur potongan harga',
    helpTips: ['Promo yang aktif bisa dipilih kasir saat pembayaran.']
  },
  [ROUTES.FINANCE]: {
    title: 'Uang Masuk & Keluar',
    subtitle: 'Catat biaya dan pemasukan lain',
    helpTips: [
      'Catat pengeluaran seperti bahan baku, listrik, atau gaji agar hitungan kas toko tetap rapi.'
    ]
  },
  [ROUTES.TRANSACTIONS]: {
    title: 'Transaksi',
    subtitle: 'Lihat semua struk penjualan',
    helpTips: ['Cari nomor struk untuk melihat rincian belanja atau riwayat pembatalan.']
  },
  [ROUTES.SHIFTS]: {
    title: 'Riwayat Shift',
    subtitle: 'Periksa kas setiap tutup shift',
    helpTips: ['Periksa apakah ada selisih uang kas saat tutup toko.']
  },
  [ROUTES.PLANNING]: {
    title: 'Perkiraan Ramai',
    subtitle: 'Siapkan stok jelang hari ramai',
    helpTips: [
      'Lihat perkiraan penjualan 7 hari ke depan untuk tahu barang mana yang perlu disiapkan.'
    ]
  },
  [ROUTES.CALENDAR]: {
    title: 'Kalender Toko',
    subtitle: 'Tandai hari libur dan gajian',
    helpTips: ['Klik Isi Libur Indonesia agar perkiraan ramai otomatis ikut hari libur dan gajian.']
  },
  [ROUTES.IMPORTS]: {
    title: 'Impor Data',
    subtitle: 'Masukkan data dari CSV atau Excel',
    helpTips: [
      'Unduh contoh CSV lebih dulu, lalu unggah berkasmu untuk diperiksa sebelum disimpan.'
    ]
  },
  [ROUTES.SETTINGS]: {
    title: 'Pengaturan',
    subtitle: 'Akun pribadimu dan toko yang sedang dibuka',
    helpTips: [
      'Pilih Akun Saya untuk profil, kata sandi, tampilan, perangkat aktif, dan notifikasi pribadimu.',
      'Pilih Toko untuk profil dan struk toko, karyawan, jabatan, aturan asisten, serta data toko.',
      'Lengkapi alamat, telepon, dan logo di Profil Toko agar tercetak di struk kasir.',
      'Data yang dihapus bisa dikembalikan dari Tempat Sampah selama 30 hari.'
    ]
  },
  [ROUTES.ADMIN]: {
    title: 'Panel Platform',
    subtitle: 'Pantau seluruh toko dan status layanan',
    helpTips: [
      'Tinjau metrik seluruh toko aktif, pengguna, dan transaksi pada ringkasan atas.',
      'Gunakan aksi Nonaktifkan Toko hanya jika ditemukan penyalahgunaan atau permintaan pemilik.'
    ]
  }
}

export function resolvePageMeta(pathname: string): PageMeta {
  return PAGE_META_MAP[pathname] ?? PAGE_META_MAP[ROUTES.DASHBOARD]
}

export function resolveBreadcrumbTrail(
  pathname: string
): readonly { label: string; href?: string }[] {
  const homeTitle = resolvePageMeta(ROUTES.DASHBOARD).title
  if (pathname === ROUTES.DASHBOARD) return [{ label: homeTitle }]
  return [{ label: homeTitle, href: ROUTES.DASHBOARD }, { label: resolvePageMeta(pathname).title }]
}
