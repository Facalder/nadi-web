import { ROUTES } from '@/shared/routes'

export type PageMeta = {
  title: string
  subtitle: string
  helpTips: readonly string[]
}

export const ADMIN_PAGE_META: Record<string, PageMeta> = {
  [ROUTES.ADMIN]: {
    title: 'Panel Platform',
    subtitle: 'Masalah yang perlu didahulukan dan perkembangan seluruh toko',
    helpTips: [
      'Mulai dari Perlu perhatian. Masalah kritis selalu berada paling atas.',
      'Pemeriksaan berjalan sendiri setiap 5 menit. Tekan Periksa Sekarang bila butuh hasil terbaru.',
      'Batang pucat pada grafik adalah hari ini yang belum selesai.'
    ]
  },
  [ROUTES.ADMIN_MONITORING]: {
    title: 'Pemantauan',
    subtitle: 'Masalah toko dan layanan yang ditemukan otomatis',
    helpTips: [
      'Buka satu masalah untuk melihat kemungkinan penyebab dan langkah berikutnya.',
      'Tandai Ditangani menghentikan email untuk masalah itu. Statusnya berubah menjadi pulih setelah kondisinya normal.',
      'Bila kamu tidak membuka Nadi, masalah yang belum dilihat dikirim ke emailmu.'
    ]
  },
  [ROUTES.ADMIN_WORKSPACES]: {
    title: 'Daftar Toko',
    subtitle: 'Saring seluruh toko dan tinjau toko yang perlu perhatian',
    helpTips: [
      'Filter status, jenis usaha, dan penanda bermasalah langsung dijalankan di server untuk seluruh toko.',
      'Penonaktifan toko meminta alasan dan kata sandi ulang sebagai pengaman.'
    ]
  },
  [ROUTES.ADMIN_USERS]: {
    title: 'Pengguna',
    subtitle: 'Akun pemilik dan karyawan di seluruh toko',
    helpTips: [
      'Cari dengan nama atau email. Lihat Toko membuka toko milik akun itu.',
      'Akun yang diblokir langsung keluar dari semua perangkat. Toko miliknya tetap aktif.'
    ]
  },
  [ROUTES.ADMIN_AUDIT]: {
    title: 'Catatan Aktivitas',
    subtitle: 'Perubahan penting di semua toko dan tindakan admin',
    helpTips: [
      'Pilih kategori untuk mempersempit catatan.',
      'Tindakan admin, seperti menonaktifkan toko atau memblokir akun, juga tercatat di sini.'
    ]
  },
  [ROUTES.ADMIN_SYSTEM]: {
    title: 'Kesehatan Sistem',
    subtitle: 'Status layanan, kegagalan, jadwal otomatis, dan pemakaian AI',
    helpTips: [
      'Status Terlambat pada Jadwal otomatis berarti pemantauan dan email ikut tertunda.',
      'Kegagalan dikelompokkan dari 24 jam terakhir. Pemakaian AI dihitung dari 7 hari terakhir.'
    ]
  },
  [ROUTES.ADMIN_CONTROLS]: {
    title: 'Kontrol Platform',
    subtitle: 'Atur mode pemeliharaan, pengumuman, pendaftaran, asisten AI, dan kontak bantuan',
    helpTips: [
      'Gunakan tombol Pratinjau Pemeliharaan sebelum menyalakan mode pemeliharaan penuh.',
      'Aksi berbahaya meminta alasan perubahan dan kata sandi ulang.'
    ]
  },
  [ROUTES.ADMIN_BROADCASTS]: {
    title: 'Email Pemilik',
    subtitle: 'Kirim kabar terbaru ke email pemilik toko yang sudah terverifikasi',
    helpTips: [
      'Kirim uji ke emailmu dulu. Email yang sudah terkirim tidak bisa ditarik kembali.',
      'Kabar fitur baru tidak dikirim ke pemilik yang mematikannya di pengaturan notifikasi.'
    ]
  },
  [ROUTES.ADMIN_ACCOUNT]: {
    title: 'Akun Admin',
    subtitle: 'Nama, kata sandi, dan perangkat yang sedang masuk',
    helpTips: [
      'Pemberitahuan masalah dikirim ke email akun ini.',
      'Keluarkan perangkat yang tidak kamu kenal, lalu ganti kata sandi.'
    ]
  }
}
