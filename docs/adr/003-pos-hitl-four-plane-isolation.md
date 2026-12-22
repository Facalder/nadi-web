# ADR 003: Isolasi 4-Plane antara POS Operasional dan Agentic HITL

## Status

Diterima

## Konteks

`nadi-web` memadukan operasional kasir/inventaris (POS) harian dengan agen AI proaktif dan antrean persetujuan _Human-in-the-Loop_ (HITL) di atas satu database Cloudflare D1 (SQLite). Kegagalan LLM, keterlambatan jaringan AI, aktivasi _Kill Switch_, atau perubahan stok kasir tidak boleh mengunci maupun menggagalkan jalur transaksi kasir.

## Keputusan

1. **Pemisahan Plane Operasional vs. Staging:** Jalur POS hanya berinteraksi dengan tabel operasional dan `daily_sales_rollups` dalam satu `db.batch([...])` tanpa memanggil LLM dan tanpa memeriksa `ai_action_proposals` atau `workspace_ai_policies`.
2. **Pemisahan `catalog_version` dan Delta Stok:** Penjualan kasir mengurangi `products.stock_qty` secara atomik tanpa menaikkan `catalog_version`. Hanya perubahan harga, promo, atau metadata katalog yang menaikkan `catalog_version` sehingga transaksi kasir tidak memicu `stale_conflict` pada usulan harga/PO di _Approval Queue_.
3. **Materialized Rollups:** Mesin prediksi mingguan dan pemindaian AI berkala membaca `daily_sales_rollups` dan `business_calendar_events`, bukan melakukan _full scan_ pada tabel transaksi mentah.
4. **Isolasi PII Struktural:** Identitas pelanggan tetap di `customers` dengan pseudonim `mask_code`; query konteks AI dilarang memproyeksikan kolom PII mentah.
5. **Skema 1 Tabel per File:** Seluruh definisi tabel berada di `src/server/db/schema/*.ts` (1 tabel per file, kedalaman 4 segmen) agar patuh pada batas `300` LOC dan `MAX_DIR_DEPTH = 4`.

## Konsekuensi

- Setiap mutasi POS yang mempengaruhi stok atau omzet harus memperbarui `daily_sales_rollups` dan `workspace_ai_policies.last_data_mutated_at` (atau flag KV) tanpa memanggil layanan LLM secara sinkron.
- Eksekusi Tier 2 di _Approval Queue_ wajib memvalidasi ulang RBAC (termasuk batas delegasi `manager`), status `kill_switch_active`, dan `catalog_version` sebelum melakukan `db.batch([...])`.
