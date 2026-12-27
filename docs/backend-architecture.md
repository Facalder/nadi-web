# Arsitektur Backend, Caching, Drizzle D1, dan Keamanan Modul (`nadi-web`)

Dokumen ini menjadi acuan wajib untuk pengembangan modul di `src/server/**`.

## 1. Optimasi Controller, Service, dan Repository

Setiap fitur berada di `src/server/modules/<fitur>/` dengan kedalaman direktori maksimal 4 segmen:

| Lapisan           | Tanggung Jawab                                                                                                                                             | Larangan Keras                                                                                     |
| :---------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| `*.types.ts`      | Definisi DTO, input/output, dan kontrak `*Deps`                                                                                                            | Runtime code, `import` non-type (selain `server-only`), `interface I*`                             |
| `*.controller.ts` | Middleware RBAC, `zValidator(..., zodValidationHook)`, ekstrak `actor`, panggil 1 method Service (dengan `withTimeout` bila perlu), `jsonOk`/`jsonCreated` | Akses DB/Cache/R2/LLM langsung, `c.req.json()` mentah, branching bisnis, `new Error()`             |
| `*.service.ts`    | Orkestrasi bisnis, paralelisasi `Promise.all`, pengecekan ownership/tenant, cache-aside + invalidasi                                                       | Impor `hono`, impor repository modul lain, `new Error()`                                           |
| `*.repository.ts` | Query Drizzle `sqlite-core` murni, scope aktif (`isNull(deletedAt)`), mutasi `db.batch([...])`                                                             | Impor `hono`, `@/server/cache`, `.service`, `.controller`, `db.delete()` fisik (di luar allowlist) |

## 2. Caching di Setiap Module

- **Lokasi Akses:** Hanya **Service** yang boleh memanggil `getCacheStore(bindings.CACHE_KV)` (`@/server/cache`).
- **Pola Versioned Key (Tanpa `KV.list`):**
  1. Baca versi namespace via `store.getVersion('<modul>')`.
  2. Bentuk key deterministik: `<modul>:v<version>:<scope>:<paramsHash>`.
  3. Untuk data spesifik pengguna atau terotorisasi RBAC, `<scope>` **wajib** menyertakan `userId`/`tenantId`/`role` agar tidak terjadi kebocoran data lintas pengguna.
  4. TTL ke `CloudflareKvCacheStore` otomatis di-clamp minimal `60` detik (`CACHE_MIN_TTL_SECONDS`).
  5. Setiap operasi tulis (create, update, soft-delete, restore, ubah role) **wajib** memanggil `store.bumpVersion('<modul>')` setelah mutasi D1 sukses bila namespace itu punya pembaca cache (saat ini `admin`, `governance`, `rbac:<workspaceId>`). Modul tanpa pembacaan cache tidak menulis versi.
- **Resiliensi & HTTP Cache:** Cache error tidak boleh menjatuhkan read path kritis (fallback ke D1 dan log warning). Respons API default tetap `Cache-Control: no-store, no-cache, must-revalidate, private`.

## 3. Query Drizzle D1, Partial Index & Soft-Delete ke `trash`

### Partial Index untuk Soft-Delete

Pada SQLite/Cloudflare D1, setiap tabel entitas bisnis wajib memiliki kolom `created_at`, `updated_at`, `deleted_at` (nullable timestamp/epoch), dan `deleted_by`:

- **Partial Unique Index:** Gunakan `uniqueIndex('uq_<tabel>_<kolom>_active').on(table.<kolom>).where(isNull(table.deletedAt))` agar data yang sudah dihapus tidak memblokir pendaftaran nilai unik baru (mis. email/slug).
- **Composite Partial Index:** Selaraskan dengan klausa `WHERE` dan `ORDER BY` query aktif, misalnya `index('idx_<tabel>_tenant_created_active').on(table.tenantId, table.createdAt).where(isNull(table.deletedAt))`.
- **Verifikasi Rencana Eksekusi:** Jalankan `EXPLAIN QUERY PLAN` untuk memastikan query list/detail memakai index (`SEARCH` / `USING INDEX`) dan bebas `SCAN TABLE` penuh pada tabel besar.

### Soft-Delete Terpusat ke Tabel `trash`

Seluruh penghapusan entitas bisnis wajib menggunakan pola atomik `db.batch([...])`:

1. **Soft-Delete:**
   - `UPDATE <tabel_asal> SET deleted_at = ?, deleted_by = ? WHERE id = ? AND deleted_at IS NULL`
   - `INSERT INTO trash (id, entity_type, entity_id, display_name, snapshot_json, deleted_by, deleted_at, purge_after) VALUES (...)`
   - `INSERT INTO audit_logs (...)` (untuk aksi sensitif)
2. **Restore dari `trash`:**
   - Periksa ketersediaan constraint unik aktif -> `UPDATE <tabel_asal> SET deleted_at = NULL, deleted_by = NULL WHERE id = ?` -> hapus/tandai `restored_at` pada `trash` dalam `db.batch([...])` -> `bumpVersion` cache modul.
3. **Permanent Purge:**
   - Hanya dijalankan oleh modul `trash` (aksi purge manual berizin atau pembersihan jadwal `purge_after < now`), termasuk menghapus objek terkait di `R2_BUCKET` setelah commit D1 sukses.

### Optimasi Query Drizzle D1

