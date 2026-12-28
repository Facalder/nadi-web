# AGENTS.md

Aplikasi full-stack Next.js App Router (`16.x`) + Hono (`5.x`) yang berjalan di atas Cloudflare Workers (`@opennextjs/cloudflare` + Wrangler) dengan Cloudflare D1 (SQLite), Cloudflare KV, Cloudflare R2, dan Vercel AI SDK (`ai`).

## Siklus Kerja Sesi & Decision Gate

1. **Orientasi Awal:** Baca file terbaru di `logs/checkpoints/` untuk mengetahui progres terakhir, blocker, dan langkah selanjutnya.
2. **Decision Gate:** Tentukan mode sebelum menyentuh kode:
   - **`Code-Only`** (`src/server/**`, `src/shared/**`, `src/lib/**`, `src/features/*/api/**`, `src/features/*/hooks/**`, `src/features/*/types.ts`, `tests/**`, `scripts/**`): ikuti `AGENTS.md`, `ponytail`, `security-audit`, `docs/backend-architecture.md`, dan `docs/error-handling-and-nfr.md`. Jangan memuat `docs/design-spec.md`, `docs/antislop-ai.md`, atau `docs/ux-guidelines.md`.
   - **`Code-for-Design`** (`src/app/**/*.css`, `layout.tsx`, `page.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `src/components/**`, `src/features/*/components/**`, `stories/**`, `.ladle/**`): baca `docs/design-spec.md`, `docs/antislop-ai.md`, `docs/ux-guidelines.md`, dan `docs/frontend-standards.md` bersama `AGENTS.md`.
   - **`Hybrid` (Fitur Full-Stack):** Kerjakan dari dalam ke luar (_inside-out_): selesaikan kontrak, skema, & data (`Code-Only`), lalu bangun antarmuka (`Code-for-Design`).
3. **Verifikasi Wajib:** Jalankan `bun run format:check && bun run lint && bun run typecheck && bun run check:rules && bun run test && bun run ui:build && bun run build`.
4. **Checkpoint & ADR:** Catat status akhir ke `logs/checkpoints/YYYY-MM-DD-<topik>.md` dan promosikan keputusan arsitektur permanen ke `docs/adr/`.

## Peta Skills Proyek

- **Generate & Refactor Kode (Semua Mode):** `ponytail` (default `full`) — reuse helper yang ada, hindari abstraksi spekulatif, dan tetap patuh pada aturan `zero-comments` proyek (catatan penyederhanaan ditulis di `logs/checkpoints/` atau deskripsi PR, bukan di kode).
- **Analisis Keamanan & Trust Boundary (Semua Mode):** `security-audit` (mode _Guidance_ untuk meninjau RBAC, input Zod, anti-IDOR, cache scope, CSRF, R2, dan sanitasi error).
- **Analisis UI Klien (`Code-for-Design`):**
  1. `design-taste-frontend`: menentukan struktur layout, hierarki visual, dan pencegahan AI slop bersama `docs/design-spec.md` dan `docs/antislop-ai.md`.
  2. `modern-web-guidance`: wajib dijalankan (`search` + `retrieve`) untuk aksesibilitas, semantik HTML/CSS modern, form/autofill, dialog/popover, dan Core Web Vitals.
  3. `apple-design`: merancang respons instan pointer-down, transisi interruptible, konsistensi spasial, dan `prefers-reduced-motion`.
  4. `shadcn` & `tailwind-design-system`: primitif `@base-ui/react` dan token Tailwind CSS v4.
- **Dokumentasi:** `write-concisely`.

## Aturan Arsitektur & D1 (Ditegakkan Statis oleh `bun run check:rules`, `oxlint`, dan `lefthook`)

1. **Batas Ukuran, Kedalaman & Kebersihan:** Maksimal `300` LOC per file; maksimal `120` LOC per fungsi; `0` komentar kode (`//`, `/* */`, `{/* */}`) di `src/`, `tests/`, `scripts/`, dan config `.ts`/`.mjs`; kedalaman `if` maksimal `4`; kedalaman direktori maksimal `4` segmen (kecuali `src/app/`); penamaan file `kebab-case`; dilarang `empty catch` (`no-empty`) dan `window.alert`/`confirm`/`prompt` (`no-alert`).
2. **Boundary Server & Env:** Baris ke-1 setiap file di `src/server/**` wajib `import 'server-only'`. Dilarang `'use server'`. Dilarang mengakses `process.env` di luar `src/server/env.ts`, `src/shared/env.ts`, dan `src/instrumentation.ts`.
3. **Aturan Cloudflare D1, Soft-Delete & AI/HITL:**
   - Dilarang `@neondatabase/serverless`, `drizzle-orm/pg-core`, atau `db.transaction(` di `src/server/**` — D1 memakai `sqlite-core` dan mutasi atomik multi-statement wajib memakai `db.batch([...])`. Migrasi D1 bersifat aditif (biarkan kolom/tabel lama pasif, hindari `DROP` destruktif saat fitur masih aktif).
   - Soft-delete wajib memperbarui `deleted_at` di tabel asal sekaligus mencatat entri ke tabel `trash` dalam satu `db.batch([...])`, didukung partial index `WHERE deleted_at IS NULL`. Dilarang `db.delete()` langsung di repository bisnis (di luar `trash`/ephemeral auth tables).
   - Impor Vercel AI SDK (`ai`, `@ai-sdk/*`) hanya diizinkan di dalam `src/server/llm/**`. Semua masukan teks/CSV ke LLM wajib melewati redaksi PII (`redactFreeTextPii`), guardrail finansial/satuan/urutan/keyakinan wajib dihitung deterministik oleh kode (bukan dipercaya dari output LLM), dan efek samping pasca-commit D1 dilarang menggagalkan respons sukses.
4. **Layering Backend (`src/server/modules/<fitur>/`):** Wajib `Controller -> Service -> Repository + <fitur>.types.ts` (berlaku juga untuk file pecahan `<fitur>-*.{controller,service,repository,types}.ts`). Controller dilarang menyentuh DB/Cache/Storage/LLM, `c.req.json()` mentah, atau `zValidator` tanpa `zodValidationHook`; Service dilarang mengimpor `hono` atau repository modul lain; Repository dilarang mengimpor `@/server/cache`; Controller/Service wajib melempar subclass `AppError`; `*.types.ts` murni tipe; dilarang `interface I*`.
5. **Layering Frontend (`src/features/<fitur>/`):** Wajib `types.ts -> api/ -> hooks/ -> components/`. `page.tsx` dan `layout.tsx` wajib RSC tanpa `'use client'`. Dilarang `@radix-ui/*`, `hono/client`, `fetch()` liar, atau impor internal lintas fitur. Mutasi dilarang memblokir umpan balik UI dengan `await invalidateQueries` (perbarui cache langsung via `setQueryData` atau invalidasi di latar), dilarang me-mount dua subtree stateful desktop+mobile bersamaan, dan setiap form baru/integrasi wajib memakai **TanStack Form (`@tanstack/react-form`) + Zod (`zod`)** dengan kunci draf ber-scope `workspaceId + entityId` (lihat `docs/frontend-standards.md`).
6. **Design, Anti-Crowded & A11y AST:** Dilarang `<hr>`, `<img>` (wajib `Image` resmi dari `next/image`), `dangerouslySetInnerHTML` (di luar `src/components/ui/**`), `transition-all`, dan `...` ASCII (gunakan `…`). Kontrol form di `src/features/**` dan `src/components/layout/**` wajib memiliki `name`, `autoComplete`, dan `placeholder` berakhiran `…`. `<SelectItem>` di `<SelectContent>` wajib dibungkus `<SelectGroup>`. Ikon dekoratif `@phosphor-icons/react` di `src/features/**`, `src/components/layout/**`, dan `src/app/**` wajib `aria-hidden="true"` (atau `aria-label`). `Button` dan `InputGroupButton` di ketiga lokasi itu dilarang memakai ukuran `xs`/`icon-xs`, dan ukuran `icon*` wajib memiliki `aria-label` atau `aria-labelledby`. **Anti-Crowded (Semua Halaman & Komponen):** dilarang menumpuk banyak `<Badge>` di atas judul atau menumpuk beberapa `<Alert>` dalam satu seksi; tampilkan judul/nilai utama dulu, gabungkan metadata pendukung dalam 1 baris `·`, batasi maksimal 1 status pill per kartu/baris, gunakan warna primer solid `#0043FE` khusus CTA & counter aktif, sertakan ikon/mini-meter/chart intuitif bila membantu pemindaian, dan jaga sudut konsentris `R_inner = R_outer - padding` (lihat `docs/ux-guidelines.md` §4.1 & `docs/design-spec.md`).
7. **Komponen shadcn:** Di luar `src/components/ui/**` dan `src/server/mail/**`, dilarang elemen asli `button`, `input`, `textarea`, `select`, `label`, `fieldset`, `legend`, `table`, `dialog`, `progress`, dan permukaan kartu buatan sendiri; pakai komponen `src/components/ui/` yang sudah ada (tabel pemetaan di `docs/frontend-standards.md` §6).
8. **Keamanan Artefak Git:** Dilarang meng-commit hasil kompilasi, coverage, report Playwright, dump SQLite, atau file rahasia (dijaga `.gitignore`, `scripts/check-staged-artifacts.ts` di `lefthook.yml`, dan `ci.yml`).

## Referensi Teknis & Perintah Harian

- Arsitektur Backend, Caching, Drizzle D1, Soft-Delete & RBAC: `docs/backend-architecture.md`
- Standar Frontend, Fetch Client, Media/R2 & Notification System: `docs/frontend-standards.md`
- Panduan UX, Alur Kritis & Checklist Review: `docs/ux-guidelines.md`
- Kontrak Error & Standar NFR (`ponytail`): `docs/error-handling-and-nfr.md`
- Strategi Pengujian & Higienitas Artefak: `docs/testing-strategy.md`
- `bun run dev` | `bun run cf:types` | `npx hono request /api/v1/health src/server/api/app.ts`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
