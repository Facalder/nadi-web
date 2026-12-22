# ADR 001: Arsitektur Monolitik Next.js + Hono di Atas Cloudflare Workers (D1 & KV)

## Status

Diterima

## Konteks

`nadi-web` membutuhkan arsitektur full-stack TypeScript yang cepat dibangun, aman di batas kepercayaan (_trust boundary_), serta efisien dijalankan pada edge Cloudflare tanpa mengelola pool koneksi TCP PostgreSQL tradisional.

## Keputusan

1. **Runtime & Hosting:** Menggunakan Next.js App Router (`16.x`) dan Hono (`5.x`) yang dideploy lewat `@opennextjs/cloudflare` dan `wrangler.jsonc`.
2. **Database:** Menggunakan **Cloudflare D1** (SQLite edge via binding `env.DB`) sebagai pengganti Neon PostgreSQL.
3. **Cache:** Menggunakan abstraksi `CacheStore` dengan driver `MemoryCacheStore` (dev/unit) dan `CloudflareKvCacheStore` (native `KVNamespace` binding `env.CACHE_KV`).
4. **AI Gateway:** Mengisolasi seluruh integrasi AI ke `src/server/llm/` menggunakan paket tunggal `ai` (Vercel AI SDK built-in Gateway).

## Konsekuensi

- Tidak ada `Pool`, `DATABASE_URL`, atau `closeDbPool()`; binding D1 dan KV diambil secara aman per request via `getCloudflareContext({ async: true })`.
- Pino dijalankan dalam mode synchronous JSON writer (`browser.asObject`) karena `workerd` tidak mendukung `thread-stream`.
- Pengujian integrasi berjalan di atas `workerd` lokal menggunakan `@cloudflare/vitest-plugin` dan Miniflare.
