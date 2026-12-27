# Standar Frontend, Fetch Client, Media, dan Notifikasi (`nadi-web`)

Dokumen ini melengkapi `docs/design-spec.md` dan `docs/antislop-ai.md` untuk seluruh kode di `src/app/**`, `src/components/**`, `src/features/**`, dan `src/lib/**`.

## 1. Orkestrasi Skills UI

Setiap perubahan antarmuka wajib mengikuti urutan analisis berikut sebelum implementasi:

1. **`design-taste-frontend`:** Menentukan komposisi layout, hierarki tipografi, proporsi whitespace, dan memastikan nol elemen AI slop.
2. **`modern-web-guidance`:** Menjalankan `search` + `retrieve` untuk memverifikasi pola HTML/CSS modern, aksesibilitas keyboard/ARIA, semantik form/autofill, dialog/popover, dan Core Web Vitals.
3. **`apple-design`:** Menyetel respons instan pada `pointer-down`, transisi interruptible tanpa `transition-all`, konsistensi spasial, dan dukungan penuh `prefers-reduced-motion`.
4. **`shadcn` & `tailwind-design-system`:** Memakai primitif `@base-ui/react` (`src/components/ui/*`) dan token CSS di `src/app/css/{color,typography,globals}.css`.
5. **`ponytail`:** Menulis implementasi paling ringkas tanpa komponen/wrapper spekulatif dan tanpa komentar kode.

Sebelum implementasi dan saat review, periksa rancangan dengan checklist di `docs/ux-guidelines.md`.

### Navigasi Dashboard

- Setiap halaman dashboard tampil langsung di sidebar (`dashboard-nav.ts`). Dilarang menyembunyikan halaman di balik tab.
- Nama menu, judul panduan, breadcrumb, dan `h1` halaman wajib sama. `tests/unit/dashboard-nav.test.ts` menjaga kelengkapan menu dan kesamaan nama menu, panduan, dan breadcrumb.
- `Tabs` hanya untuk pilihan di dalam satu tugas, misalnya metode pembayaran atau rentang 7/30 hari.

## 2. Optimasi API Fetching (Client)

Seluruh komunikasi HTTP klien terpusat di `src/features/<fitur>/api/*.api.ts` melalui `apiClient` (`src/lib/axios.ts`) dan dikonsumsi lewat hook TanStack Query di `src/features/<fitur>/hooks/`.

- **Wajib `AbortSignal`:** Setiap fungsi API menerima `signal?: AbortSignal` dan meneruskannya ke `apiClient`; hook meneruskannya lewat `queryFn: ({ signal }) => fetchFn(params, signal)`.
- **Smart Retry (`src/lib/query-client.ts`):** Client tidak melakukan retry pada respons `4xx` (`400`, `401`, `403`, `404`, `422`) kecuali `408` dan `429`.
- **Query Key Factory:** Setiap fitur mendefinisikan object key hierarkis (mis. `all`, `lists()`, `list(normalizedParams)`, `detail(id)`) agar invalidasi pasca-mutasi hanya menargetkan slice terkait atau memperbarui cache langsung via `setQueryData`.
- **Non-Blocking Mutation Invalidation:** Dilarang memblokir umpan balik UI (`checkout`, tutup form, keputusan saran) dengan `await queryClient.invalidateQueries(...)`. Biarkan tombol terkunci sampai server merespons, tulis baris terbaru via `setQueryData` bila bentuk respons sama, lalu jalankan `void queryClient.invalidateQueries(...)` di latar belakang.
- **Intent-Based Prefetch & Umur Cache:** Muat rute (`prefetch={true}`) dan data utama (`prefetchQuery`) saat menu disorot (~80 ms), difokus, atau disentuh memakai `queryOptions` yang sama dengan hook; hormati RBAC dan matikan saat `navigator.connection.saveData` aktif. Atur `gcTime` panjang (`30` menit) dan sesuaikan `staleTime` dengan volatilitas data (kategori/profil `5` menit; stok/shift/harga tetap segar).
- **Polling Hemat:** Polling (`refetchInterval`) hanya berjalan selama ada proses berstatus `processing`/`running`, wajib nonaktif saat tab tersembunyi (`refetchIntervalInBackground: false`, kecuali sinkronisasi notifikasi OS), dan berhenti saat timeout tercapai.
- **Normalisasi Filter & Anti-Flicker:** Hapus field `undefined` / string kosong dari query params sebelum membentuk `queryKey`; gunakan `debounce >= 250ms` untuk pencarian teks dan `placeholderData: keepPreviousData` pada paginasi.
- **RSC Hydration & Code Splitting:** Hydrate sesi `/auth/me` dan data kritis _above-the-fold_ dari Server Component (`HydrationBoundary`) untuk memotong waterfall klien. Muat pustaka berat (grafik, bagian pengaturan) dengan `next/dynamic` beserta kerangka seukuran aslinya (`CLS < 0.1`). Dilarang me-mount dua subtree stateful (desktop + mobile) bersamaan lalu menyembunyikan salah satunya via CSS.

