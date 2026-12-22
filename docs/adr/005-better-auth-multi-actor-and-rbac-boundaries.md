# ADR 005: Autentikasi Multi-Aktor Better Auth, Penyederhanaan Role Platform, dan Batas RBAC Runtime

## Status

Diterima

## Konteks

Setelah ADR 004 memindahkan otorisasi level toko ke `workspace_members` + `workspace_roles`, nilai `'manager'`, `'cashier'`, dan `'staff'` di `USER_ROLES` menjadi redundan. Pada saat yang sama, implementasi `better-auth` di Cloudflare Workers (`workerd`) dan D1 harus menyatukan tiga jalur aktor (`owner`, karyawan Mode B, dan `super_admin`) tanpa memicu batas CPU time hashing, inkonsistensi transaksi D1, atau celah verifikasi email dan eskalasi hak akses.

## Keputusan

1. **Pemisahan Role Platform (`USER_ROLES = ['super_admin', 'user']`) vs Role Workspace:** `user.role` dibatasi hanya untuk membedakan akun platform `super_admin` dan pengguna UMKM `user` (default `'user'` melalui migrasi `0002`), sedangkan otoritas operasional toko tetap dibaca dari `workspace_members` + `workspace_roles` pada `session.active_workspace_id`.
2. **Instansiasi Better Auth Minimal Per-Request & Password Hashing `node:crypto`:** `createBetterAuth({ bindings })` menggunakan `better-auth/minimal` dengan `drizzleAdapter(..., { provider: 'sqlite', transaction: false })`, `advanced.database.generateId = 'uuid'`, serta helper terpusat `scrypt` (`node:crypto`) yang dipakai bersama oleh Better Auth, provisioning karyawan Mode B, dan seeder `super_admin`.
3. **Verifikasi Email Selektif untuk Owner vs Karyawan Mode B:** `requireEmailVerification` global dimatikan agar karyawan Mode B (`provisionedBy !== null`) dapat langsung masuk ke POS dengan `mustChangePassword = true`. Hook `session.create.before` menolak akun pendaftar mandiri (`provisionedBy === null`) yang belum terverifikasi, sementara `POST /workspaces` selalu mewajibkan `emailVerified = true`.
4. **Tanpa Endpoint Plugin `admin` Better Auth:** Aksi platform `super_admin` tidak memakai `/api/v1/auth/admin/*` dan seluruh rute operasional memverifikasi sesi terhadap `deletedAt`, `banned`, `mustChangePassword`, status workspace aktif, serta cache RBAC KV berversi (`rbac:<workspaceId>`).

## Konsekuensi

- Setiap mutasi `workspace`, `workspace_roles`, atau `workspace_members` wajib menginvalidasi namespace cache `rbac:<workspaceId>` di `CACHE_KV` dan menonaktifkan sesi terkait di D1.
- Karyawan Mode B tidak dapat mengakses endpoint operasional sebelum menyelesaikan `POST /api/v1/auth/first-password`, dan tidak dapat membuat workspace sendiri sebelum memverifikasi email.
