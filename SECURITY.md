# Kebijakan Keamanan

## Versi & Branch yang Didukung

| Branch    | Status Dukungan   |
| :-------- | :---------------- |
| `main`    | Aktif (Produksi)  |
| `staging` | Aktif (Pra-rilis) |
| `dev`     | Aktif (Integrasi) |

## Pelaporan Kerentanan

Dilarang membuka issue publik atau pull request publik untuk kerentanan keamanan, kebocoran kredensial, bypass otorisasi/RBAC, atau celah injeksi.

- **Jalur Privat:** Gunakan tab **Security -> Advisories -> Report a vulnerability** di GitHub repositori ini atau hubungi langsung pengelola repositori secara privat.
- **Informasi Minimal:** Sertakan langkah reproduksi lokal/terisolasi, komponen/endpoint terdampak, dan dampak trust-boundary.
- **Target Respons:** Konfirmasi penerimaan maksimal `2x24 jam`, triase awal maksimal `5 hari kerja`, dan perbaikan prioritas sesuai tingkat keparahan.

## Standar Keamanan Proyek

- **Rahasia & Env:** Seluruh rahasia runtime produksi wajib disimpan melalui `wrangler secret put` dan di lokal lewat `.dev.vars` (gitignored). Dilarang menaruh rahasia pada variabel `NEXT_PUBLIC_*` atau melakukan `git add -f` pada `.env`, `.dev.vars`, dump SQLite (`*.sqlite*`, `*.db`), maupun artefak test/build.
- **Batas Kepercayaan API:** Seluruh mutasi API wajib melewati `bodyLimit`, `csrfProtectionMiddleware`, `rateLimitMiddleware`, autentikasi/RBAC (`requireAuth` & `requirePermission`), validasi Zod (`zValidator(..., zodValidationHook)`), dan pemeriksaan kepemilikan resource di Service.
- **Data & Privasi:** Logging Pino wajib melakukan redaction atas header autentikasi, cookie, token API, password, dan kredensial; pesan error `5xx` ke klien tidak boleh membocorkan detail internal.
- **Audit & CI:** Seluruh PR ke `main` dan `staging` wajib lulus CI, `check:rules`, `bun audit --audit-level=high`, serta review dari `CODEOWNERS`.
