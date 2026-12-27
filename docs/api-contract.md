# Kontrak API (`nadi-web`)

Seluruh endpoint berada di bawah prefix `/api/v1` melalui Hono app di `src/server/api/app.ts` dan dipasang di `src/app/api/[[...route]]/route.ts`.

## Format Envelope Respons

### Sukses

```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "uuid",
    "timestamp": "2026-12-22T03:00:00.000Z"
  }
}
```

### Gagal

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validasi input gagal",
    "issues": [{ "path": "field", "message": "Pesan kesalahan" }]
  },
  "meta": {
    "requestId": "uuid",
    "timestamp": "2026-12-22T03:00:00.000Z"
  }
}
```

## Endpoint Fase 0.1

- `GET /api/v1/health`: Mengembalikan status liveness layanan, probe binding `DB` (`ok | unconfigured | degraded`), probe `CacheStore` (`memory | cloudflare-kv`), dan snapshot konkurensi `LlmPool`.

## Endpoint Pengaturan

Semua rute di bawah butuh sesi. Rute toko memakai toko aktif di sesi, bukan ID dari klien.

- Jenis usaha (khusus makanan dan minuman): `coffee_shop`, `culinary`, `catering`, `bakery`, `beverage_snack`, `other_fnb`. `POST /api/v1/workspaces` dan `PATCH /api/v1/workspaces/current` wajib `businessTypeLabel` (2 sampai 40 huruf) untuk `other_fnb` (`422`); untuk jenis lain nilainya diabaikan dan disimpan `null`. `businessTypeLabel` ikut dikirim di daftar toko `GET /auth/me`, profil toko, dan Panel Platform.
- Pesanan baru di Kasir memakai `dine_in` atau `takeaway` (bawaan `takeaway`). `retail` tetap diterima dan dibaca untuk transaksi lama dan hasil impor.
- `GET /api/v1/workspaces/current` (`workspace:read`): profil toko, termasuk `logoUrl`, `address`, `phone`, dan `receiptFooter` (semuanya `string | null`).
- `PATCH /api/v1/workspaces/current` (`workspace:manage`): menerima sebagian field `name`, `businessType`, `timezone`, `address` (maks 240), `phone` (maks 32), `receiptFooter` (maks 200), `taxRateBps` dan `serviceRateBps` (0 sampai 3000, 100 = 1%), serta `logoAssetId` (`uuid | null`). String kosong disimpan sebagai `null`. `logoAssetId` harus aset milik toko aktif (`404`) dengan kategori `workspace_logo` (`400 INVALID_LOGO_ASSET`).
- `POST /api/v1/workspaces/current/deletion-code` (`workspace:manage`, email terverifikasi, khusus pemilik utama): mengirim kode 6 angka ke email pemilik. `{ "sentTo", "resendInSeconds": 60 }`. Berlaku 10 menit. Permintaan kedua dalam 60 detik dijawab `429`.
- `DELETE /api/v1/workspaces/current` (izin sama): body `{ "workspaceName", "code" }` (`422` bila kurang). Galat: `400 WORKSPACE_NAME_MISMATCH`, `400 INVALID_DELETION_CODE`, `400 DELETION_CODE_EXPIRED` (kedaluwarsa, sudah dipakai, atau 5 kali dicoba), `409 SHIFT_OPEN`. Berhasil: toko bisa dipulihkan 30 hari dan pemilik mendapat email.
- `GET /api/v1/workspaces/deleted`: toko milik pengguna yang masih bisa dipulihkan. `{ "id", "name", "businessType", "businessTypeLabel", "deletedAt", "restoreUntil" }[]`.
- `POST /api/v1/workspaces/:workspaceId/restore` (email terverifikasi, khusus pemilik): `404` untuk toko milik orang lain atau yang sudah lewat 30 hari; `403 WORKSPACE_LIMIT_REACHED` bila toko aktif sudah penuh. Bila `slug` sudah dipakai, toko mendapat `slug` baru.
- `GET /api/v1/trash/:trashId` (`trash:manage`): rincian satu data terhapus toko aktif, ditambah `deletedByName` dan `preview: { "kind": "image" | "pdf" | "table" | "fields", "fields": [{ "label", "value" }], "table": { "columns", "rows", "totalRows" } | null, "fileUrl": string | null }`. Isi tabel (20 baris pertama berkas impor) juga butuh `imports:manage`.
- `GET /api/v1/trash/:trashId/file` (`trash:manage`): gambar atau PDF yang sudah dihapus, tanpa disimpan di cache. Jenis lain dan data toko lain dijawab `404`.
- `GET /api/v1/dashboard/today`: ringkasan hari ini menurut zona waktu toko, dipakai header dan halaman Hari Ini. `{ "businessDate": "YYYY-MM-DD", "revenueIdr": 0, "transactionCount": 0, "hasOpenShift": false, "pendingApprovalCount": 0, "lowStockCount": 0 }`. Nilai `null` berarti pengguna tidak punya izinnya (`forecast:read`, `pos:shift`, `ai:read`, `products:read`). `lowStockCount` dihitung di server untuk seluruh menu/bahan aktif.
- `GET /api/v1/dashboard/insights` (`forecast:read`): data grafik Hari Ini. Query `days` (1 sampai 92, bawaan 7) atau `from`+`to` (`YYYY-MM-DD`, maks 92 hari), ditambah `category` dan `productId`. `{ "range": { "from", "to", "today" }, "daily": [{ "date", "revenueIdr", "units" }], "comparison": { "days", "currentIdr", "previousIdr", "currentUnits", "previousUnits" }, "topMenus": [{ "productId", "name", "units", "revenueIdr", "grossProfitIdr" }], "hourly": [{ "weekday", "hour", "transactions" }], "activeDays": [], "categories": [], "selectedMenu": null, "lastSevenDaysRevenueIdr", "hasAnySales" }`. `daily` memuat hari tanpa penjualan. `topMenus` tidak ikut `productId`; `lastSevenDaysRevenueIdr` tidak ikut filter apa pun. `productId` milik toko lain dijawab `404`.
- `GET /api/v1/pos/cashflow/summary` (`cashflow:read`): menerima `period` (`today`, `7d`, `30d`, `all`; bawaan `30d`) atau `from`+`to` (maks 366 hari). Rentang tanggal sendiri dijawab dengan `period: "custom"`.
- `GET /api/v1/pos/cashflow/breakdown` (`cashflow:read`): data grafik Uang, dengan `period` atau `from`+`to` yang sama seperti ringkasan, ditambah salah satu dari `category` atau `paymentMethod` (`422` bila keduanya). `{ "range", "granularity": "day" | "month", "flow": [{ "date", "inflowIdr", "outflowIdr" }], "expenseByCategory": [{ "category", "amountIdr" }], "salesByPaymentMethod": [{ "paymentMethod", "amountIdr", "transactions" }] }`. `period=all` mengirim `flow` 12 bulan terakhir; daftar peringkatnya tetap seluruh waktu.
- `GET /api/v1/forecast/plan` (`forecast:read`): rencana belanja 14 hari, dihitung saat diminta. `{ "today", "hasSalesData", "items": [{ "productId", "name", "unit", "stockQty", "runOutDate", "orderByDate", "suggestedQty", "openOrderQty", "leadTimeDays", "supplierId", "supplierName" }], "busyDays": [{ "date", "titles", "upliftPercent" }], "menus": [{ "productId", "name", "tomorrowUnits", "weekUnits" }] }`. `runOutDate`, `supplierId`, dan `supplierName` boleh `null`.
- `GET /api/v1/forecast/calendar` menyertakan libur nasional, cuti bersama, dan gajian bawaan (`workspaceId: null`). Baris bawaan hanya bisa dibaca (`PATCH` dan `DELETE` menjawab `404`); agenda toko berkategori sama di tanggal yang sama menggantikannya dalam perhitungan. `POST /forecast/calendar/seed-indonesia` sudah dihapus.
- `POST /api/v1/internal/cron`: hanya untuk penjadwal Worker. Header `Authorization: Bearer <CRON_SECRET>`, body `{ "cron": "0 18 * * *" }`. `404` bila `CRON_SECRET` belum diisi, `401` bila rahasianya salah.
- `GET /api/v1/notifications`: notifikasi sesuai izin pengguna, tanpa kategori yang dibisukan. `readAt` dan `unreadCount` dihitung per pengguna.
- `GET /api/v1/notifications/preferences` dan `PUT /api/v1/notifications/preferences`: `{ "mutedCategories": [] }`, disimpan per pengguna per toko.
- `POST /api/v1/auth/update-user`: hanya menerima `{ "name": string }` sepanjang 2 sampai 100 karakter.
- `GET /api/v1/auth/sessions`: perangkat milik akun yang sedang masuk. `{ "id", "userAgent", "ipAddress", "createdAt", "expiresAt", "lastActiveAt", "isCurrent", "isActiveNow" }`. Token sesi tidak pernah dikirim. `lastActiveAt` diperbarui paling sering sekali semenit; `isActiveNow` berarti aktif dalam 2 menit terakhir.
- `DELETE /api/v1/auth/sessions/:sessionId`: mengeluarkan satu perangkat lain. Perangkat ini sendiri dan milik akun lain dijawab `404 DEVICE_NOT_FOUND`.
- `POST /api/v1/auth/sessions/revoke-others`: mengeluarkan semua perangkat lain.
- `/api/v1/auth/list-sessions`, `/revoke-session`, `/revoke-sessions`, dan `/revoke-other-sessions` ditutup (`404`).

## Endpoint Asisten

Kewenangan asisten dijelaskan di `docs/adr/009-assistant-autonomy.md`.

- `GET /api/v1/hitl/proposals?status=&cursor=&limit=` (`ai:read`): saran dan keputusan. Memuat `proposedPayload`, `customerName` (`string | null`), `decidedBy`, `decidedAt`, dan `executedAt`. `status: "executed"` dengan `decidedBy: null` berarti dikerjakan otomatis. Saran pesan pelanggan hanya terlihat dengan `customers:read`.
- `POST /api/v1/hitl/proposals/:proposalId/decide` (`ai:approve_critical`): `{ "decision": "approve" | "reject", "decisionNote"?, "modifiedPayload"? }`. Saran yang sudah diputuskan ditolak (`409 PROPOSAL_ALREADY_DECIDED`). Rute `promote` dan `dismiss` sudah dihapus.
- `GET /api/v1/hitl/simulations` (`ai:read` dan `customers:read`): pesan pelanggan. `{ "id", "proposalId", "customerName", "whatsappUrl", "channel", "renderedMessage", "status", "createdAt" }`. `whatsappUrl` bernilai `null` bila nomornya tidak ada atau pelanggan ditandai jangan dihubungi.
- `POST /api/v1/hitl/simulations/:simulationId/open` (`ai:read` dan `customers:read`): mengubah status menjadi `opened` setelah pengguna membuka WhatsApp.
- `POST /api/v1/hitl/scan` (`ai:approve_draft`): bila model AI gagal, pemeriksaan tetap `completed` dengan `errorCode: "LLM_UNAVAILABLE"` dan memakai aturan biasa.
- `PATCH /api/v1/governance/policy` juga menerima `autoRestockEnabled`, `autoRestockMaxOrderIdr`, dan `autoRestockDailyMaxIdr`.
- `PATCH /api/v1/customers/:customerId` juga menerima `doNotContact`.
- `GET /api/v1/forecast/plan` menambah `unitCostIdr`, `dailyDemand`, dan `salesDays` pada tiap barang.
- Jadwal Worker: `30 * * * *` (pemeriksaan toko) dan `0 18 * * *` (pembersihan).

## Endpoint Katalog Menu

Semua rute memakai toko aktif di sesi. Data yang tidak lolos skema dijawab `422`.

- `GET /api/v1/catalog/categories` (`products:read`): kategori menurut urutan tampil. `{ "id", "name", "sortOrder", "productCount" }`.
- `POST /api/v1/catalog/categories` dan `PATCH /api/v1/catalog/categories/:categoryId` (`products:manage`): `{ "name": string }`. Nama yang sama tanpa membedakan huruf besar dan kecil ditolak (`409 CATEGORY_NAME_CONFLICT`). Ubah nama ikut memperbarui semua barangnya.
- `DELETE /api/v1/catalog/categories/:categoryId` (`products:manage`): barang pindah ke `Umum`, kategori masuk Tempat Sampah. `Umum` tidak bisa diubah atau dihapus (`DEFAULT_CATEGORY_LOCKED`).
- `PUT /api/v1/catalog/categories/order` (`products:manage`): `{ "categoryIds": uuid[] }` berisi semua kategori. Daftar yang sudah usang ditolak (`CATEGORY_ORDER_STALE`).
- `GET /api/v1/catalog/option-groups` (`products:read`); `POST`, `PUT /:groupId`, dan `DELETE /:groupId` (`products:manage`): `{ "name", "minSelect", "maxSelect", "options": [{ "id"?, "name", "priceDeltaIdr", "ingredientId", "ingredientQty", "isActive" }] }`, maksimal 30 pilihan.
- Barang menerima `ingredients` (maksimal 30), `optionGroupIds` (maksimal 20), dan `maxStockThreshold`. Respons memuat `availableQty`: untuk menu beresep, jumlah porsi yang bisa dibuat dari stok bahan; selain itu sama dengan `stockQty`.
- `imageUrl` hanya boleh dipakai satu barang aktif per toko (`409 PRODUCT_IMAGE_CONFLICT`). Memulihkan barang dari Tempat Sampah ditolak jika fotonya sudah dipakai barang lain.
- `costPriceIdr` dan `unitCostIdr` bernilai `null` untuk pengguna tanpa `products:manage`.
- `GET /api/v1/catalog/products?cursor=&limit=&q=&category=&itemType=&activeOnly=&lowStockOnly=` (`products:read`): daftar menu & bahan berpaginasi kursor. `lowStockOnly=true` menyaring seluruh item aktif dengan `availableQty <= minStockThreshold` langsung di server.
- `DELETE /api/v1/catalog/products/:productId`: bahan yang masih dipakai resep atau pilihan menu ditolak (`409 INGREDIENT_IN_USE`).
- `GET /api/v1/catalog/products/:productId/stock-movements?cursor=&limit=` (`products:manage`): `{ "id", "movementType", "qtyDelta", "qtyAfter", "note", "actorName", "createdAt" }`, terbaru lebih dulu.
- `POST /api/v1/catalog/products/:productId/stock-adjust`: `reason` (maks 240) disimpan sebagai `note` di riwayat stok. Pengurangan yang melebihi sisa ditolak (`409 INSUFFICIENT_STOCK`); stok yang sudah minus tetap bisa ditambah.

## Endpoint Kasir

- `GET /api/v1/pos/config` (`pos:transact`): `{ "taxRateBps", "serviceRateBps" }`.
- Checkout menerima `tableLabel` (maks 20, hanya disimpan untuk `dine_in`). Tiap item menerima `optionIds` (`uuid[]`) dan `note` (maks 120). Harga, modal, dan stok dihitung server. Pilihan yang tidak terpasang, tidak aktif, atau melanggar batas minimal dan maksimal ditolak (`400 MENU_OPTION_INVALID`). Bahan baku ditolak (`400`).
- `POST /api/v1/pos/checkout/check` (`pos:transact`): `{ "items" }` sama seperti checkout. Menjawab `{ "shortages": [{ "productId", "name", "unit", "available", "needed", "menuIds" }] }` tanpa mengubah data. `productId` adalah menu atau bahan yang kurang; `menuIds` menu di keranjang yang memakainya.
- Checkout yang melebihi stok menu, bahan resep, atau bahan pilihan ditolak (`409 INSUFFICIENT_STOCK`), termasuk saat dua transaksi berebut porsi terakhir.
- Transaksi memuat `tableLabel`, `serviceIdr`, dan `taxIdr`. Tiap item memuat `options` (`{ "groupName", "name", "priceDeltaIdr" }`, salinan saat transaksi) dan `note`.
- Rumus total ada di `src/shared/pos-totals.ts`. Omzet dan rekap harian tidak memuat pajak dan biaya layanan.
