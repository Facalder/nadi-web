# ADR 006: Kategori, Pilihan Menu, Stok Resep, serta Pajak dan Biaya Layanan

## Status

Diterima

## Konteks

POS dipakai khusus untuk restoran. Kategori masih teks bebas, resep dan riwayat stok hanya ada di server, dan belum ada varian, topping, nomor meja, pajak, atau biaya layanan.

## Keputusan

1. **Kategori sebagai tabel, nama tetap di barang:** `product_categories` menyimpan nama dan urutan. `products.category` tetap berisi nama karena impor, pemindaian AI, pencarian, dan kasir membacanya. Ubah nama memperbarui keduanya dalam satu `db.batch` dan menaikkan `catalog_version` (ADR 003).
2. **Stok menu beresep dihitung, bukan disimpan:** `availableQty` dihitung dari stok bahan. Penjualan yang melebihi stok bahan ditolak (ADR 007).
3. **Pilihan menu dipakai bersama:** satu grup bisa dipasang di banyak menu. Tiap pilihan dapat menambah harga dan memakai satu bahan. Transaksi menyimpan salinan nama dan harga di `options_json`, sehingga struk lama tidak berubah saat menu diubah.
4. **Satu rumus total untuk server dan kasir:** dasar = subtotal - diskon; layanan = dasar x tarif, hanya makan di tempat; pajak = (dasar + layanan) x tarif. Tarif disimpan dalam basis poin dan awalnya 0.
5. **Pajak dan layanan bukan omzet:** rekap harian hanya memuat nilai dasar. Kas shift memakai total yang diterima.
6. **Pernyataan massal dipecah:** D1 membatasi 100 parameter per query, jadi penulisan dan pencarian banyak baris memakai `src/server/db/bulk-statements.ts`.

## Konsekuensi

- Tarif dan dasar pajak perlu dicocokkan pemilik toko dengan aturan pemda. Rumus lain membutuhkan perubahan di `src/shared/pos-totals.ts`.
- Jumlah resep berupa bilangan bulat, jadi bahan yang dipakai sedikit per porsi perlu bersatuan gram atau ml.
- Satu pilihan hanya dapat memakai satu bahan.
- Migrasi `0007` sampai `0010` harus diterapkan sebelum kode ini dijalankan. Snapshot Drizzle berhenti di `0002`, jadi migrasi ditulis manual.
