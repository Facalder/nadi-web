# ADR 014: Siklus Belajar HITL Deterministik, Eskalasi Berjenjang, dan Tangga Kewenangan

## Status

Diterima

## Konteks

Pada tahap awal, siklus Human-in-the-Loop (HITL) di `nadi-web` berhenti setelah tombol _Setujui_ atau _Tolak_ ditekan. Asisten belum mencatat alasan penolakan terstruktur, belum mempelajari koreksi angka dari pengguna, belum mengukur perubahan 7 hari sesudah saran dijalankan, dan belum menyediakan alur eskalasi antar-peran (Staf → Manajer → Pemilik) maupun mekanisme _rollback_ terkendali.

## Keputusan

1. **Belajar Deterministik Tanpa Fine-Tuning Model (`hitl-learning.ts`):**
   - Penolakan menyimpan `decision_reason` terstruktur (`too_expensive`, `bad_timing`, `wrong_quantity`, `already_handled`, `not_suitable`, `other`) yang mengatur jendela redaman (`bad_timing` 3 hari, `not_suitable` 30 hari, lainnya 7 hari).
   - Bila pengguna mengedit jumlah belanja barang yang sama ≥3 kali searah, sistem memakai median rasio koreksi yang dibatasi `±30%` dan menampilkan lencana transparan _"Disesuaikan dari N koreksimu"_. Pemilik dapat mengatur ulang pembelajaran kapan saja lewat `learning_reset_at`.
   - Keyakinan saran (`high`/`medium`/`low`) dihitung oleh kode dari jumlah hari data, bukan dihasilkan oleh LLM.
2. **Eskalasi Berjenjang & Reversibility (`hitl-rollback.service.ts`):**
   - Manajer dapat meninjau dan mengajukan saran yang melampaui batas delegasinya ke Pemilik (`decision: 'escalate'`).
   - Saran promo aktif atau PO berstatus `issued` dapat ditarik kembali (_rollback_) dari Riwayat Keputusan dan otomatis dicatat sebagai sinyal koreksi negatif.
3. **Tangga Kewenangan & Cek Lapangan (`hitl-field-check.service.ts`, `hitl-report.service.ts`):**
   - Setelah 10 saran belanja stok disetujui berturut-turut tanpa edit, sistem menawarkan aktivasi belanja otomatis dalam batas rupiah. Satu penolakan atau penarikan kembali PO otomatis menonaktifkannya kembali.
   - Anomali stok (tercatat ada namun tidak terjual ≥21 hari) menghasilkan `stock_count_tasks` untuk staf (`stock:operate`); selisih hitungan fisik menjadi saran `stock_adjustment_apply` untuk manajer/pemilik.

## Konsekuensi

- Migrasi aditif `0025`, `0026`, dan `0027` menambah izin peran, kolom belajar/eskalasi pada `ai_action_proposals` & `workspace_ai_policies`, serta tabel `stock_count_tasks`.
- Jalur POS tetap terisolasi penuh sesuai ADR 003.
