# Nadi Web

Aplikasi web full-stack **Next.js App Router (`16.x`)** + **Hono (`5.x`)** yang berjalan di atas **Cloudflare Workers** (`@opennextjs/cloudflare` + Wrangler) dengan **Cloudflare D1** (SQLite), **Cloudflare KV**, **Cloudflare R2**, dan **Vercel AI SDK**.

## Prasyarat

- **Bun** `>= 1.2`
- **Wrangler CLI** (sudah terpasang sebagai devDependency)

## Setup Lokal

1. Salin berkas environment contoh:
   - `cp .env.example .env`
   - `cp .dev.vars.example .dev.vars`
2. Pasang dependensi dan git hooks:
   - `bun install`
   - `bun run prepare`
3. Hasilkan tipe runtime Cloudflare dan jalankan pemeriksaan penuh:
   - `bun run cf:types`
   - `bun run format:check && bun run lint && bun run typecheck && bun run check:rules && bun run test`
4. Jalankan server pengembangan lokal:
   - `bun run dev` (Next.js dev) atau `bun run cf:preview` (build & preview di Wrangler lokal)

## Struktur Dokumentasi

- [AGENTS.md](AGENTS.md) — Aturan kerja agen, Decision Gate, peta skills, dan ringkasan static checks.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Konvensi branching, commitlint Bahasa Indonesia, dan gate PR.
- [SECURITY.md](SECURITY.md) — Kebijakan pelaporan kerentanan dan standar keamanan runtime.
- [docs/backend-architecture.md](docs/backend-architecture.md) — Layering backend, caching modul, Drizzle D1, partial index, soft-delete ke `trash`, RBAC, dan keamanan modul.
- [docs/frontend-standards.md](docs/frontend-standards.md) — Optimasi fetch klien, media (`next/image` & R2), sistem notifikasi, dan orkestrasi skill UI.
- [docs/error-handling-and-nfr.md](docs/error-handling-and-nfr.md) — Kontrak error end-to-end serta standar `ponytail` & NFR.
- [docs/testing-strategy.md](docs/testing-strategy.md) — Piramida pengujian dan higienitas artefak test/kompilasi.
