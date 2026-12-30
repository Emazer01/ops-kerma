-- Idempotent Production Supabase Seed Script for OPERASIONAL KERMA
-- Contains ONLY essential bootstrap data: roles, permissions, role_permissions,
-- 1 Super Admin account, default activity_types, reference countries, and system_settings.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ROLES
INSERT INTO "roles" ("id", "code", "name", "description", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'ADMIN', 'Super Admin', 'Administrator sistem dengan akses penuh ke seluruh modul dan pengaturan.', NOW(), NOW()),
  (gen_random_uuid(), 'STAF', 'Staf Operasional', 'Pengelola rencana kegiatan, dokumen persiapan, pelaporan hasil, dokumentasi, dan arsip.', NOW(), NOW()),
  (gen_random_uuid(), 'KABID', 'Kepala Bidang', 'Pengawas operasional, monitoring jadwal, dan reviewer/approver laporan kegiatan.', NOW(), NOW())
ON CONFLICT ("code") DO UPDATE
SET "name" = EXCLUDED."name",
    "description" = EXCLUDED."description",
    "updated_at" = NOW();

-- 2. PERMISSIONS (27 Granular Permissions)
INSERT INTO "permissions" ("id", "code", "module", "description", "created_at")
VALUES
  (gen_random_uuid(), 'dashboard:read', 'Dashboard', 'Melihat dashboard monitoring', NOW()),
  (gen_random_uuid(), 'activity:read', 'Kegiatan', 'Melihat daftar dan detail rencana kegiatan', NOW()),
  (gen_random_uuid(), 'activity:create', 'Kegiatan', 'Membuat rencana kegiatan baru', NOW()),
  (gen_random_uuid(), 'activity:update', 'Kegiatan', 'Mengubah rencana kegiatan', NOW()),
  (gen_random_uuid(), 'activity:delete', 'Kegiatan', 'Menghapus rencana kegiatan', NOW()),
  (gen_random_uuid(), 'activity:duplicate', 'Kegiatan', 'Menduplikasi rencana kegiatan', NOW()),
  (gen_random_uuid(), 'activity:reschedule', 'Kalender', 'Mengubah jadwal dari kalender', NOW()),
  (gen_random_uuid(), 'activity:override_conflict', 'Kalender', 'Melakukan override peringatan konflik jadwal', NOW()),
  (gen_random_uuid(), 'document:upload', 'Dokumen', 'Mengunggah dokumen persiapan dan laporan', NOW()),
  (gen_random_uuid(), 'document:download', 'Dokumen', 'Mengunduh dan mempreview dokumen', NOW()),
  (gen_random_uuid(), 'document:delete', 'Dokumen', 'Menghapus dokumen', NOW()),
  (gen_random_uuid(), 'history:read', 'History', 'Melihat history dan hasil kegiatan', NOW()),
  (gen_random_uuid(), 'report:write', 'Laporan', 'Mengisi laporan hasil pelaksanaan kegiatan', NOW()),
  (gen_random_uuid(), 'report:submit', 'Laporan', 'Mengajukan laporan untuk review', NOW()),
  (gen_random_uuid(), 'report:review', 'Laporan', 'Melakukan review, koreksi, dan persetujuan laporan', NOW()),
  (gen_random_uuid(), 'report:export', 'Laporan', 'Mengekspor laporan Excel, PDF, dan DOCX', NOW()),
  (gen_random_uuid(), 'documentation:upload', 'Dokumentasi', 'Mengunggah foto dokumentasi kegiatan', NOW()),
  (gen_random_uuid(), 'documentation:delete', 'Dokumentasi', 'Menghapus foto dokumentasi', NOW()),
  (gen_random_uuid(), 'archive:read', 'Arsip', 'Melihat arsip laporan informasi counterpart', NOW()),
  (gen_random_uuid(), 'archive:create', 'Arsip', 'Membuat arsip laporan counterpart baru', NOW()),
  (gen_random_uuid(), 'archive:update', 'Arsip', 'Mengubah arsip laporan counterpart', NOW()),
  (gen_random_uuid(), 'archive:delete', 'Arsip', 'Menghapus arsip laporan counterpart', NOW()),
  (gen_random_uuid(), 'master:read', 'Master Data', 'Melihat data master', NOW()),
  (gen_random_uuid(), 'master:write', 'Master Data', 'Mengelola data master', NOW()),
  (gen_random_uuid(), 'user:manage', 'Manajemen User', 'Mengelola akun pengguna dan hak akses', NOW()),
  (gen_random_uuid(), 'audit:read', 'Audit Log', 'Melihat catatan audit sistem', NOW()),
  (gen_random_uuid(), 'settings:manage', 'Pengaturan', 'Mengubah pengaturan sistem', NOW())
