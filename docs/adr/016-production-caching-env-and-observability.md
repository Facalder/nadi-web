# ADR 016: Cache Produksi Statis, Isolasi Env, RBAC D1 Langsung, dan Observability

## Status

Diterima

## Konteks

Pada konfigurasi produksi awal:

- `public/_headers` belum ada sehingga `/_next/static/*` memakai `max-age=0, must-revalidate`.
- `open-next.config.ts` memakai cache `"dummy"` sehingga halaman statis dirender ulang tiap kunjungan.
- `getServerEnv(bindings)` selalu memvalidasi ulang skema Zod setiap kali dipanggil karena `cachedServerEnv` dilewati saat `bindingOverrides` diteruskan.
- `resolveWorkspaceAccess` melakukan dua pembacaan KV berurutan (`getVersion` → `get`) dengan risiko pencabutan izin tertunda hingga TTL/konsistensi akhir KV.
- `recordSessionActivity` melakukan `await` penulisan D1 di jalur respons setiap 60 detik.
- `react-email` (+ `prettier`) diimpor statis di top-level `ops-templates.ts`.
- OpenNext mengompilasi isi `.env` lokal ke `.open-next/cloudflare/next-env.mjs`, sehingga rahasia lokal dan `RATE_LIMIT_DRIVER=memory` berisiko terbawa ke build produksi.

## Keputusan

1. **Header Aset Statis (`public/_headers`):**
   - `/_next/static/*`: `Cache-Control: public, max-age=31536000, immutable` ditambah header keamanan.
   - `/sw.js`: `Cache-Control: no-cache, no-store, must-revalidate`.
   - Aset statis tanpa hash (`/*.wav`, `/*.svg`, `/*.png`): `max-age=86400, stale-while-revalidate=604800`.
2. **Cache Halaman Statis OpenNext (`open-next.config.ts`):**
   - Mengaktifkan `staticAssetsIncrementalCache` dengan `enableCacheInterception: true`. Seluruh rute dasbor tetap dinamis (`ƒ`), dan keputusan ini **wajib diganti** bila proyek kelak memakai ISR/revalidasi atau PPR.
3. **Pengurangan Overhead per Permintaan:**
   - `getServerEnv(bindings)` memakai `WeakMap<object, ServerEnv>` ber-scope objek `bindings` per permintaan.
   - `recordSessionActivity` dijalankan lewat `c.executionCtx.waitUntil(...)` sehingga tidak menahan respons.
   - `resolveWorkspaceAccess` memakai satu kueri D1 join langsung (`findActiveMembershipWithRole`): hasil benchmark lokal `workerd` (50 iterasi) setara (`0,48 ms` D1 vs `0,44 ms` 2× KV), memangkas 1–2 round-trip pada cache miss/cold edge, dan membuat pencabutan izin berlaku seketika.
4. **Lazy-Load Email, Guard Env, dan Observability:**
   - `renderEmailMessage` memuat `react-email` secara dinamis dengan `await import('react-email')`.
   - `scripts/check-prod-env-leak.ts` (`bun run check:env`) hanya memeriksa **nama kunci** (dan flag boolean `RATE_LIMIT_DRIVER === 'memory'` tanpa mencetak nilai) serta dijalankan sebelum `cf:upload` dan seluruh skrip `cf:deploy*`.
   - Mengaktifkan `"observability": { "enabled": true }` di `wrangler.jsonc` dan mencatat `sessionMs`, `rbacMs`, `handlerMs`, dan `durationMs` di `requestLoggerMiddleware()`.

## Konsekuensi

- Pengujian lokasi Worker (`placement` D1) dan keputusan paket Workers Free vs Paid (batas CPU 10 ms) kini dapat diambil berdasarkan angka `sessionMs`, `rbacMs`, dan `handlerMs` nyata di staging.
- Build deploy (`cf:upload`, `cf:deploy*`) akan berhenti bila `.env` masih memuat rahasia lokal atau `RATE_LIMIT_DRIVER=memory` — rahasia lokal dipisahkan ke `.dev.vars`, produksi ke `wrangler secret put`.
