# Spesifikasi Desain (`nadi-web`)

## Identitas & Arah Visual

- **Bahasa Antarmuka:** Bahasa Indonesia yang lugas, operasional, dan bebas jargon pemasaran AI.
- **Permukaan:** 90–95% netral matte (`color.css`) agar fokus tetap berada pada status data dan aksi pengguna.
- **Warna Aksen Tunggal:** **Biru Tailwind** (`blue-600` pada mode terang `#2563eb` dengan teks putih rasio `5.17:1`; `blue-400` pada mode gelap `#60a5fa` dengan teks slate gelap rasio `> 7:1`), memenuhi standar WCAG AA (`>= 4.5:1` teks normal, `>= 3:1` teks besar & batas kontrol).
- **Tipografi:** `IBM Plex Sans` untuk UI/bacaan (tracking adaptif `-0.025em` pada display, `0em` pada body) dan `IBM Plex Mono` dengan `tabular-nums` untuk pengidentifikasi teknis serta metrik.
- **Ikonografi:** `@phosphor-icons/react` varian `duotone` (ukuran default `18px`), ikon dekoratif wajib `aria-hidden="true"`.
- **Primitif UI:** `@base-ui/react` (`shadcn` preset `base-nova`) tanpa `@radix-ui/*`, tanpa `<hr>`, dan tanpa `transition-all`.
- **Media & Gambar:** Wajib memakai komponen resmi `Image` dari `next/image` (dilarang `<img>` mentah), dengan `alt` deskriptif (`alt=""` untuk dekoratif) serta `width`/`height` atau `fill` + `sizes` untuk mencegah CLS.

## Breakpoint & Responsivitas

- Target viewport uji: `320px`, `390px`, `768px`, `1024px`, dan `1440px`.
- Zero horizontal overflow pada seluruh breakpoint; grid multi-kolom meruntuh bersih menjadi 1 kolom di mobile.
- Target sentuh minimum `44px` (`size="lg"` / padding memadai) dan focus indicator `2px solid var(--ring)` selalu terlihat di mode terang maupun gelap.
