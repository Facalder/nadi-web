# ADR 004: Custom Roles Per Workspace dan Direct Employee Provisioning (Mode B)

## Status

Diterima

## Konteks

Pemilik UMKM (`owner`) perlu mengelola karyawan, membuat _role_ kustom per toko, dan menyesuaikan _permission_ secara granular tanpa terkunci pada 4 enum statis (`owner | manager | cashier | staff`). Pada saat yang sama, alur undangan berbasis tautan email (`workspace_invitations`) menambah kompleksitas implementasi dan tidak praktis bagi staf/kasir yang belum tentu memakai kotak masuk email pribadi saat onboarding.

## Keputusan

1. **Tabel `workspace_roles` per Tenant:** Setiap workspace memiliki daftar role di `workspace_roles` (memuat 4 preset sistem yang di-seed saat workspace dibuat ditambah custom role buatan owner). Permission disimpan dalam `permissions_json` (divalidasi terhadap katalog statis `src/shared/permissions.ts`) dan dilengkapi `max_po_amount_idr` / `max_discount_percent` nullable sebagai batas delegasi persetujuan AI/PO per role.
2. **Relasi `workspace_members.role_id` + Override Granular:** `workspace_members` merujuk langsung ke `workspace_roles.id` (`onDelete: 'restrict'`) sehingga role yang masih dipakai anggota aktif tidak dapat dihapus, sementara `extra_permissions_json` mendukung override per individu (`{ grant, revoke }`).
3. **Provisioning Karyawan Mode B (Direct Provisioning):** Owner menambahkan akun karyawan langsung (`user` + `account` + `workspace_members` + `audit_logs` dalam 1x `db.batch()`), tanpa tabel undangan email. Tabel `user` diperluas dengan `must_change_password` dan `provisioned_by`.
4. **Verifikasi Email Wajib untuk Owner:** Pendaftaran mandiri dan otoritas owner tetap mewajibkan `email_verified = true` sebelum dapat mengakses workspace, membuat role, atau melakukan provisioning karyawan.

## Konsekuensi

- Pembuatan workspace dan penambahan karyawan wajib memakai `db.batch([...])` agar role awal, keanggotaan, dan log audit selalu atomik di D1.
- Otorisasi di dalam workspace mutlak dibaca dari `workspace_members` + `workspace_roles` pada `active_workspace_id`, bukan dari `user.role` global.
- Saat custom role tidak menetapkan batas finansial eksplisit, HITL Service memakai batas aman `workspace_ai_policies.manager_max_*` (untuk non-owner).
