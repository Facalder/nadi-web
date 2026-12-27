# ADR 015: Denyut Tunggal `/api/v1/pulse` dan Koordinasi Multi-Tab `BroadcastChannel`

## Status

Diterima

## Konteks

Sebelumnya, setiap tab dashboard menjalankan tiga poller independen secara paralel:

- `GET /api/v1/notifications/pulse` setiap `10` detik (`60` detik saat tab tersembunyi).
- `GET /api/v1/pos/kitchen/pulse` setiap `10` detik (juga aktif di luar halaman Dapur melalui alarm dapur) ditambah fallback `60` detik pada tiga feed dapur.
- `GET /api/v1/auth/me` setiap `15` detik pada `AuthGuard`.

Gabungan ketiganya menghasilkan ~18 permintaan/menit per tab bahkan saat layar diam (~10.800 permintaan per tab per 10 jam), yang menguras kuota Workers gratis dan membebani D1/KV.

## Keputusan

1. **Endpoint tunggal `GET /api/v1/pulse` (`src/server/modules/pulse/`):**
   - Dilindungi `requireAuth()` (bukan `requireWorkspaceAccess()`) agar status pencabutan toko atau sesi tetap terdeteksi.
   - Mengembalikan `auth` (termasuk `permissionsFingerprint` deterministik FNV-1a), `notifications`, dan `kitchen` (hanya bila toko aktif dan pengguna memiliki izin `pos:kitchen`), dieksekusi paralel via `Promise.all`.
   - Endpoint lama (`/notifications/pulse` dan `/pos/kitchen/pulse`) tetap dipertahankan sementara untuk kompatibilitas tes integrasi.
2. **Jeda adaptif (`resolvePulseIntervalMs`):**
   - `10` detik di halaman operasional (`/kasir`, `/dapur`) atau di halaman lain bagi pengguna dengan izin `pos:kitchen` dan suara alarm dapur aktif (`6` req/menit).
   - `30` detik untuk halaman biasa lainnya (`2` req/menit).
   - `60` detik saat tab tersembunyi agar notifikasi tetap masuk (`1` req/menit).
3. **Leader election multi-tab (`src/lib/pulse-channel.ts`):**
   - Menggunakan `BroadcastChannel` ber-scope toko (`nadi:pulse:<workspaceId>`) sehingga beberapa tab dari toko yang sama hanya mengirim satu rangkaian polling.
   - Tab dengan jeda lebih cepat (mis. Kasir/Dapur aktif `10` detik) mengambil alih kepemimpinan dari tab lebih lambat.
   - Pemimpin menyiarkan `pulse_data` dan `pulse_auth_error` ke seluruh tab pengikut serta melepas kepemimpinan saat unmount.
4. **Pencabutan sesi & fallback:**
   - Respons `401`, `USER_BANNED`, atau `PASSWORD_CHANGE_REQUIRED` dari `/api/v1/pulse` memicu invalidasi `['auth']` di tab pemimpin dan pengikut sehingga `AuthGuard` segera mengeluarkan pengguna.
   - Halaman di luar `DashboardShell` (`/persiapan`, `/ganti-kata-sandi`) tetap memantau `/auth/me` tiap `15` detik.

## Konsekuensi

- Lalu lintas polling turun dari ~18 req/menit per tab menjadi maksimal `6` req/menit (operasional) dan `2` req/menit (biasa) untuk seluruh tab yang terbuka pada toko yang sama.
- Pembaruan antrean dapur dan notifikasi tetap muncul paling lama `10` detik pada halaman operasional; feed dapur penuh hanya diambil ulang saat `kitchen.marker` berubah atau terjadi sinkronisasi mutasi lintas tab.
