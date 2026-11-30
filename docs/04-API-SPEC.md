# REST API Specification — OPERASIONAL KERMA

Base URL: `/api` (Default lokal: `http://localhost:4000/api`)  
Autentikasi: `Authorization: Bearer <accessToken>`

## 1. Auth (`/api/auth`)
- `POST /auth/login` — Autentikasi email & password, mengembalikan accessToken, refreshToken, dan profil user + permissions.
- `POST /auth/refresh` — Memperbarui accessToken menggunakan refreshToken.
- `POST /auth/logout` — Mencatat logout pada audit log.
- `GET /auth/me` — Mengambil profil user aktif beserta daftar permission.
- `POST /auth/change-password` — Mengubah password pengguna yang sedang login.

## 2. Dashboard (`/api/dashboard`)
- `GET /dashboard` — Mengembalikan `kpis` (7 metrik aktual), `charts` (6 dataset visualisasi), `upcomingActivities`, `recentActivities`, dan `attentionRequired`.

## 3. Penjadwalan Kegiatan & Kalender (`/api/activities`)
- `GET /activities` — Daftar rencana kegiatan (search, filter jenis, status, lingkup, lokasi, negara, counterpart, personel, rentang tanggal, pagination, sort).
- `GET /activities/calendar` — Event feed terformat untuk FullCalendar dengan pewarnaan berdasarkan jenis kegiatan dan filter lengkap.
- `POST /activities/check-conflicts` — Pemeriksaan konflik jadwal personel dan venue sebelum simpan/reschedule.
- `POST /activities` — Buat rencana kegiatan baru (termasuk personel, eksternal, counterpart).
- `GET /activities/:id` — Detail lengkap kegiatan beserta dokumen, personel, counterpart, laporan, review, arsip terkait, dan timeline.
- `PUT /activities/:id` — Perbarui rencana kegiatan.
- `PATCH /activities/:id/reschedule` — Ubah tanggal/jam dari Kalender (drag-and-drop) dengan deteksi konflik.
- `PATCH /activities/:id/status` — Ubah status kegiatan (`DRAFT`..`CANCELLED`) dan auto-inisiasi entri laporan saat `ON_GOING`/`COMPLETED`.
- `POST /activities/:id/duplicate` — Duplikasi kegiatan menjadi `DRAFT` baru.
- `DELETE /activities/:id` — Soft delete kegiatan (Admin / pembuat).
- `POST /activities/:id/documents` — Upload multi-file dokumen persiapan.
- `DELETE /activities/:id/documents/:docId` — Hapus dokumen persiapan.

## 4. History & Hasil Kegiatan (`/api/history`)
- `GET /history` — Daftar kegiatan berstatus `ON_GOING` atau `COMPLETED` beserta status laporan.
- `PUT /history/:activityId/report` — Simpan/perbarui isi laporan hasil pelaksanaan.
- `POST /history/:activityId/report/submit` — Ajukan laporan untuk review Kabid (`MENUNGGU_REVIEW`).
- `POST /history/:activityId/review` — Review oleh Kabid/Admin (`APPROVED` -> `LAPORAN_LENGKAP`, `REVISION_REQUIRED` -> `PERLU_REVISI`, atau `COMMENT`).
- `POST /history/:activityId/report-documents` — Upload multi-file dokumen laporan.
- `DELETE /history/:activityId/report-documents/:docId` — Hapus dokumen laporan.
- `POST /history/:activityId/documentation` — Upload multi-file foto dokumentasi + caption & kategori.
- `PATCH /history/:activityId/documentation/:docId` — Edit caption/kategori foto dokumentasi.
- `DELETE /history/:activityId/documentation/:docId` — Hapus foto dokumentasi.
- `GET /history/:activityId/export/pdf` — Unduh laporan kegiatan otomatis berformat `.pdf`.
- `GET /history/:activityId/export/docx` — Unduh laporan kegiatan otomatis berformat `.docx`.

## 5. Arsip Laporan Informasi Counterpart (`/api/archives`)
- `GET /archives` — Daftar arsip dengan search judul/ringkasan/tags dan filter negara, counterpart, kategori, tahun, tanggal, dan kegiatan terkait.
- `POST /archives` — Buat entri arsip baru.
- `GET /archives/:id` — Detail arsip, dokumen lampiran (version history), dan kegiatan terkait.
- `PUT /archives/:id` — Perbarui metadata arsip.
- `DELETE /archives/:id` — Soft delete arsip.
- `POST /archives/:id/documents` — Upload multi-file arsip (otomatis menaikkan nomor versi jika nama dokumen sama).
- `DELETE /archives/:id/documents/:docId` — Hapus versi file arsip.
- `POST /archives/:id/activities` — Hubungkan arsip ke satu/beberapa kegiatan.
- `DELETE /archives/:id/activities/:activityId` — Lepaskan relasi arsip dengan kegiatan.

## 6. Master Data (`/api/master`)
- `GET/POST/PUT/PATCH/DELETE /master/activity-types`
- `GET/POST/PUT/PATCH/DELETE /master/personnel`
- `GET/POST/PUT/DELETE /master/counterparts`
- `GET/POST/PUT/DELETE /master/countries`
- `GET/POST/PUT/DELETE /master/locations`
- `GET/POST/PUT/DELETE /master/venues`

## 7. File Access, Reports, Users, Audit & Settings
- `GET /files/:bucket/:fileId/preview` & `/download` — Streaming file privat terautentikasi dengan audit logging.
- `GET /reports/:reportType` & `/export/excel` & `/export/pdf` — 9 jenis rekapitulasi laporan.
- `GET/POST/PUT/DELETE /users`, `GET/PUT /roles` — Manajemen user & hak akses (Admin).
- `GET /audit-logs` — Penelusuran audit log (Admin).
- `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- `GET/PUT /settings` — Pengaturan sistem (Admin).
