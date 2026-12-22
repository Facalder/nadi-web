# Kebijakan Keamanan

## Pelaporan Kerentanan

Jangan membuka issue publik untuk kerentanan keamanan, kebocoran kredensial, atau bypass otorisasi. Laporkan secara privat kepada pengelola repositori dengan detail reproduksi minimal dan dampak trust-boundary.

## Standar Keamanan Proyek

- Seluruh rahasia runtime di produksi wajib disimpan lewat `wrangler secret put` dan di lokal lewat `.dev.vars` (gitignored).
- Jangan pernah menaruh rahasia pada variabel `NEXT_PUBLIC_*`.
- Seluruh payload mutasi API wajib melewati `bodyLimit`, `csrfProtectionMiddleware`, `rateLimitMiddleware`, dan validasi Zod (`zValidator`).
- Logging Pino wajib melakukan redaction atas header autentikasi, cookie, token API, dan kredensial.
