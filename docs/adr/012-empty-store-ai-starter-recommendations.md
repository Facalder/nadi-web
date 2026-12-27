# ADR 012: Asisten AI pada Data Kosong, Pengisian Data Awal, dan Alert Insight Terbaru

## Status

Diterima (2026-12-26).

## Konteks

Pada toko baru atau toko yang belum memiliki data menu, bahan baku, resep, dan pemasok, pemeriksaan asisten (`POST /api/v1/hitl/scan` dan cron) sebelumnya hanya menghasilkan pesan bawaan `"Stok masih aman — Omzet 7 hari terakhir Rp0"` tanpa saran nyata. Selain itu, insight terbaru (`ai_insights`) hanya tampil di daftar bawah halaman Hari Ini dan tidak muncul sebagai alert konfirmasi yang jelas.

## Keputusan

1. **Deteksi Kesiapan Data & Rekomendasi Awal (`starter_data_seed`):**
   - Ketika toko belum memiliki katalog (`products = 0`, belum ada transaksi dan pelanggan), asisten menjalankan mode data kosong.
   - Bila kunci LLM tersedia, model menerima `EMPTY_STORE_SYSTEM_PROMPT` bersama `businessType`, `businessTypeLabel` (termasuk label khusus `other_fnb`), dan ringkasan data toko untuk menyusun rekomendasi menu jual, bahan baku, resep dasar, dan pemasok.
   - Keluaran model selalu divalidasi lewat skema Zod bersama (`src/shared/starter-seed-schemas.ts`) dan dibersihkan dari duplikat/PII. Tanpa LLM atau bila model gagal, sistem otomatis memakai bundel deterministik F&B di `src/shared/starter-bundles.ts`.
2. **Eksekusi Atomik dengan Persetujuan Manusia (HITL):**
   - Rekomendasi data awal disimpan sebagai saran `starter_data_seed` (`pending_approval`) yang dapat ditinjau, diubah/dipilih itemnya via TanStack Form (`StarterSeedEditForm`), lalu dijalankan 1 klik.
   - Eksekusi memverifikasi izin `products:manage` dan `suppliers:manage`, menyaring duplikat SKU/nama terhadap data eksisting, dan menulis kategori, produk, resep (`product_ingredients`), mutasi stok awal (`ai_approved_adjustment`), pemasok, dan audit log dalam satu `db.batch([...])`. Tidak diperlukan migrasi database baru.
3. **Notifikasi & Alert Insight Terbaru:**
   - `ScanResultDto` mengembalikan `latestInsight` (dengan ID permanen) agar pemicu manual **Cek Kondisi Toko** langsung menampilkan dialog konfirmasi hasil pemeriksaan (`ScanResultDialog`).
   - Insight terbaru yang belum dibaca ditampilkan sebagai inline `<Alert>` (`LatestInsightAlert`) di bagian atas halaman **Hari Ini** dan **Perlu Keputusan** (dengan `role="alert"` hanya untuk `critical` dan `role="status"` untuk `info`/`warning`), serta dicatat ke lonceng notifikasi bila belum ada saran menunggu.

## Konsekuensi

- Toko baru dapat langsung terisi menu, bahan baku, resep, dan pemasok dalam hitungan detik setelah persetujuan pemilik, siap dipakai di Kasir, Dapur, Stok, dan Belanja Stok.
- Pemilik langsung mengetahui insight terbaru baik saat memeriksa manual maupun dari jadwal otomatis, tanpa mengandalkan toast sementara.
