# ADR 013: Panel Chatbot 3-Kolom, Tombol FAB, Template Peran, dan Alur Kerja Otomatis

## Status

Diterima (2026-12-26).

## Konteks

Pemilik usaha, manajer, kasir, dan staf membutuhkan asisten interaktif untuk menanyakan kondisi toko, menyiapkan pembaruan data, dan membuat alur kerja otomatis tanpa harus berpindah halaman atau bingung menyusun prompt teknis.

## Keputusan

1. **Layout 3 Panel Responsif + FAB (`DashboardShell`):**
   - Di desktop lebar (`>= 1280px`), `DashboardShell` membagi layar menjadi 3 panel (`Sidebar` + `ResizablePanelGroup` untuk konten utama dan `ChatPanel` kanan) yang dibuka/ditutup lewat tombol FAB (`ChatFab`).
   - Di tablet dan mobile (`< 1280px`), panel asisten tampil sebagai `Sheet` (`side="right"`) agar tabel dan form tidak terjepit.
2. **Komposisi Primitif `shadcn` (`base-maia`):**
   - Seluruh UI chat memakai primitif `MessageScroller`, `Message`, `Bubble`, `Marker`, `Trace`, `InputGroup`, `Alert`, `Tabs`, dan `Switch` yang sudah terpasang sehingga gaya visual seragam dengan seluruh aplikasi.
   - Empty state menyediakan tombol template siap klik per peran (`getTemplatesForPermissions`) dan tindak lanjut 1 klik untuk pengguna non-teknis.
3. **Skema D1 (`0017_assistant_chat_and_workflows.sql`) & Batas Keamanan:**
   - Menambah `ai_chat_threads`, `ai_chat_messages`, dan `ai_workflows` dengan soft-delete ke `trash` (`ai_workflow`) dan isolasi `workspace_id + user_id` untuk obrolan (anti-IDOR).
   - Konteks chat disaring berdasarkan `effectivePermissions` aktor; seluruh aksi ubah data tetap melalui proposal HITL (`POST /hitl/proposals/:id/decide`) agar tunduk pada ADR 009.
