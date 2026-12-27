# Penanganan Error & Standar NFR (`ponytail`)

Dokumen ini mendefinisikan kontrak penanganan kesalahan end-to-end serta standar non-fungsional untuk keterbacaan, pemeliharaan, dan pengembangan jangka panjang.

## 1. Kontrak Error End-to-End

### Lapisan Backend (`src/server/**`)

- **Hierarki Terketik:** Controller dan Service wajib melempar subclass `AppError` (`BadRequestError`, `ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `RateLimitError`, `TimeoutError`, `ServiceUnavailableError`) di `src/server/api/errors.ts`; dilarang melempar `new Error()` mentah.
- **Validasi Terpusat:** Seluruh `zValidator(...)` wajib meneruskan `zodValidationHook` sebagai argumen ke-3 agar error validasi selalu menghasilkan status `422` dengan envelope `ApiErrorResponse` (`error.issues`).
- **Sanitasi `5xx` (Zero Leak):** `toAppError()` memetakan `ZodError`, error SQLite/D1 (`UNIQUE` -> 409, `FOREIGNKEY`/`CHECK`/`NOTNULL` -> 400, `SQLITE_BUSY`/`D1_ERROR` -> 503), `AggregateError`, dan `HTTPException`. Seluruh error dengan status `>= 500` wajib disanitasi pesannya sebelum dikirim ke klien; detail asli hanya dicatat oleh Pino logger dengan `requestId` dan field sensitif ter-redact.
- **Anti-Silent Failure:** Aturan `no-empty` melarang blok `catch {}` kosong. Pengecualian hanya untuk probe non-fatal yang secara eksplisit mengembalikan status degradasi (`health.service.ts`) atau fallback runtime (`getRuntimeBindings`).
- **Isolasi Efek Samping Pasca-Commit:** Setelah mutasi D1 (`db.batch`) berhasil commit, kegagalan efek samping non-kritis (invalidasi cache KV, notifikasi, trace tambahan) wajib ditangkap dan dicatat ke logger tanpa mengubah respons sukses menjadi `503`.
- **Validasi Parsial & Pemulihan Proses Asinkron:** Pada operasi batch AI, satu baris cacat tidak boleh menggugurkan seluruh saran; laporkan alasan kegagalan per baris sementara eksekusi akhir tetap atomik. Proses asinkron yang melewati batas waktu stale (`90` detik) wajib ditandai gagal dengan pembaruan bersyarat `WHERE status = 'processing'` agar respons terlambat tidak menimpa percobaan ulang.

### Lapisan Transport & Klien (`src/shared/api-error.ts`, `src/lib/axios.ts`)

- `ApiClientError` membawa `status`, `code`, `message`, `requestId`, dan `issues` (`422` field-level validation issues).
- Timeout Axios (`ECONNABORTED`) dipetakan ke kode `REQUEST_TIMEOUT` (`504`) dan kegagalan jaringan (`!error.response`) ke `NETWORK_ERROR` (`503`) dengan pesan Bahasa Indonesia operasional.
- `normalizeOperationalError()` menyembunyikan pesan teknis dan hanya mengekspos `requestId` pada error `5xx`, sembari meneruskan `message` dan `issues` pada error `4xx`.

### Lapisan UI Boundary

- `src/app/error.tsx` dan `src/app/global-error.tsx` menampilkan pesan pemulihan yang jelas, tombol reset, dan `error.digest` (jika tersedia) sebagai kode referensi.
- Widget kompleks di dalam fitur disarankan membungkus area independen dengan boundary lokal agar kegagalan satu bagian tidak melumpuhkan seluruh halaman.

## 2. Standar `ponytail` & NFR (Maintainability & Extensibility)

Semua kode wajib mengikuti prinsip **ponytail** yang selaras dengan batas arsitektur proyek:

1. **Reuse Sebelum Menulis Baru:** Gunakan utilitas terpusat (`@/shared/*`, `@/lib/*`, `@/components/ui/*`, `db.batch`, `CacheStore`) alih-alih menduplikasi logika antar modul.
2. **Tanpa Abstraksi Spekulatif:** Dilarang membuat interface/class/factory untuk 1 implementasi atau scaffolding fitur yang belum diminta. Dependency injection lewat `*Deps` hanya dipakai pada batas I/O (D1, KV, R2, LLM, Clock) demi unit testing.
3. **Alur Kontrol Datar & Terbaca:**
   - Utamakan _early return_ dan _table-driven mapping_ (`Record` / `Map`) daripada rantai `if/else` atau `switch` panjang.
   - Batas keras statis: maksimal `300` LOC per file, maksimal `120` LOC per fungsi, kedalaman `if` maksimal `4`, kedalaman direktori maksimal `4` segmen (di luar `src/app/`), dan nama file wajib `kebab-case`.
4. **Zero Code Comments:** Tidak ada komentar di kode sumber (`src/`, `tests/`, `scripts/`, config `.ts`/`.mjs`). Ekspresikan maksud melalui penamaan simbol yang akurat dan dokumentasi terstruktur di `docs/`.
5. **Kesiapan Ekspansi Modul:** Menambah modul baru cukup menyalin pola kontrak `<fitur>.types.ts -> repository -> service -> controller` di backend dan `types.ts -> api/ -> hooks/ -> components/` di frontend tanpa memodifikasi inti modul lain.
