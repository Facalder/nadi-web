# ADR 010: Perangkat Aktif

## Status

Diterima (2026-12-25). Melengkapi ADR 005.

## Konteks

Daftar perangkat hanya dimuat saat halaman dibuka, sehingga perangkat yang dikeluarkan tetap tampak masuk sampai diklik. Alamat IP kosong di produksi. Daftar itu memakai jalur bawaan better-auth yang mengirim token sesi semua perangkat ke browser.

## Keputusan

1. Perangkat dikelola lewat `/auth/sessions` memakai ID. Jalur bawaan yang membawa token ditutup dengan `disabledPaths`.
2. `session.last_active_at` ditulis paling sering sekali semenit saat sesi dipakai.
3. `AuthGuard` memeriksa sesi tiap 15 detik dan saat layar dibuka lagi. Jawaban `401` membuang data di layar lalu membuka halaman masuk. Gangguan lain tidak mengganti layar yang sudah termuat.
4. IP sesi diambil dari `cf-connecting-ip`; `x-forwarded-for` hanya bila `TRUST_PROXY_HEADERS` aktif.

## Konsekuensi

- Perangkat yang dikeluarkan bisa masih menampilkan layar lama sampai sekitar 15 detik. Permintaan datanya sudah ditolak sejak sesi dihapus.
- Ini pemeriksaan berkala, bukan sambungan langsung.
- Tiap tab yang terbuka menambah 4 permintaan per menit ke `/auth/me`. Batas 60 per menit per IP per jalur cukup untuk belasan tab di satu jaringan; di atas itu pemeriksaan tertunda sampai menit berikutnya.
- Migrasi `0014` menambah kolom `last_active_at`.