### Format Rupiah

Ikuti penulisan Bank Indonesia: `Rp1.245.000` (tanpa spasi, titik untuk ribuan, koma untuk desimal). Bentuk singkat menulis satuan utuh: `Rp1,2 juta`. Selalu pakai `formatIdr` atau `formatIdrCompact` dari `@/shared/format`, termasuk di email dan pesan galat server. Jangan merangkai `Rp` secara manual.

Setiap isian uang wajib memakai `RupiahField` atau `RupiahInput` dari `@/components/layout/rupiah-input`. Keduanya menampilkan titik ribuan saat diketik, menyimpan angka murni, dan membiarkan isian kosong tetap kosong. Label tidak perlu `(Rp)` karena awalan sudah tampil. `check:rules` (`ui-use-rupiah-input`) menolak `Input` polos bernama `*Idr` atau berlabel `(Rp)`; isian bernama dinamis tetap harus diperiksa saat review.

## 3. Resources Optimization (`next/image`, Fonts, & Cloudflare R2)

- **Gambar (`next/image` Resmi):**
  - Tag `<img>` mentah dilarang oleh `oxlint` (`nextjs/no-img-element`) dan `bun run check:rules` (`no-img-element`).
  - Wajib memakai `Image` dari `next/image` dengan format AVIF/WebP aktif di `next.config.ts`.
  - Wajib menyertakan `alt` deskriptif (`alt=""` untuk gambar dekoratif) serta `width`/`height` eksplisit atau `fill` + `sizes` untuk mencegah CLS. Gunakan `priority` hanya pada gambar LCP utama.
  - Foto menu boleh berupa tautan HTTPS eksternal. Karena itu CSP `img-src` di `src/shared/security-headers.ts` wajib memuat `https:`, selaras dengan validasi `imageUrl` di `src/shared/catalog-schemas.ts`.
- **Font Lokal:** Seluruh font memakai bundel `allo-font`, `@fontsource-variable/inter`, dan `@fontsource/ibm-plex-mono` lokal; dilarang memuat stylesheet font eksternal saat runtime.
- **Upload & Penyajian Berkas (`R2_BUCKET`):**
  - Upload biner tidak melewati batas JSON `512 KiB`, melainkan memakai jalur upload khusus / presigned URL R2 dengan validasi **magic-bytes MIME**, allowlist ekstensi, dan batas ukuran per kategori berkas.
  - Simpan objek dengan key acak/UUID (bukan nama file mentah pengguna); sajikan berkas unduhan dengan header `Content-Disposition: attachment` dan `X-Content-Type-Options: nosniff` untuk mencegah eksekusi XSS.

## 4. Sistem Notifikasi (Notification Matrix)

Gunakan komponen notifikasi sesuai tingkat urgensi dan konteks interaksi. Dilarang memakai `window.alert()`, `window.confirm()`, atau `window.prompt()`.

| Jenis Notifikasi        | Komponen / Mekanisme                             | Kapan Digunakan                                                                                         | Aturan A11y & UX                                                                                             |
| :---------------------- | :----------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------- |
| **Field Error**         | Pesan error di bawah `Field`                     | Error validasi `422` (`issues` per-field)                                                               | Terhubung via `aria-describedby` dan `aria-invalid="true"`; tidak perlu toast tambahan                       |
| **Inline Alert**        | `<Alert>` (`role="alert"` / `role="status"`)     | Status atau galat kontekstual di dalam card/form/section                                                | Wajib set `meta: { suppressGlobalErrorToast: true }` pada query/mutation agar tidak terjadi notifikasi ganda |
| **Toast**               | `sonner` (`showApiErrorToast` / `toast.success`) | Umpan balik singkat hasil mutasi atau galat latar belakang non-blokir                                   | Maksimal 1–2 baris; tidak untuk konfirmasi aksi atau pesan panjang yang wajib dibaca teliti                  |
| **System Banner**       | Banner persisten di layout                       | Kondisi global (offline, degradasi layanan, sesi segera berakhir)                                       | Jangan auto-dismiss selama kondisi masih berlangsung                                                         |
| **Confirmation Dialog** | `<AlertDialog>` (`@base-ui/react/alert-dialog`)  | **Wajib** sebelum aksi destruktif (soft-delete ke Trash, purge permanen, revoke akses, buang perubahan) | Label tombol konfirmasi eksplisit (mis. `"Pindahkan ke Sampah"`), fokus awal aman, tombol batal jelas        |

