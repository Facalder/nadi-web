# ADR 017: Observabilitas Admin, Kendali Platform, dan Halaman Error Terpadu

- **Status:** Diterima
- **Tanggal:** 2026-12-28

## Konteks

Panel admin sebelumnya hanya menampilkan ringkasan dasar dan tabel toko dengan filter sisi klien terbatas pada 50 baris, sedangkan `src/proxy.ts` memotong subhalaman dan query admin. Di sisi operasional, hasil jadwal cron, error server `5xx`, kegagalan pengiriman email, error browser, serta pemakaian token chat AI belum tersimpan secara terstruktur. Selain itu, belum tersedia kendali mode pemeliharaan, kontak bantuan yang bisa diatur, penanganan sesi berakhir yang jelas, maupun boundary error yang mempertahankan navigasi dasbor dan memuat gaya di `global-error.tsx`.

## Keputusan

1. **Telemetri Aditif di D1 (`0031`):**
   - Menambah tabel `system_cron_runs` dan `system_error_events` (hanya kode, status HTTP, pola rute ternormalisasi, dan jumlah kejadian — tanpa isi pesan mentah atau PII).
   - Menambah kolom `model_id`, `input_tokens`, dan `output_tokens` pada `ai_chat_messages` agar biaya token chat tercatat pada setiap giliran asisten.
   - Semua pencatatan telemetri dijalankan secara non-blocking pasca-commit/error agar kegagalan pencatatan tidak menjatuhkan respons pengguna.
2. **Kendali Platform & Mode Pemeliharaan (`0032`):**
   - Menambah tabel singleton `platform_settings` (`id = 'default'`) untuk mode pemeliharaan (`normal`, `read_only`, `full`), jadwal pemeliharaan, pengumuman, sakelar pendaftaran, jeda AI global, dan kontak bantuan (WhatsApp/email).
   - Evaluasi mode pemeliharaan bersifat **fail-open**: bila pembacaan D1 gagal, aplikasi tetap melayani pengguna normal dan mencatat peringatan di logger.
   - Middleware pemeliharaan di Hono mengecualikan `/health`, `/platform/status`, `/telemetry/client-error`, `/auth/*` (kecuali pendaftaran bila ditutup), `/admin/*`, serta pengguna `super_admin`. Cron melewati pemindaian otomatis selama pemeliharaan aktif dan mencatat status `skipped_maintenance`.
   - Perubahan kendali berbahaya (mengaktifkan/menjadwalkan pemeliharaan, menjeda AI global, menutup pendaftaran, menangguhkan toko) wajib verifikasi kata sandi ulang (`currentPassword`), alasan, dan pencatatan ke `audit_logs`.
   - Tersedia perintah CLI darurat (`scripts/disable-maintenance.ts`) untuk memulihkan mode normal langsung di D1.
3. **Halaman Error & Pemulihan Terpadu:**
   - Satu komponen bersama (`SystemStateScreen`) menampilkan penjelasan bahasa sehari-hari, kepastian keamanan data bila relevan, satu aksi utama, kode referensi (`digest`/`requestId`), dan kontak bantuan (hanya bila terisi).
   - `src/app/(dasbor)/error.tsx` dan `src/app/(dasbor)/dasbor/not-found.tsx` (dengan rute catch-all `[...slug]`) mempertahankan `DashboardShell` sehingga navigasi samping tetap tersedia.
   - `src/app/global-error.tsx` memuat stylesheet global dan tema sistem, sedangkan `custom-worker.mjs` menyediakan respons HTML/JSON cadangan `503` bila render Worker gagal tak tertangani.
   - Overlay pemeliharaan tampil di atas halaman aktif dengan pemeriksaan otomatis tiap 30 detik agar draf formulir di memori tidak langsung hilang.

## Konsekuensi

- Migrasi `0031` dan `0032` seluruhnya aditif dan aman untuk rollback kode.
- `GET /api/v1/platform/status` di-cache dengan namespace versi `platform` yang langsung di-bump saat admin mengubah pengaturan kontrol.
- Rilis berikutnya (Audit, Pengguna, Monitoring AI & Sistem) langsung memakai data historis dari tabel telemetri yang mulai dikumpulkan sejak Rilis 1.
