# Panduan Kontribusi

## Branching

- `main`: branch produksi.
- `staging`: branch pra-rilis.
- `dev`: branch integrasi pengembangan.
- Buat branch kerja dari `dev` dengan format `kebab-case`: `feat/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*`.

## Format Commit

Gunakan Conventional Commits berbahasa Indonesia dengan subjek huruf kecil, maksimal 100 karakter, tanpa tanda titik di akhir:

- `feat: tambah endpoint ringkasan kesehatan layanan`
- `fix: tangani timeout gateway ai pada rute analisis`
- `chore: perbarui konfigurasi wrangler d1 dan kv`

## Gate Sebelum PR

1. `bun run format:check`
2. `bun run lint`
3. `bun run typecheck`
4. `bun run check:rules`
5. `bun run test`
6. `bun run ui:build && bun run build`
