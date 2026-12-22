# ADR 002: Layering Backend dan Semantik Transaksi `db.batch()` pada Cloudflare D1

## Status

Diterima

## Konteks

Cloudflare D1 dibangun di atas SQLite serverless dan tidak mendukung statement transaksi interaktif (`BEGIN` / `COMMIT` / `SAVEPOINT`) maupun `drizzle-orm` `db.transaction()`.

## Keputusan

1. Setiap modul backend di `src/server/modules/<fitur>/` wajib mengikuti pola:
   `<fitur>.types.ts -> <fitur>.repository.ts -> <fitur>.service.ts -> <fitur>.controller.ts`.
2. Seluruh mutasi atomik multi-statement pada D1 wajib memakai `db.batch([...])` atau pembaruan kondisional atomik (`UPDATE ... WHERE ... RETURNING`).
3. `scripts/check-code-rules.ts` memblokir impor `drizzle-orm/pg-core`, `@neondatabase/serverless`, dan pemanggilan `.transaction(` di `src/server/**`.
4. `toAppError()` memetakan error SQLite (`SQLITE_CONSTRAINT_UNIQUE` -> `409`, `SQLITE_CONSTRAINT_FOREIGNKEY`/`CHECK`/`NOTNULL` -> `400`, `SQLITE_BUSY` -> `503`).
