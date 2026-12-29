# ADR 019: Pengawasan Otomatis dan Peringatan untuk Admin

- **Status:** Diterima
- **Tanggal:** 2026-12-28

## Konteks

Data kegagalan sistem dan jadwal otomatis sudah dikumpulkan sejak ADR 017, tetapi tidak ditampilkan dan tidak memicu peringatan. Admin harus menemukan toko bermasalah sendiri. Admin juga diperlakukan seperti pemilik: punya pemilih toko, padahal tugasnya mengawasi semua toko.

## Keputusan

1. **Admin tanpa toko:** akun `super_admin` tidak mendapat toko aktif dan tidak bisa membuat toko. Bilah samping menampilkan logo Nadi dengan penanda "Admin" sebagai pengganti pemilih toko.
2. **Deteksi memakai aturan, bukan AI:** cron 5 menit memeriksa layanan setiap kali berjalan dan memeriksa toko setiap 30 menit. Ambang ada di `WATCH_LIMITS`. Masalah disimpan di `platform_incidents` (`0035`), satu baris per `dedup_key` yang masih aktif, dan ditutup otomatis setelah pulih.
3. **AI hanya menulis penjelasan:** AI mengisi dugaan penyebab, langkah berikutnya, dan ringkasan dari data tanpa nama toko yang sudah melewati `redactFreeTextPii`. Teks AI yang memuat angka, tautan, atau markup dibuang. Bila AI gagal, dijeda, atau belum diatur, teks aturan dipakai sehingga peringatan tetap berjalan. AI tidak pernah menonaktifkan toko atau memblokir akun.
4. **Kapan email dikirim:** patokannya "peringatan belum dilihat admin ini", bukan "admin sedang tidak masuk", karena tab yang ditinggalkan tetap memanggil `/pulse`. Peringatan dianggap dilihat bila barisnya tampak di layar selama 1,5 detik saat tab aktif dan terfokus.

   | Aturan                  | Nilai                                  |
   | ----------------------- | -------------------------------------- |
   | Masa tunggu kritis      | 10 menit                               |
   | Masa tunggu perlu dicek | 30 menit                               |
   | Jeda antar email        | 30 menit, kecuali ada yang baru kritis |
   | Pengingat               | 24 jam                                 |
   | Batas per masalah       | 3 email                                |
   | Tingkat catatan         | tidak dikirim                          |

5. **Satu polling:** jumlah peringatan ikut di `/pulse` (`adminAlerts`), sesuai ADR 015.
6. **Blokir akun:** wajib kata sandi ulang, dibatasi rate limit, tercatat di `audit_logs`, dan langsung menghapus sesi akun itu. Akun admin tidak bisa diblokir dari halaman ini.

## Konsekuensi

- Akun admin yang sebelumnya memiliki toko tidak bisa lagi membuka layar toko itu. Pakai akun pemilik terpisah.
- Pengawasan berjalan di Worker yang sama. Bila Worker atau cron mati total, email tidak terkirim. Dasbor hanya menampilkan peringatan terlambat. Pemantau uptime dari luar tetap diperlukan untuk kondisi ini.
- Email memakai kuota Resend yang sama dengan OTP dan reset kata sandi.
