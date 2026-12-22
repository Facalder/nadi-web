## Ringkasan Perubahan

<!-- Jelaskan secara singkat apa yang diubah, mengapa, dan penyederhanaan ponytail yang dipilih. -->

## Mode Kerja & Checklist Wajib

- [ ] Mode kerja (`Code-Only` / `Code-for-Design` / `Hybrid`) dan peta skills di `AGENTS.md` sudah diikuti.
- [ ] Analisis keamanan (`security-audit`) telah dilakukan pada perubahan trust boundary, RBAC, input, cache, dan storage.
- [ ] Untuk perubahan UI: layout (`design-taste-frontend`), a11y/platform (`modern-web-guidance`), dan interaksi (`apple-design`) sudah diverifikasi.
- [ ] Query D1 memakai projection eksplisit, partial index (`WHERE deleted_at IS NULL`), dan soft-delete masuk ke `trash` via `db.batch()`.
- [ ] Tidak ada artefak build, laporan test, dump SQLite, atau rahasia yang ikut ter-commit.
- [ ] `bun run format:check && bun run lint && bun run typecheck && bun run check:rules` lulus.
- [ ] `bun run test && bun run ui:build && bun run build` lulus.
- [ ] Checkpoint di `logs/checkpoints/` sudah diperbarui.
