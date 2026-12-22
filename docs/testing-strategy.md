# Strategi Pengujian (`nadi-web`)

## Piramida Pengujian

1. **Static Analysis & Rules (`bun run format:check && bun run lint && bun run typecheck && bun run check:rules`):**
   - Memverifikasi format `oxfmt`, aturan `oxlint`, tipe TypeScript `strict`, serta aturan AST di `scripts/check-code-rules.ts`.
2. **Unit Tests (`bun run test:unit` via `vitest.config.ts`):**
   - Menguji logika murni tanpa jaringan/Worker: validator Zod `serverEnvSchema` (`superRefine`), `toAppError()` untuk kode error SQLite/D1, `MemoryCacheStore` (LRU & TTL), `LlmPool` (concurrency & cooldown), dan `normalizeOperationalError()`.
3. **Integration Tests (`bun run test:integration` via `vitest.integration.config.ts`):**
   - Berjalan di dalam runtime `workerd` Miniflare melalui `@cloudflare/vitest-plugin` dengan binding `DB` (D1) dan `CACHE_KV` (KV) lokal untuk menguji Hono app (`/api/v1/health`, `CloudflareKvCacheStore`, CSRF, security headers, 404 envelope).
4. **UI Workbench & Build (`bun run ui:build && bun run build`):**
   - Memastikan seluruh story Ladle terkompilasi dan Next.js RSC/client boundary lulus build produksi.
5. **E2E (`bun run test:e2e` via Playwright):**
   - Menguji alur pengguna nyata, navigasi keyboard, pergantian tema Light/Dark, dan nol horizontal overflow pada `320px–1440px`.
