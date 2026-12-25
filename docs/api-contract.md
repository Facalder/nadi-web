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

- `GET /api/v1/workspaces/current` (`workspace:read`): profil toko, termasuk `logoUrl`, `address`, `phone`, dan `receiptFooter` (semuanya `string | null`).
- `PATCH /api/v1/workspaces/current` (`workspace:manage`): menerima sebagian field `name`, `businessType`, `timezone`, `address` (maks 240), `phone` (maks 32), `receiptFooter` (maks 200), dan `logoAssetId` (`uuid | null`). String kosong disimpan sebagai `null`. `logoAssetId` harus aset milik toko aktif (`404`) dengan kategori `workspace_logo` (`400 INVALID_LOGO_ASSET`).
- `GET /api/v1/dashboard/today`: ringkasan hari ini menurut zona waktu toko, dipakai header dan halaman Hari Ini. `{ "businessDate": "YYYY-MM-DD", "revenueIdr": 0, "transactionCount": 0, "hasOpenShift": false, "pendingApprovalCount": 0 }`. Nilai `null` berarti pengguna tidak punya izinnya (`forecast:read`, `pos:shift`, `ai:read`).
- `GET /api/v1/forecast/rollups?days=30`: rekap per tanggal, satu baris per hari. `{ "businessDate", "unitsSold", "netRevenueIdr" }`.
- `GET /api/v1/notifications`: notifikasi sesuai izin pengguna, tanpa kategori yang dibisukan. `readAt` dan `unreadCount` dihitung per pengguna.
- `GET /api/v1/notifications/preferences` dan `PUT /api/v1/notifications/preferences`: `{ "mutedCategories": [] }`, disimpan per pengguna per toko.
- `POST /api/v1/auth/update-user`: hanya menerima `{ "name": string }` sepanjang 2 sampai 100 karakter.
