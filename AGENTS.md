# AGENTS.md

Aplikasi full-stack Next.js App Router (`16.x`) + Hono (`5.x`) yang berjalan di atas Cloudflare Workers (`@opennextjs/cloudflare` + Wrangler) dengan Cloudflare D1 (SQLite), Cloudflare KV, dan Vercel AI SDK (`ai`).

## Siklus Kerja Sesi & Decision Gate

1. **Orientasi Awal:** Baca file terbaru di `logs/checkpoints/` untuk mengetahui progres terakhir, blocker, dan langkah selanjutnya.
2. **Decision Gate:** Tentukan mode sebelum menyentuh kode:
   - **`Code-Only`** (`src/server/**`, `src/shared/**`, `src/lib/**`, `src/features/*/api/**`, `src/features/*/hooks/**`, `src/features/*/types.ts`, `tests/**`, `scripts/**`): ikuti `AGENTS.md`, `ponytail`, dan `security-audit`. Jangan memuat `docs/design-spec.md` atau `docs/antislop-ai.md`.
   - **`Code-for-Design`** (`src/app/**/*.css`, `layout.tsx`, `page.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `src/components/**`, `src/features/*/components/**`, `stories/**`, `.ladle/**`): baca `docs/design-spec.md` dan `docs/antislop-ai.md` bersama `AGENTS.md`, serta terapkan `shadcn`, `tailwind-design-system`, `design-taste-frontend`, `apple-design`, `antislop`, `ponytail`, dan `security-audit`.
   - **`Hybrid` (Fitur Full-Stack):** Kerjakan dari dalam ke luar (_inside-out_): selesaikan kontrak & data (`Code-Only`), lalu bangun antarmuka (`Code-for-Design`).
3. **Verifikasi Wajib:** Jalankan `bun run format:check && bun run lint && bun run typecheck && bun run check:rules && bun run test && bun run ui:build && bun run build`.
4. **Checkpoint & ADR:** Catat status akhir ke `logs/checkpoints/YYYY-MM-DD-<topik>.md` dan promosikan keputusan arsitektur permanen ke `docs/adr/`.

## Peta Skills Proyek

- **Wajib di semua mode:** `ponytail`, `security-audit`.
- **Wajib di mode `Code-for-Design`:** `shadcn`, `tailwind-design-system`, `design-taste-frontend`, `apple-design`, `antislop` suite, `modern-web-guidance`.
- **Dokumentasi:** `write-concisely`.

## Aturan Arsitektur & D1 (Ditegakkan Statis oleh `bun run check:rules`)

1. **Batas Ukuran & Kebersihan:** Maksimal `300` LOC per file; `0` komentar kode (`//`, `/* */`, `{/* */}`) di `src/`, `tests/`, `scripts/`, dan config `.ts`/`.mjs`; kedalaman `if` maksimal `4` per fungsi.
2. **Boundary Server & Env:** Baris ke-1 setiap file di `src/server/**` wajib `import 'server-only'`. Dilarang `'use server'`. Dilarang mengakses `process.env` di luar `src/server/env.ts`, `src/shared/env.ts`, dan `src/instrumentation.ts`.
3. **Aturan Cloudflare D1 & AI SDK:**
   - Dilarang `@neondatabase/serverless`, `drizzle-orm/pg-core`, atau `db.transaction(` di `src/server/**` — D1 memakai `sqlite-core` dan mutasi atomik multi-statement wajib memakai `db.batch([...])`.
   - Impor Vercel AI SDK (`ai`, `@ai-sdk/*`) hanya diizinkan di dalam `src/server/llm/**`.
4. **Layering Backend (`src/server/modules/<fitur>/`):** Wajib `Controller -> Service -> Repository + <fitur>.types.ts`. Controller dilarang menyentuh DB/LLM atau `c.req.json()` tanpa `zValidator`; Service dilarang mengimpor `hono` atau repository modul lain; `*.types.ts` murni tipe (selain `*Deps` & `Create*ControllerOptions`); dilarang `interface I*`.
5. **Layering Frontend (`src/features/<fitur>/`):** Wajib `types.ts -> api/ -> hooks/ -> components/`. `page.tsx` dan `layout.tsx` wajib RSC tanpa `'use client'`. Dilarang `@radix-ui/*`, `fetch()` liar, atau impor internal lintas fitur.
6. **Design & A11y AST:** Dilarang `<hr>`, `transition-all`, dan `...` ASCII (gunakan `…`). Kontrol form di `src/features/**` dan `src/components/layout/**` wajib memiliki `name`, `autoComplete`, dan `placeholder` berakhiran `…`. `<SelectItem>` di `<SelectContent>` wajib dibungkus `<SelectGroup>`. Ikon dekoratif `@phosphor-icons/react` wajib `aria-hidden="true"`.

## Perintah Harian & Hono CLI

- `bun run dev` menjalankan Next.js + OpenNext local Wrangler dev (hanya untuk inspeksi manual manusia).
- `bun run cf:types` menghasilkan tipe `CloudflareEnv` dari `wrangler.jsonc`.
- `npx hono request /api/v1/health src/server/api/app.ts` untuk menguji route Hono non-DB tanpa dev server.
