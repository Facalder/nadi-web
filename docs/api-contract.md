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