## 5. Standar Form (`@tanstack/react-form` + `zod`)

Setiap formulir produksi wajib memakai **TanStack Form (`@tanstack/react-form`)** dengan validasi **Zod (`zod`)** via Standard Schema (tanpa paket adapter terpisah). Dilarang menulis state error manual dengan `useState` dan regex validasi duplikat per komponen.

- **Satu Sumber Skema:** Definisikan atau impor skema Zod bersama di `src/shared/` (bukan `src/features/*/types.ts` karena file tersebut wajib murni tipe) agar kontrak klien sinkron dengan `zValidator` di server.
- **Konfigurasi `useForm`:** Gunakan `defaultValues` eksplisit dan `validators: { onChange: schema, onSubmit: schema }` dengan tampilan pesan galat hanya saat `field.state.meta.isBlurred || form.state.submissionAttempts > 0` agar error tidak muncul sebelum selesai mengetik tetapi tombol Enter langsung bekerja begitu isian diperbaiki. Gunakan `<form method="POST" noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); void form.handleSubmit() }}>`.
- **Integrasi Primitif & A11y:**
  - Hubungkan tiap kontrol ke `<Field data-invalid={...}>`, `<FieldLabel htmlFor={id}>`, dan `<FieldError id={`${id}-error`}>` dari `src/components/ui/field.tsx`.
  - Isi `name`, `id`, `autoComplete`, `spellCheck={false}` (untuk email/identifier), `enterKeyHint`, dan `placeholder` berakhiran `…`.
  - Pasang `aria-invalid` dan `aria-describedby` ke elemen error/deskripsi serta fokuskan field pertama yang gagal saat submit.
- **Error Server (`422`):** Petakan `issues` per-field dari respons API ke error field TanStack Form tanpa memicu toast duplikat; tampilkan error umum formulir dengan `<Alert variant="destructive">` (`meta: { suppressGlobalErrorToast: true }`). Fokuskan dan gulir ke kontrol pertama yang gagal saat submit.
- **Draf Form Aman:** Kunci draf wajib menyertakan `workspaceId` dan `entityId` (atau `'baru'`), dipulihkan _setelah_ `form.reset()`, membandingkan versi/waktu ubah server agar tidak menimpa data lebih baru secara diam-diam, serta menampilkan banner `"Draf terakhir dipulihkan"` dengan tombol `"Mulai dari awal"`.
- **Status Migrasi:** `@tanstack/react-form` sudah terpasang dan seluruh form auth (`login-form.tsx`, `register-form.tsx`, `forgot-password-form.tsx`, `reset-password-form.tsx`, `change-password-form.tsx`) telah dimigrasikan ke TanStack Form + skema Zod bersama di `src/shared/auth-schemas.ts`. Aturan AST pemblokir di `scripts/check-code-rules.ts` dapat diaktifkan sebagai langkah lanjutan bila diperlukan.

## 6. Komponen UI (shadcn)

Semua halaman memakai komponen di `src/components/ui/`. Jangan membuat ulang komponen yang sudah ada. Bila belum ada, tambahkan lewat `bunx --bun shadcn@latest add <nama>`.

| Kebutuhan                         | Komponen                                    |
| --------------------------------- | ------------------------------------------- |
| Aksi                              | `Button`                                    |
| Tombol dua keadaan                | `Toggle`                                    |
| Pilihan 2–7 opsi                  | `ToggleGroup` + `ToggleGroupItem`           |
| Teks, berkas                      | `Input`, `Textarea`                         |
| Centang, pilihan tunggal          | `Checkbox`, `RadioGroup`, `Switch`          |
| Label dan kelompok kontrol        | `Label`, `Field`, `FieldSet`, `FieldLegend` |
| Permukaan kartu (`div`)           | `Card`                                      |
| Permukaan kartu (`section`)       | `Panel variant="muted"`                     |
| Permukaan pada `li`, `ul`, `form` | `Item variant="outline" render={<li />}`    |
| Status, kosong, memuat            | `Alert`, `Empty`, `Skeleton`, `Spinner`     |

- `className` pada komponen untuk tata letak; jangan menulis ulang warna dan border bawaan.
- Pengecualian: `src/components/ui/**` (primitif) dan `src/server/mail/**` (klien email memerlukan HTML asli).
- Ditegakkan `bun run check:rules` (`ui-use-shadcn`, `ui-use-shadcn-surface`).
