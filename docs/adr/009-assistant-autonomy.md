# ADR 009: Kewenangan Asisten dan Pesan WhatsApp

## Status

Diterima (2026-12-25).

## Konteks

Semua saran asisten berhenti sebagai draf, angkanya sebagian ditebak, dua persetujuan bersamaan bisa membuat dua pesanan, dan pesan pelanggan ditandai terkirim padahal tidak pernah dikirim. Pemilik ingin hal kecil berjalan sendiri dan hal penting tetap diputuskan manusia.

## Keputusan

1. Angka dihitung kode. Model AI hanya menjelaskan dan menyusun kalimat; keluarannya divalidasi dan yang tidak lolos dibuang. Tanpa model, aturan biasa tetap bekerja.
2. Belanja stok dibuat otomatis hanya bila pemilik mengizinkan, pemasok dan harga beli berasal dari pesanan sebelumnya, penjualan sudah 14 hari, belum ada pesanan terbuka, dan jumlahnya di dalam batas per pesanan serta per hari. Batas dijaga di `db.batch`.
3. Harga, promo, koreksi stok, kategori biaya, pesan pelanggan, dan belanja di luar syarat selalu menunggu persetujuan. Perubahan harga maksimal 20% dan tidak di bawah harga modal.
4. Persetujuan dan penolakan dijaga status di dalam `db.batch`. Saran yang ditolak tidak diajukan lagi selama 7 hari.
5. Pemeriksaan berjalan per jam lewat cron, minimal berjeda satu jam per toko, saat jadwalnya tiba atau data toko berubah. Panggilan model dibatasi 6 per toko per hari.
6. Pesan pelanggan dan pemasok memakai tautan `wa.me`; manusia yang menekan kirim. Nomor telepon tidak pernah masuk konteks model. Satu pelanggan paling banyak satu pesan per 14 hari.

## Belum dikerjakan: WhatsApp lewat API pihak ketiga

Pembuatan pesan dan tautan ada di `src/shared/whatsapp.ts`; penyedia API cukup dipasang di sana. Yang perlu diputuskan saat itu (cek ketentuan terbaru):

- Penyedia: WhatsApp Cloud API dari Meta atau mitra resminya.
- Biaya per pesan.
- Persetujuan templat pesan.
- Izin pelanggan dan berhenti berlangganan.
- Status terkirim lewat webhook.
- Kunci API sebagai rahasia server.

Pengiriman otomatis tanpa klik butuh persetujuan pemilik lebih dulu.

## Konsekuensi

- Migrasi `0013` menambah pengaturan belanja otomatis dan `do_not_contact`, serta melewati saran lama berstatus draf.
- Pesanan otomatis hanya tercatat di aplikasi. Pemasok menerimanya setelah tombol WhatsApp ditekan.
- Perubahan yang memicu pemeriksaan bisa baru diperiksa sampai satu jam kemudian.
