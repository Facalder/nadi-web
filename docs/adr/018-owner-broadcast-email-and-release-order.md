# ADR 018: Email Massal ke Pemilik Toko dan Urutan Rilis

- **Status:** Diterima
- **Tanggal:** 2026-12-28

## Konteks

Banner dan halaman pemeliharaan hanya terlihat oleh pengguna yang sedang membuka aplikasi. Pemilik toko perlu tahu jadwal pemeliharaan, info penting, dan fitur baru lewat email. Deteksi versi baru juga bergantung pada konstanta yang diubah manual, dan skrip deploy menjalankan migrasi sebelum build terbukti berhasil.

## Keputusan

1. **Antrean di D1 (`0034`):** `platform_broadcasts` menyimpan isi kiriman dan `platform_broadcast_deliveries` menyimpan status per pemilik. Alamat email tidak disalin; alamat dan kelayakan dibaca ulang dari `user` saat mengirim.
2. **Penerima:** pemilik toko aktif dengan email terverifikasi, tidak diblokir, tidak dihapus, dan bukan alamat login sintetis. Satu pemilik menerima satu email walaupun punya beberapa toko.
3. **Jenis kabar:** `maintenance` dan `service_info` dikirim ke semua penerima yang layak. `product_update` menghormati kategori `product_update` di preferensi notifikasi; bila dimatikan di salah satu toko miliknya, pemilik tidak dikirimi.
4. **Pengiriman:** memakai `POST /emails/batch` Resend (maksimal 100 email) dengan `Idempotency-Key` per batch. Batch pertama dikirim saat admin menekan kirim, sisanya oleh cron 5 menit, termasuk selama pemeliharaan.
   - Kuota habis atau konfigurasi salah: batch dikembalikan ke antrean dan dicoba lagi.
   - Hasil tidak pasti (jaringan atau `5xx`): dicoba ulang dengan kunci yang sama agar tidak ganda. Setelah 23 jam ditandai gagal karena Resend menyimpan kunci 24 jam.
   - Batch ditolak karena isinya: dipecah 100, 10, lalu 1 agar satu alamat bermasalah tidak menahan yang lain.
   - Kiriman yang lebih tua dari 72 jam dihentikan agar kabar basi tidak terkirim.
5. **Pengaman:** khusus `super_admin`, wajib kata sandi ulang, dibatasi rate limit, tercatat di `audit_logs`, dan ID kiriman dari klien mencegah klik ganda membuat dua kiriman.
6. **Versi aplikasi:** `appVersion` berasal dari binding `CF_VERSION_METADATA` sehingga banner versi baru muncul pada setiap deploy.
7. **Urutan rilis:** `check:env`, build, migrasi, lalu deploy. Migrasi tetap aditif agar rollback Worker aman.

## Konsekuensi

- Email massal memakai kuota Resend yang sama dengan OTP dan reset kata sandi. Kuota harus cukup untuk jumlah pemilik ditambah email akun harian.
- Pemeliharaan tidak mengirim email otomatis. Admin menulis dan mengirimnya sendiri agar perubahan mode singkat tidak membanjiri pemilik.
