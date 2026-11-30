# Software Requirements Specification (SRS)
## APLIKASI OPERASIONAL KERMA — Sistem Informasi Manajemen Kegiatan Kerja Sama

**Versi:** 1.0.0  
**Tanggal:** 2026-11-30  
**Status:** Disetujui untuk Implementasi  

---

## 1. Pendahuluan

### 1.1 Tujuan Sistem
**OPERASIONAL KERMA** adalah aplikasi web enterprise untuk mengelola siklus hidup lengkap kegiatan kerja sama (dalam negeri, luar negeri, dan organisasi internasional), mulai dari perencanaan, penjadwalan, persiapan dokumen, pelaksanaan, pelaporan hasil, dokumentasi visual, review pimpinan, hingga pengarsipan laporan informasi counterpart.

### 1.2 Ruang Lingkup
Sistem mencakup 5 modul inti dan modul pendukung:
1. **Dashboard Monitoring Operasional** (KPI aktual, visualisasi multi-dimensi, kegiatan mendatang, kegiatan terbaru, panel perhatian khusus).
2. **Penjadwalan Kegiatan (Activity Planning) & Kalender** (CRUD rencana kegiatan, klasifikasi 4 dimensi, waktu single/range, personel internal/eksternal + PIC, multi-file dokumen persiapan, FullCalendar multi-view dengan drag-and-drop dan deteksi konflik jadwal).
3. **History & Hasil Kegiatan** (Pelacakan kegiatan On Going & Completed, pelaporan hasil, notulensi/executive summary, galeri dokumentasi foto, alur review Kabid, auto-export laporan PDF & DOCX).
4. **Arsip Laporan Informasi Counterpart** (Repository mandiri terhubung ke kegiatan, multi-file dengan version history, tagging, pencarian & filter lanjutan).
5. **Master Data, Manajemen User & RBAC, Pelaporan Rekap, Audit Log, dan Pengaturan**.

---

## 2. Aktor & Matriks Kewenangan (RBAC)

| Kode Role | Nama Role | Deskripsi Kewenangan |
|---|---|---|
| `ADMIN` | Super Admin | Akses penuh ke seluruh modul, manajemen user & role/permission, master data, pengaturan sistem, audit log, hapus permanen/soft-delete, override konflik jadwal. |
| `STAF` | Staf Operasional | Membuat & mengelola rencana kegiatan, mengunggah dokumen persiapan, menginput hasil pelaksanaan, mengunggah laporan & dokumentasi, mengelola arsip counterpart sesuai kewenangan, mengajukan laporan untuk review. |
| `KABID` | Kepala Bidang | Memonitor seluruh dashboard, kalender, dan rencana kegiatan, melihat history & laporan, melakukan review laporan, memberikan persetujuan (`Laporan Lengkap`) atau mengembalikan untuk revisi (`Perlu Revisi`), serta override konflik jadwal. |

### Matriks Permission Granular
- `dashboard:read` (ADMIN, STAF, KABID)
- `activity:read`, `activity:create`, `activity:update`, `activity:delete`, `activity:duplicate`, `activity:reschedule`, `activity:override_conflict`
- `document:upload`, `document:download`, `document:delete`
- `history:read`, `report:write`, `report:submit`, `report:review`, `report:export`
- `documentation:upload`, `documentation:delete`
- `archive:read`, `archive:create`, `archive:update`, `archive:delete`
- `master:read`, `master:write`
- `user:manage`, `audit:read`, `settings:manage`

---

## 3. Alur Kerja Operasional (14 Langkah)

1. Staf membuat rencana kegiatan baru pada modul **Penjadwalan Kegiatan**.
2. Staf melengkapi identitas, klasifikasi 4 dimensi, lokasi, waktu, personel (termasuk PIC), dan counterpart.
3. Sistem melakukan pemeriksaan konflik jadwal personel & venue secara real-time.
4. Staf mengunggah dokumen persiapan (Surat Undangan, TOR, Rundown, Surat Perintah, Dokumen Counterpart).
5. Kegiatan otomatis tampil pada **Kalender Kegiatan** dan **Dashboard**.
6. Kabid memantau jadwal dan kesiapan dokumen melalui Dashboard & Kalender.
7. Saat kegiatan dimulai, status diubah menjadi `ON_GOING` (sistem otomatis menyiapkan entri pelaporan pada History).
8. Setelah selesai, status berubah menjadi `COMPLETED` dan kegiatan dikelola melalui modul **History / Hasil Kegiatan**.
9. Staf mengisi catatan hasil pelaksanaan, kesimpulan, tindak lanjut, serta mengunggah dokumen laporan & dokumentasi foto.
10. Staf mengajukan laporan (`MENUNGGU_REVIEW`), sistem mengirim notifikasi kepada Kabid.
11. Kabid melakukan review pada detail History Kegiatan.
12. Jika terdapat koreksi, Kabid mengembalikan dengan status `PERLU_REVISI` beserta catatan; Staf memperbaiki dan mengajukan ulang.
13. Setelah disetujui, status pelaporan menjadi `LAPORAN_LENGKAP` dan tercatat permanen di Timeline & History.
14. Dokumen informasi counterpart yang relevan dapat diarsipkan dan dihubungkan melalui modul **Arsip Laporan Informasi Counterpart**.

---

## 4. Kebutuhan Non-Fungsional & Keamanan

- **Autentikasi**: JWT Access Token (8 jam) + Refresh Token (7 hari), password di-hash dengan `bcryptjs` (salt rounds 12).
- **Otorisasi**: Middleware RBAC pada setiap endpoint backend (`requirePermission` / `requireRole`), tidak hanya di sisi UI.
- **Keamanan File**: Validasi ekstensi dan MIME type (`pdf, doc, docx, xls, xlsx, jpg, jpeg, png`), batas 25MB per file, penyimpanan di luar public static path, akses file wajib melalui endpoint terautentikasi dengan audit logging.
- **Integritas Data**: Validasi Zod pada seluruh request API, ORM parameterized queries (Prisma) mencegah SQL Injection, Helmet & input sanitization, soft delete (`deletedAt`) untuk kegiatan, personel, counterpart, dan arsip.
- **Audit Trail**: Pencatatan otomatis aktivitas LOGIN, CREATE, UPDATE, DELETE, DOWNLOAD, REVIEW, dan EXPORT ke tabel `audit_logs`.

---

## 5. Asumsi Implementasi yang Didokumentasikan

1. **Password Hashing**: Menggunakan `bcryptjs` (pure JS, kompatibel penuh di Windows & Linux tanpa ketergantungan native C++ build tools) dengan cost factor 12.
2. **Kategori Arsip Konfigurabel**: Selain enum inti kategori arsip pada database, Admin dapat menambah label/kategori tambahan atau menyesuaikan konfigurasi sistem melalui `system_settings`.
3. **Konflik Jadwal**: Deteksi konflik memeriksa irisan rentang tanggal (`startDate`–`endDate`) dan waktu jika sama-sama memiliki jam mulai/selesai; pengguna berwenang dapat melakukan override dengan konfirmasi eksplisit yang tercatat di timeline/audit log.
4. **Export DOCX & PDF**: Dihasilkan secara native di backend menggunakan `docx` dan `pdfkit` tanpa memanggil layanan AI atau API eksternal pihak ketiga, menjaga kerahasiaan dokumen organisasi.
