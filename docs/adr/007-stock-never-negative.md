# ADR 007: Penjualan Ditolak Bila Stok Kurang

## Status

Diterima (2026-12-25). Menggantikan butir "checkout tetap boleh membuat stok minus" di ADR 006.

## Konteks

Hanya layar Kasir yang membatasi jumlah, dan bahan yang dipakai beberapa menu tidak dihitung bersama. Server menerima pesanan berapa pun, sehingga antrean dapur bisa berisi menu yang tidak bisa dibuat. Pemilik memutuskan penjualan selalu ditolak, untuk semua peran.

## Keputusan

1. Kebutuhan stok satu keranjang digabung per bahan (resep dan pilihan menu) di `pos-checkout-plan.ts`. Bila melebihi sisa, checkout dijawab `409 INSUFFICIENT_STOCK`.
2. `db.batch` diawali penjaga `src/server/db/stock-guard.ts`: insert-select yang hanya menghasilkan baris bila stok sudah tidak cukup, sehingga kunci utama bentrok dan seluruh batch batal. Ini menutup dua transaksi yang membaca stok sebelum salah satunya tersimpan.
3. Kasir memanggil `POST /pos/checkout/check` sebelum uang diterima.
4. Koreksi stok manual tidak boleh mengurangi melebihi sisa.

## Konsekuensi

- Stok yang tidak dicatat dengan benar menghentikan penjualan menu itu sampai stoknya diperbarui.
- ADR 003 tetap berlaku: jalur Kasir tidak menunggu AI atau persetujuan.
- Data lama yang sudah minus tidak diubah; penambahan stok tetap diterima.
