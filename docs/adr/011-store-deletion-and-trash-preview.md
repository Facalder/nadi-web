# ADR 011: Hapus Toko dan Pratinjau Tempat Sampah

## Status

Diterima (2026-12-26). Melengkapi ADR 002.

## Konteks

Toko bisa dihapus hanya dengan mengetik namanya, dan tidak ada jalan memulihkannya dari aplikasi. Isi Tempat Sampah juga hanya berupa nama, sehingga pemilik mengembalikan atau menghapus permanen tanpa melihat apa isinya.

## Keputusan

1. Menghapus toko butuh nama toko dan kode 6 angka yang dikirim ke email pemilik utama. Kode disimpan sebagai HMAC di tabel `verification`, terikat ke toko dan pemilik, berlaku 10 menit, sekali pakai, maksimal 5 percobaan, dan jeda kirim 60 detik. Percobaan dihitung dalam satu `UPDATE` sehingga permintaan bersamaan tidak bisa melewati batas.
2. Toko dengan shift terbuka tidak bisa dihapus.
3. Pemilik bisa memulihkan toko selama 30 hari. Data toko tidak pernah dihapus permanen otomatis karena berisi catatan keuangan.
4. Pratinjau sampah membaca data toko aktif saja. Gambar dan PDF dikirim lewat rute berizin `trash:manage` tanpa cache; alamat R2 tidak pernah dikirim ke browser. Rincian lain dipilih dari daftar kolom yang diizinkan, sehingga ID tidak ikut tampil.
5. Isi berkas impor hanya tampil untuk peran yang juga punya `imports:manage`.

## Konsekuensi

- Tanpa layanan email, toko tidak bisa dihapus.
- Baris toko yang dihapus lebih dari 30 hari tetap ada di database, tetapi tidak bisa dipulihkan dari aplikasi.
- Toko yang dipulihkan bisa mendapat `slug` baru bila yang lama sudah dipakai.