- **Projection Eksplisit:** Wajib memilih kolom spesifik (`db.select({ id: ..., ... })`), dilarang `db.select()` tanpa daftar kolom agar payload kecil dan field sensitif tidak terbawa.
- **Anti N+1:** Dilarang query di dalam loop (`for`/`map`); gunakan `JOIN` atau `inArray(col, ids)` + `Map`.
- **Batching:** Gabungkan multi-write atau multi-read independen ke dalam satu `db.batch([...])` untuk meminimalkan round-trip edge D1.
- **Cursor Pagination:** Utamakan `CursorPage<T>` (`src/shared/api-contract.ts`) dengan pola `limit + 1` untuk mendeteksi `hasMore` tanpa query `SELECT COUNT(*)` kedua. Batasi ukuran halaman memakai `DB_DEFAULT_PAGE_LIMIT` (`20`) dan `DB_MAX_PAGE_LIMIT` (`100`).
- **Index-Safe Filters & Observability:** Hindari fungsi SQL di kolom terindeks pada `WHERE` (normalisasikan saat write / `COLLATE NOCASE`). Catat query lambat yang melebihi `DB_SLOW_QUERY_THRESHOLD_MS` (`200ms`) tanpa parameter PII.

## 4. Keamanan Modul, RBAC, dan Middleware

### Prinsip Deny-by-Default & Urutan Middleware

Seluruh endpoint di `/api/v1/*` bersifat terproteksi secara default kecuali rute publik eksplisit (`PUBLIC_API_ROUTES`, mis. `/health` dan endpoint autentikasi publik):

1. `requestId` & `bindings`
2. `securityHeadersMiddleware`
3. `requestLoggerMiddleware` (dengan Pino redaction)
4. `bodyLimit` (`512 KiB` untuk JSON; endpoint upload biner memakai route & limit terpisah)
5. `csrfProtectionMiddleware` (memblokir cross-site `Sec-Fetch-Site`, mismatch `Origin`, serta mutasi berbasis `cookie` yang menghilangkan `Origin` dan `Sec-Fetch-Site`)
6. `rateLimitMiddleware` (tier terpisah: umum `API_RATE_LIMIT_PER_MIN`, AI `AI_RATE_LIMIT_PER_MIN`, serta rute auth/upload sensitif)
7. `resolveSession` -> `requireAuth` -> `requirePermission('<resource>:<action>')`
8. `zValidator(target, schema, zodValidationHook)` -> handler Controller

### Checklist Keamanan per Modul

- **Zero-Trust API:** Guard/middleware Next.js hanya untuk UX redirect halaman; autentikasi dan RBAC mutlak diverifikasi ulang di Hono API dan data loader Server Component.
- **RBAC Granular + Ownership (Anti-IDOR):** Middleware memeriksa permission (`items:update`), sedangkan Service memverifikasi kepemilikan atau cakupan tenant (`resource.ownerId === actor.id` atau izin bypass admin).
- **Validasi Ketat & DTO:** Gunakan schema Zod ketat (`.strict()`, batas panjang string, validasi ID). Jangan pernah mengembalikan row DB mentah (`passwordHash`, token, internal flags) ke response.
- **Session & Cache Freshness:** Saat role berubah, akses dicabut, atau user di-soft-delete, segera invalidate session di D1 dan `bumpVersion` cache izin terkait.

## 5. Ketahanan Proses Asinkron, Batch Atomik, dan Guardrail AI/HITL

- **Simpan Sebelum Bekerja & Idempoten:** Proses panjang (balasan chat AI, pemeriksaan toko) wajib menulis baris berstatus `processing`/`running` di D1 sebelum memanggil model atau pekerjaan latar. Terima `clientMessageId`/`conversationId` dari klien, verifikasi kepemilikan `workspaceId` + `userId`, dan kembalikan proses yang sama bila ID berulang agar tidak timbul duplikasi.
- **Batas `waitUntil` & Anti-Macet:** Pekerjaan latar di `ctx.waitUntil(...)` wajib memiliki batas total waktu di bawah anggaran Cloudflare Workers (~30 detik pasca-koneksi putus). Proses melewati batas stale (`90` detik) ditandai `failed`; pembaruan penyelesaian wajib bersyarat `WHERE status = 'processing'` agar jawaban terlambat tidak menimpa percobaan ulang.
- **Resiliensi Pasca-Commit D1:** Setelah `db.batch([...])` berhasil commit, kegagalan efek samping non-kritis (invalidasi KV, notifikasi, trace tambahan) dicatat lewat logger dan tidak boleh mengubah respons sukses menjadi `503`.
- **Migrasi Aditif:** Perubahan skema D1 bersifat aditif; biarkan kolom atau tabel yang sudah tidak dipakai tetap pasif alih-alih `DROP` destruktif agar rollback tetap aman.
- **Kode Deterministik vs LLM:** Model hanya mengusulkan isi dan penjelasan; kode TypeScript wajib menentukan urutan eksekusi (`kategori -> bahan -> menu -> resep -> ubah -> hapus`), konversi satuan eksplisit (`gram<->kg`, `ml<->liter`; tolak pecahan tak bulat atau satuan tak sejenis), skor keyakinan dari jumlah hari data, serta guardrail finansial (batas diskon efektif untuk tipe `percentage` maupun `fixed`, batas perubahan harga, stok tidak negatif, dan larangan hapus bahan yang masih dipakai resep aktif).
- **Validasi Parsial, Eksekusi Atomik:** Pada batch AI (`catalog_batch`), validasi tiap baris secara independen agar satu baris cacat tidak membuang baris valid (tampilkan alasan jelas per baris), namun eksekusi persetujuan tetap atomik dalam satu `db.batch([...])` dengan soft-delete ke `trash`.
- **Privasi & Cakupan AI:** Seluruh teks bebas, sel CSV, dan header lampiran sebelum dikirim ke LLM wajib melalui `redactFreeTextPii`. Saat `inScope === false`, server menimpa balasan dengan penolakan deterministik, memaksa `action: null`, dan mengosongkan `traces`. Web search hanya aktif bila pengguna secara eksplisit meminta pemasok atau harga pasar.
