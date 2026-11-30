# Implementation Roadmap — OPERASIONAL KERMA

## Fase 1 — Foundation
- Setup monorepo (`backend/` + `frontend/`), TypeScript, Prisma ORM, PostgreSQL 17.
- Skema database lengkap (25 tabel UUID) dan seed data awal.
- Autentikasi JWT + Refresh Token + RBAC (`ADMIN`, `STAF`, `KABID`).
- Layout utama (Sidebar, Topbar, Breadcrumb, Toast, Confirm Dialog) & Master Data CRUD.

## Fase 2 — Activity Planning & Calendar
- CRUD Rencana Kegiatan lengkap dengan klasifikasi 4 dimensi, lokasi terpisah dari counterpart, single/date range, personel internal & eksternal + PIC.
- Upload multi-file dokumen persiapan dengan preview & download privat.
- Integrasi FullCalendar (Month, Week, Day, List, Agenda), filter lengkap, drag-and-drop reschedule, dan Schedule Conflict Detection.

## Fase 3 — Activity History & Reporting Workflow
- Modul History terhubung langsung ke Activity Planning (tanpa duplikasi data kegiatan).
- Pengisian hasil pelaksanaan, upload multi-file dokumen laporan, dan galeri dokumentasi foto.
- Alur review Kabid (Ajukan -> Review -> Setujui / Kembalikan Revisi) + Timeline kronologis.
- Auto-generate Laporan Kegiatan PDF & DOCX.

## Fase 4 — Arsip Laporan Informasi Counterpart
- Repository arsip terpisah dengan pencarian, filter multi-kriteria, tagging, version history dokumen, dan relasi ke kegiatan terkait.

## Fase 5 — Advanced Monitoring, Reports & Security
- Dashboard monitoring real-time (7 KPI aktual, 6 grafik Recharts, panel Attention Required).
- 9 jenis rekapitulasi laporan dengan export Excel (`.xlsx`) dan PDF (`.pdf`).
- Audit Log komprehensif, Notifikasi operasional, dan Pengaturan Sistem.