ON CONFLICT ("code") DO UPDATE
SET "module" = EXCLUDED."module",
    "description" = EXCLUDED."description";

-- 3. ROLE_PERMISSIONS
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."code" = 'ADMIN'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
JOIN "permissions" p ON p."code" IN (
  'dashboard:read', 'activity:read', 'activity:create', 'activity:update',
  'activity:duplicate', 'activity:reschedule', 'document:upload', 'document:download',
  'document:delete', 'history:read', 'report:write', 'report:submit', 'report:export',
  'documentation:upload', 'documentation:delete', 'archive:read', 'archive:create',
  'archive:update', 'master:read'
)
WHERE r."code" = 'STAF'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
JOIN "permissions" p ON p."code" IN (
  'dashboard:read', 'activity:read', 'activity:override_conflict',
  'document:download', 'history:read', 'report:review', 'report:export',
  'archive:read', 'master:read'
)
WHERE r."code" = 'KABID'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- 4. SINGLE SUPER ADMIN ACCOUNT
-- Default initial password: Admin123! (segera ganti setelah login pertama di produksi)
INSERT INTO "users" ("id", "email", "password_hash", "full_name", "position", "unit", "role_id", "is_active", "created_at", "updated_at")
VALUES (
  gen_random_uuid(),
  'admin@kerma.go.id',
  '$2a$12$EEMDZBfO5c6BhBDi4PgTNeRzEY1FhvGaM7qV1QgPHBa18Xco/1vRu',
  'Super Admin',
  'Administrator Sistem',
  'Operasional Kerma',
  (SELECT "id" FROM "roles" WHERE "code" = 'ADMIN' LIMIT 1),
  TRUE,
  NOW(),
  NOW()
)
ON CONFLICT ("email") DO UPDATE
SET "role_id" = EXCLUDED."role_id",
    "is_active" = TRUE,
    "deleted_at" = NULL,
    "updated_at" = NOW();

-- 5. DEFAULT ACTIVITY TYPES
INSERT INTO "activity_types" ("id", "code", "name", "description", "color", "is_other", "is_active", "sort_order", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'DISKUSI_INTELIJEN_SIBER', 'Diskusi Kerja Sama Intelijen dan Siber', 'Pertemuan teknis dan strategis terkait pertukaran informasi intelijen dan keamanan siber.', '#1D3557', FALSE, TRUE, 1, NOW(), NOW()),
  (gen_random_uuid(), 'COURTESY_CALL', 'Courtesy Call (CC)', 'Kunjungan kehormatan resmi pimpinan atau delegasi counterpart.', '#C5A45B', FALSE, TRUE, 2, NOW(), NOW()),
  (gen_random_uuid(), 'TRAINING_COURSE', 'Training / Course', 'Pelatihan, kursus teknis, workshop, atau peningkatan kapasitas bersama.', '#16A34A', FALSE, TRUE, 3, NOW(), NOW()),
  (gen_random_uuid(), 'PULDATA', 'Puldata (Kunjungan Kerja)', 'Pengumpulan data, peninjauan lapangan, atau kunjungan kerja operasional.', '#D97706', FALSE, TRUE, 4, NOW(), NOW()),
  (gen_random_uuid(), 'LAIN_LAIN', 'Lain-lain', 'Jenis kegiatan kerja sama lainnya dengan penamaan manual.', '#64748B', TRUE, TRUE, 5, NOW(), NOW())
