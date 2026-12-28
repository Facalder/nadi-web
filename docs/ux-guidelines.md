# Panduan UX (`nadi-web`)

Panduan ini menjaga agar pemilik toko, kasir, dan staf dapur bisa menyelesaikan tugas tanpa pelatihan. Dasarnya [Laws of UX](https://lawsofux.com/), ditulis ulang untuk konteks toko.

Urusan tampilan ada di `docs/design-spec.md`, larangan slop di `docs/antislop-ai.md`, dan teknis form serta notifikasi di `docs/frontend-standards.md`. Kata **wajib** dan **dilarang** mengikat untuk kode baru dan kode yang sedang diubah.

## 1. Pilihan dan Navigasi

_Hick's Law, Choice Overload, Pareto Principle, Von Restorff Effect, Occam's Razor_

- Setiap layar, dialog, atau sheet wajib punya paling banyak satu tombol `variant="default"`. Aksi lain memakai `outline` atau `ghost`.
- Jika satu pilihan cocok untuk sebagian besar pengguna, jadikan nilai awal atau tandai sebagai saran.
- Daftar yang bisa tumbuh wajib punya pencarian atau filter. Untuk tabel, pakai anatomi standar di `docs/design-spec.md`.
- Aksi yang jarang dipakai masuk ke menu "Aksi lainnya". Aksi harian tetap terlihat.
- Penekanan tidak boleh hanya memakai warna. Sertakan teks atau ikon.
- Sebelum menambah kontrol, periksa apakah nilai awal atau kontrol yang ada sudah cukup.

## 2. Pola yang Sudah Dikenal

_Jakob's Law, Mental Model, Law of Similarity, Paradox of the Active User_

- Hal yang sama wajib memakai komponen, ikon, dan istilah yang sama di semua halaman.
- Pakai istilah toko, bukan istilah sistem. Contoh: "Menu" atau "Bahan", bukan "Entitas produk". Lihat bagian 10 untuk daftar istilah baku.
- Elemen yang tampak sama wajib berperilaku sama. Teks biasa dilarang tampak seperti tautan.
- Pengguna jarang membaca panduan. Letakkan petunjuk singkat di dekat isian atau di empty state, tepat saat dibutuhkan.

## 3. Target Sentuh

_Fitts's Law_

- Tombol wajib minimal `h-9` atau `size-9` (36px). Pakai `size="default"` untuk teks dan `size="icon"` untuk ikon.
- Beri jarak antartombol. Tombol hapus dilarang bersebelahan langsung dengan tombol yang sering ditekan, seperti tambah jumlah.
- Letakkan aksi utama setelah isian terakhir atau di footer yang selalu terlihat.
- Tombol khusus ikon wajib punya `aria-label` yang menyebut aksi dan objeknya. Contoh: "Hapus Kopi Susu".

## 4. Pengelompokan

_Law of Proximity, Law of Common Region, Law of Uniform Connectedness, Law of Prägnanz, Chunking, Serial Position Effect_

- Jarak di dalam grup wajib lebih kecil daripada jarak antargrup.
- Label, isian, petunjuk, dan galat milik satu isian wajib berdekatan.
- Kartu atau border hanya untuk isi yang memang satu kelompok. Coba whitespace dan judul lebih dulu.
- Letakkan hal terpenting di awal daftar atau menu, dan aksi penutup di akhir.

### 4.1 Anti-Crowded dan Hierarki Informasi

Berlaku di semua komponen dan halaman agar pengguna (termasuk usia 60+) dapat memindai layar dalam 3 detik tanpa kelelahan visual:

- **Judul dulu, metadata menyusul:** Dilarang menumpuk deretan `<Badge>` di atas judul kartu ("badge soup"). Tampilkan judul/nilai utama di baris pertama, lalu gabungkan metadata pendukung dalam satu baris teks tenang (`text-muted-foreground`) dipisahkan titik tengah `·` (contoh: `Meja 4 · Di Tempat · 14:20`).
- **Maksimal 1 status pill per kartu atau baris:** Letakkan indikator status konsisten di sisi kanan sejajar judul menggunakan `TableStatusBadge`, dot semantik (`bg-success`), atau `Badge variant="secondary"`/`"outline"`.
- **Biru solid primer eksklusif untuk aksi & counter kritis:** Dilarang memakai `Badge variant="default"` (`#0043FE`) untuk label status pasif (`Shift Buka`, `Draf`, `Aktif`, nama pelanggan). Pertahankan warna primer solid khusus untuk tombol CTA utama dan counter notifikasi aktif (sidebar, keranjang, tertahan).
- **Visual intuitif dibanding teks bertumpuk:** Gunakan ikon `@phosphor-icons/react` (`duotone`) dalam kotak tint lembut untuk membedakan kategori item, serta mini-meter atau grafik ringkas (`ConfidenceMeter`, `ChartRanked`, `ColumnPlot`) untuk keyakinan, proporsi, atau tren angka.
- **Maksimal 1 `<Alert>` dominan per seksi:** Prioritaskan satu pesan paling kritis (`destructive` → `warning` → `info`). Keterangan tambahan cukup berupa teks biasa di dekat konteksnya tanpa kotak peringatan berlapis.
- **Keterbacaan & sudut konsentris:** Basis body text `18px` (`106.25%` mobile → `112.5%` desktop) dengan lantai minimum teks `>= 14px` (`--text-xs: 0.8125rem`), dan seluruh komponen bersarang wajib menjaga sudut konsentris (`R_inner = R_outer - padding`).

## 5. Beban Ingatan

_Cognitive Load, Working Memory, Miller's Law, Selective Attention_

- Data untuk mengambil keputusan wajib terlihat di layar yang sama. Contoh: total, uang diterima, dan kembalian saat pembayaran.
- Dilarang meminta pengguna mengingat atau mengetik ulang data dari layar sebelumnya.
- Form panjang dibagi menjadi bagian berjudul. Angka 7±2 bukan batas jumlah menu atau isian.
- Tampilkan uang lewat `formatIdr` dan filter aktif lewat badge atau teks.
- Info yang menghalangi tugas tampil di dekat tugas itu, bukan hanya di toast.

## 6. Input

_Postel's Law, Tesler's Law, Parkinson's Law_

- Terima variasi yang wajar, seperti spasi di ujung atau nomor `0812` dan `+62`. Rapikan lewat skema Zod bersama di `src/shared/`.
- Jika format tetap dibatasi, sebutkan batasnya sebelum pengguna mengirim form.
- Sistem wajib mengisi nilai yang sudah diketahui, seperti tanggal hari ini. Jangan meminta data yang bisa dihitung.
- Isian wajib tetap ada setelah galat validasi, galat server, atau koneksi putus.
- Sediakan jalan pintas untuk tugas berulang. Contoh: tombol "Uang Pas".

## 7. Respons Sistem

_Doherty Threshold, Flow_

- Setiap aksi wajib memberi umpan balik yang terlihat dalam 400ms (target `< 100ms` untuk klik lokal dan kembalian kasir pasca-respons server), walaupun sinkronisasi latar belum selesai.
- Tombol yang memproses wajib nonaktif dan labelnya berubah. Contoh: "Menyimpan…". Pada kartu daftar, tampilkan status memproses hanya di kartu yang sedang diputuskan.
- **Tiga Keadaan Jujur:** Pemuatan memakai `DataLoadingState`, data kosong memakai `DataEmptyState`, dan galat memakai `DataErrorState` dengan `onRetry` (`src/components/layout/state-views.tsx`). Dilarang menampilkan status aman atau angka nol palsu (`"Semua stok aman"`, `"Rp0"`) saat data masih memuat atau gagal; pesan aman hanya muncul bila seluruh sumber data sukses dimuat.
- **Stabil & Tahan Muat Ulang:** Buka/tutup panel samping (asisten) dilarang meng-unmount halaman utama agar isian dan posisi gulir tetap utuh. Proses panjang (asisten AI, pemeriksaan toko) wajib membaca status dari server sehingga tahan muat ulang, tidak mengembalikan teks yang sudah diterima server ke kotak tulis, dan menyediakan `"Coba lagi"` bila melewati batas waktu.
- **Urut & Filter Jujur:** Bila daftar baru termuat sebagian, sebutkan secara eksplisit (mis. `"50 data dimuat, masih ada lagi"`), bukan total yang terkesan lengkap.
- Muat ulang di latar belakang dilarang mengosongkan data yang sudah tampil atau memindahkan fokus.

## 8. Progres dan Akhir Alur

_Goal-Gradient Effect, Zeigarnik Effect, Peak-End Rule_

- Alur bertahap wajib menunjukkan langkah saat ini dan jumlah langkah.
- Pekerjaan yang belum selesai wajib terlihat dan bisa dilanjutkan. Contoh: badge "Perlu Keputusan".
- Layar sukses menyebut hasil dan langkah berikutnya. Contoh: nominal kembalian dan "Transaksi baru".
- Pesan galat menyebut apa yang terjadi dan apa yang bisa dilakukan. Jangan menyalahkan pengguna.
- Aksi yang membuang pekerjaan wajib bisa diurungkan atau meminta konfirmasi sesuai matriks notifikasi: sediakan `"Urungkan"` untuk aksi reversibel (hapus ke Sampah, arsip, hapus item keranjang) dan konfirmasi `AlertDialog` untuk aksi permanen atau menyangkut uang/stok.
- **Transparansi Saran Asisten:** Kartu saran wajib menampilkan angka dasar, label `"Baru"` / `"Sudah ada"` atau pratinjau sebelum → sesudah, mengelompokkan penghapusan dengan warna peringatan, serta mengizinkan pengguna mengeluarkan baris tertentu sebelum menyetujui. Nama ambigu wajib ditanyakan, bukan ditebak.
- **Keterbukaan Media AI:** Bila foto/media dikirim ke model tanpa penyamaran PII, tampilkan keterangan singkat di dekat kotak unggah.

## 9. Batas Pemakaian

_Aesthetic-Usability Effect, Cognitive Bias_

- Tampilan rapi bisa menutupi masalah pemakaian. Nilai dari tugas yang selesai, bukan dari tangkapan layar.
- Dilarang memakai progres palsu, jeda buatan, urgensi palsu, atau pilihan awal yang merugikan pengguna.
- Jika dua aturan bertentangan, dahulukan keamanan data, lalu aksesibilitas, lalu kecepatan tugas harian.

## Alur Kritis

Jika perubahan menyentuh salah satu alur ini, selesaikan alurnya dari awal sampai akhir pada lebar `390px`, lalu ulangi dengan keyboard saja.

| Alur                | Selesai jika                                                      |
| :------------------ | :---------------------------------------------------------------- |
| Jual tunai di Kasir | Transaksi tersimpan, kembalian terlihat, dan struk bisa dibuka    |
| Tambah menu         | Menu muncul di daftar tanpa muat ulang manual                     |
| Setujui saran       | Dampak terbaca sebelum disetujui dan hasilnya terlihat setelahnya |
| Cek stok menipis    | Bahan yang perlu dibeli ketemu dari "Hari Ini"                    |

## Checklist Review

- [ ] Hanya ada satu aksi primer.
- [ ] Tidak ada tumpukan badge/alert (maksimal 1 status pill per kartu/baris, metadata digabung dengan `·`, biru primer khusus CTA & counter).
- [ ] Istilah dan komponennya sama dengan halaman lain.
- [ ] Semua tombol minimal 36px, dan tombol hapus terpisah.
- [ ] Data untuk memutuskan terlihat tanpa pindah layar.
- [ ] Nilai yang sudah diketahui sudah terisi.
- [ ] Isian tetap ada setelah galat.
- [ ] Umpan balik muncul dalam 400ms.
- [ ] Keadaan memuat, kosong, dan galat tersedia.
- [ ] Hasil dan langkah berikutnya jelas.
- [ ] Alur selesai pada `390px` dan dengan keyboard saja.

## 10. Bahasa dan Istilah

Semua halaman, pesan galat, validasi, dan email memakai Bahasa Indonesia yang langsung, hangat, dan bebas istilah sistem.

| Hindari                               | Pakai                                              |
| :------------------------------------ | :------------------------------------------------- |
| Barang                                | `Menu` (dijual di kasir) atau `Bahan` (stok/resep) |
| Barang & Stok                         | `Menu & Stok`                                      |
| Workspace                             | `Toko` / `toko`                                    |
| Anda                                  | `kamu` / `-mu` (`akunmu`, `tokomu`, `izinmu`)      |
| Pesanan Stok (PO), PO, Purchase Order | `Belanja Stok`                                     |
| Proposal                              | `Saran` atau `Usulan`                              |
| Kill switch                           | `Jeda asisten` / `Hentikan asisten`                |
| HITL, RBAC, tenant, entitas, payload  | Istilah toko biasa (`asisten`, `izin`, `data`)     |
| Em dash (`—`)                         | Titik, koma, atau tanda hubung biasa               |

Pola teks antarmuka:

- **Judul** menyebut isi halaman atau kartu.
- **Keterangan** cukup satu kalimat yang menyebut kegunaan.
- **Tombol** menyebut hasil aksinya (misal `Simpan Menu`, `Buat Belanja Stok`).
- Contoh: ganti `"Asisten berjalan aman dengan izinmu"` menjadi `"Asisten aktif. Perubahan penting tetap menunggu izinmu."`

## Penegakan

`bun run check:rules` memeriksa `Button` dan `InputGroupButton` di `src/features/**`, `src/components/layout/**`, dan `src/app/**`, serta bahasa teks pengguna di seluruh modul:

- `ux-target-size`: menolak ukuran `xs` dan `icon-xs` (24px), termasuk `InputGroupButton` tanpa `size`.
- `a11y-icon-button-label`: menolak tombol berukuran `icon*` tanpa `aria-label` atau `aria-labelledby`.
- `ux-user-language`: menolak istilah sistem (`workspace`, `Anda`, `Pesanan Stok`, `Purchase Order`, `PO`, `HITL`, `RBAC`, `tenant`, `entitas`, `payload`, `proposal`, `kill switch`, dan `—`) pada teks pengguna.

Pemeriksaan ini hanya membaca nilai `size` yang ditulis langsung. Nilai dinamis, `className`, `buttonVariants()`, ukuran `sm`/`icon-sm`, dan aturan lain di dokumen ini diperiksa saat review.
