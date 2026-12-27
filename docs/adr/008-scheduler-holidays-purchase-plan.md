# ADR 008: Jadwal Otomatis, Libur Bawaan, dan Rencana Belanja

## Status

Diterima (2026-12-25).

## Konteks

`handleScheduledCron` hanya dipanggil tes karena worker hasil OpenNext tidak meneruskan jadwal. Libur nasional hanya tiga tanggal dan baru masuk setelah tombol ditekan. Perkiraan ramai dihitung saat tombol ditekan dan tidak menjawab kapan harus membeli serta berapa.

## Keputusan

1. `custom-worker.mjs` menjadi `main`: `fetch` diteruskan ke OpenNext, `scheduled` memanggil `POST /api/v1/internal/cron` dengan `CRON_SECRET`.
2. `keep_names: false` di `wrangler.jsonc`, karena penamaan fungsi saat bundel merusak skrip tema (`__name is not defined`).
3. Libur, cuti bersama, dan gajian disimpan sebagai baris bersama (`workspace_id` kosong) lewat migrasi `0012`. Data tersedia untuk Desember 2026 sampai Desember 2027.
4. `GET /forecast/plan` menghitung langsung dari rekap penjualan, stok, resep, pesanan berjalan, dan kalender. Hari tanpa penjualan sejak penjualan pertama dihitung nol. Jumlah saran menutup 14 hari ditambah stok minimum, dikurangi stok dan pesanan yang belum diterima, dan tidak melewati stok maksimum.
5. Lama kirim memakai pemasok pesanan terakhir barang itu, atau 2 hari.

## Konsekuensi

- `CRON_SECRET` wajib diisi di Cloudflare; tanpa itu jadwal gagal dan tercatat di log.
- Libur tahun 2028 harus ditambahkan lewat migrasi baru setelah SKB resmi terbit.
- Pemeriksaan asisten masih membaca `demand_forecasts`, yang kini tidak lagi diisi dari layar. Diperbaiki pada tahap asisten.
