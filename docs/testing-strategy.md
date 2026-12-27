# Strategi Pengujian & Keamanan Artefak (`nadi-web`)

## Piramida Pengujian

1. **Static Analysis, Hygiene & Rules (`bun run format:check && bun run lint && bun run typecheck && bun run check:rules && bun run scripts/check-staged-artifacts.ts`):**
   - Memverifikasi format `oxfmt`, aturan `oxlint` (termasuk `no-empty`, `no-alert`, `nextjs/no-img-element`), tipe TypeScript `strict`, aturan AST `scripts/check-code-rules.ts` (kedalaman folder, ukuran fungsi/file, layering modul, soft-delete ke `trash`, a11y), serta memastikan tidak ada artefak build/test/DB/secret yang ter-stage.
2. **Unit Tests (`bun run test:unit` via `vitest.config.ts`):**
   - Menguji logika murni tanpa jaringan/Worker: validator Zod `serverEnvSchema` (`superRefine`), `toAppError()` untuk kode error SQLite/D1 & sanitasi `HTTPException` 5xx, `normalizeOperationalError()`, `MemoryCacheStore` (LRU & TTL), `LlmPool` (concurrency & cooldown), dan Service bisnis dengan mock `*Deps`.
3. **Integration Tests (`bun run test:integration` via `vitest.integration.config.ts`):**
   - Berjalan di dalam runtime `workerd` Miniflare melalui `@cloudflare/vitest-plugin` dengan binding `DB` (D1), `CACHE_KV` (KV), dan `R2_BUCKET` (R2) lokal untuk menguji Hono app (`/api/v1/health`, `CloudflareKvCacheStore`, CSRF cookie/origin, RBAC, soft-delete `trash`, security headers, 404 envelope, idempotensi proses asinkron, dan eksekusi batch atomik). Saat suite membesar, jalankan terbagi paralel (mis. 3 shard) untuk mempercepat siklus verifikasi lokal.
4. **UI Workbench & Build (`bun run ui:build && bun run build`):**
   - Memastikan seluruh story Ladle terkompilasi dan Next.js RSC/client boundary lulus build produksi.
5. **E2E & Browser Performance (`bun run test:e2e` via Playwright + Uji Manual Terukur):**
   - Menguji alur pengguna nyata, navigasi keyboard-only, pergantian tema Light/Dark, `prefers-reduced-motion`, buka/tutup panel saat form terisi, muat ulang di tengah proses AI, dan nol horizontal overflow pada `320px–1440px` (`390px` & `1440px` wajib untuk alur kritis).
   - Anggaran responsivitas (diukur pada build produksi lokal dengan 4G lambat / CPU 4×): rute yang pernah dibuka `< 100ms` tanpa kerangka, umpan balik klik `< 100ms`, kembalian kasir `< 100ms` setelah respons server, dan `CLS < 0.1`.

## Keamanan Artefak Test & Kompilasi

- **Dilarang Masuk Remote:** Direktori `.next/`, `.open-next/`, `.wrangler/`, `coverage/`, `playwright-report/`, `test-results/`, `blob-report/`, `playwright/.cache/`, `.auth/`, `ladle-build/`, `logs/`, file DB lokal (`*.sqlite*`, `*.db*`), serta `.env*`/`.dev.vars` (kecuali `*.example`) wajib terabaikan di `.gitignore` dan dilarang di-stage paksa (`git add -f`).
- **Penjaga Otomatis (`lefthook` & CI):** `pre-commit` menjalankan `scripts/check-staged-artifacts.ts` (menolak path terlarang, file > `512 KiB` selain `bun.lock`, serta pola secret/private key), dan `.github/workflows/ci.yml` memverifikasi `git ls-files` bebas dari artefak tersebut.
- **Data & Sesi Uji Terisolasi:** Pengujian unit, integrasi, dan E2E hanya boleh memakai kredensial, token, dan fixture dummy lokal; jangan pernah memakai data produksi atau menyimpan `storageState` auth E2E di luar `.auth/` yang ter-gitignore.
