# Database Entity Relationship Diagram (ERD) — OPERASIONAL KERMA

Seluruh tabel menggunakan primary key **UUID**, timestamp audit (`created_at`, `updated_at`), dan pelacakan aktor (`created_by_id`, `updated_by_id`) serta soft delete (`deleted_at`) pada entitas utama.

```mermaid
erDiagram
    roles ||--o{ users : "assigned_to"
    roles ||--o{ role_permissions : "has"
    permissions ||--o{ role_permissions : "granted_in"

    activity_types ||--o{ activities : "categorizes"
    countries ||--o{ locations : "contains"
    countries ||--o{ counterparts : "origin_of"
    countries ||--o{ activities : "location_country"
    countries ||--o{ counterpart_archives : "country_of"
    locations ||--o{ venues : "hosts"
    venues ||--o{ activities : "held_at"

    activities ||--o{ activity_personnel : "involves"
    personnel ||--o{ activity_personnel : "participates"
    activities ||--o{ activity_counterparts : "engages"
    counterparts ||--o{ activity_counterparts : "engaged_in"

    activities ||--o{ activity_documents : "prep_docs"
    activities ||--o| activity_reports : "has_report"
    activity_reports ||--o{ activity_report_documents : "report_files"
    activities ||--o{ activity_documentation : "photos"
    activities ||--o{ activity_reviews : "reviewed_in"
    activities ||--o{ activity_timeline : "tracked_in"

    counterparts ||--o{ counterpart_archives : "referenced_in"
    counterpart_archives ||--o{ archive_documents : "attachments"
    counterpart_archives ||--o{ archive_activity_relations : "linked"
    activities ||--o{ archive_activity_relations : "linked"

    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
```

## Daftar 25 Tabel PostgreSQL

1. `roles` — Role pengguna (`ADMIN`, `STAF`, `KABID`).
2. `permissions` — Daftar permission granular (`code`, `module`, `description`).
3. `role_permissions` — Tabel relasi many-to-many role dan permission.
4. `users` — Akun pengguna sistem, hash password, status aktif, relasi role.
5. `personnel` — Master data personel (nama, NIP/NRP, pangkat, jabatan, satuan, kontak, status aktif).
6. `activity_types` — Master jenis kegiatan (5 default + custom Admin, warna kalender, flag is_other).
7. `countries` — Master negara standar internasional (kode ISO-2, ISO-3, nama, region).
8. `locations` — Master lokasi administratif (negara, provinsi, kota).
9. `venues` — Master venue / tempat kegiatan (relasi lokasi, nama venue, alamat).
10. `counterparts` — Master counterpart (nama, negara, instansi, organisasi, jenis, contact person, catatan).
11. `activities` — Inti penjadwalan kegiatan (identitas, 4 klasifikasi terpisah, lokasi terpisah dari negara counterpart, single/range date, time, timezone, status, catatan).
12. `activity_personnel` — Relasi N:M kegiatan & personel (mendukung personel master maupun personel eksternal, flag `is_pic`, `role_in_activity`).
13. `activity_counterparts` — Relasi N:M kegiatan & counterpart (flag `is_primary`, catatan peran).
14. `activity_documents` — Dokumen persiapan kegiatan (kategori, metadata file, storage key).
15. `activity_reports` — Laporan hasil pelaksanaan kegiatan (1:1 dengan `activities`, status pelaporan, uraian, hasil, kesimpulan, tindak lanjut).
16. `activity_report_documents` — Multi-file lampiran laporan (Laporan Pelaksanaan, Laporan Hasil, Notulensi, Executive Summary, Tindak Lanjut).
17. `activity_documentation` — Dokumentasi foto kegiatan (kategori foto, caption, deskripsi, storage key).
18. `activity_reviews` — Riwayat review & persetujuan Kabid (keputusan, catatan/koreksi, reviewer).
19. `activity_timeline` — Jejak kronologis setiap perubahan status, upload, review, dan penjadwalan ulang.
20. `counterpart_archives` — Repository Arsip Laporan Informasi Counterpart (judul, counterpart, negara, instansi, kategori, tanggal, sumber, ringkasan, tags).
21. `archive_documents` — Lampiran file arsip dengan dukungan `version` dan `is_latest` (version history).
22. `archive_activity_relations` — Relasi N:M antara arsip counterpart dan kegiatan terkait.
23. `notifications` — Notifikasi operasional untuk user (review pending, revisi, pengingat jadwal).
24. `audit_logs` — Log audit komprehensif (aktor, aksi, entitas, target ID, IP, user-agent, detail JSON).
25. `system_settings` — Pengaturan aplikasi & kategori arsip yang dapat dikonfigurasi Admin.