ON CONFLICT ("code") DO NOTHING;

-- 6. REFERENCE COUNTRIES (50 Countries)
INSERT INTO "countries" ("id", "iso2", "iso3", "name", "region", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'ID', 'IDN', 'Indonesia', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'SG', 'SGP', 'Singapura', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'MY', 'MYS', 'Malaysia', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'TH', 'THA', 'Thailand', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PH', 'PHL', 'Filipina', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'VN', 'VNM', 'Vietnam', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'BN', 'BRN', 'Brunei Darussalam', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'KH', 'KHM', 'Kamboja', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'LA', 'LAO', 'Laos', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'MM', 'MMR', 'Myanmar', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'TL', 'TLS', 'Timor Leste', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'AU', 'AUS', 'Australia', 'Oseania', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'NZ', 'NZL', 'Selandia Baru', 'Oseania', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PG', 'PNG', 'Papua Nugini', 'Oseania', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'JP', 'JPN', 'Jepang', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'KR', 'KOR', 'Korea Selatan', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'CN', 'CHN', 'Tiongkok', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'TW', 'TWN', 'Taiwan', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'IN', 'IND', 'India', 'Asia Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PK', 'PAK', 'Pakistan', 'Asia Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'BD', 'BGD', 'Bangladesh', 'Asia Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'LK', 'LKA', 'Sri Lanka', 'Asia Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'SA', 'SAU', 'Arab Saudi', 'Timur Tengah', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'AE', 'ARE', 'Uni Emirat Arab', 'Timur Tengah', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'QA', 'QAT', 'Qatar', 'Timur Tengah', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'TR', 'TUR', 'Turki', 'Timur Tengah & Eropa', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'JO', 'JOR', 'Yordania', 'Timur Tengah', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'EG', 'EGY', 'Mesir', 'Afrika Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'US', 'USA', 'Amerika Serikat', 'Amerika Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'CA', 'CAN', 'Kanada', 'Amerika Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'BR', 'BRA', 'Brasil', 'Amerika Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'GB', 'GBR', 'Inggris', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'FR', 'FRA', 'Prancis', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'DE', 'DEU', 'Jerman', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'NL', 'NLD', 'Belanda', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'BE', 'BEL', 'Belgia', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'CH', 'CHE', 'Swiss', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'IT', 'ITA', 'Italia', 'Eropa Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'ES', 'ESP', 'Spanyol', 'Eropa Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PT', 'PRT', 'Portugal', 'Eropa Selatan', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'SE', 'SWE', 'Swedia', 'Eropa Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'NO', 'NOR', 'Norwegia', 'Eropa Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'DK', 'DNK', 'Denmark', 'Eropa Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'FI', 'FIN', 'Finlandia', 'Eropa Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PL', 'POL', 'Polandia', 'Eropa Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'RU', 'RUS', 'Rusia', 'Eropa Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'UA', 'UKR', 'Ukraina', 'Eropa Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'ZA', 'ZAF', 'Afrika Selatan', 'Afrika', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'MA', 'MAR', 'Maroko', 'Afrika Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'KE', 'KEN', 'Kenya', 'Afrika Timur', TRUE, NOW(), NOW())
ON CONFLICT ("iso2") DO NOTHING;

-- 7. SYSTEM SETTINGS
INSERT INTO "system_settings" ("id", "key", "value", "description", "updated_at")
VALUES (
  gen_random_uuid(),
  'general',
  '{"organizationName":"Direktorat Kerja Sama Strategis","systemTitle":"OPERASIONAL KERMA","upcomingReminderDays":7,"maxUploadSizeMb":25,"archiveCategories":["LAPORAN_INFORMASI_COUNTERPART","LAPORAN_KUNJUNGAN","LAPORAN_PERTEMUAN","LAPORAN_KERJA_SAMA","LAPORAN_TRAINING_COURSE","LAPORAN_KEGIATAN_INTERNASIONAL","LAIN_LAIN"]}'::jsonb,
  'Pengaturan umum operasional aplikasi KERMA',
  NOW()
)
ON CONFLICT ("key") DO NOTHING;
