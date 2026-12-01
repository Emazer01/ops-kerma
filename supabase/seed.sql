-- Idempotent Supabase Seed Script for OPERASIONAL KERMA
-- Contains: roles, permissions, role_permissions, dev users, activity_types, countries, and system_settings.
-- Note: Ensure UUID generator pgcrypto/gen_random_uuid() is available (default in Supabase PostgreSQL 15+).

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
-- ADMIN: all permissions
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."code" = 'ADMIN'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- STAF permissions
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

-- KABID permissions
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

-- 4. DEV SEED PERSONNEL & USERS
-- Passwords:
--   admin@kerma.go.id -> Admin123!
--   staf@kerma.go.id  -> Staf123!
--   kabid@kerma.go.id -> Kabid123!
INSERT INTO "personnel" ("id", "full_name", "nip", "rank", "position", "bidang", "unit", "email", "phone", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'Kolonel Adm. Hendra Wijaya', '197804122003121001', 'Kolonel', 'Administrator Utama Sistem Kerma', 'Bidang Sistem Informasi', 'Pusat Sistem Informasi & Kerma', 'admin@kerma.go.id', '+62 812-8000-0001', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'Mayor Laut (P) Aditya Pratama', '198607152010121004', 'Mayor', 'Perwira Staf Operasional Kerma', 'Bidang Kerja Sama Luar Negeri', 'Direktorat Kerja Sama Strategis', 'staf@kerma.go.id', '+62 812-8000-0002', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'Kolonel Sus. Dr. Kusuma Negara, M.Si.', '197509201999031002', 'Kolonel', 'Kepala Bidang Kerja Sama Operasional', 'Bidang Kerja Sama Operasional', 'Direktorat Kerja Sama Strategis', 'kabid@kerma.go.id', '+62 812-8000-0003', TRUE, NOW(), NOW())
ON CONFLICT ("nip") DO UPDATE
SET "full_name" = EXCLUDED."full_name",
    "bidang" = COALESCE("personnel"."bidang", EXCLUDED."bidang"),
    "updated_at" = NOW();

INSERT INTO "users" ("id", "email", "password_hash", "full_name", "nip", "rank", "position", "bidang", "unit", "phone", "personnel_id", "role_id", "is_active", "created_at", "updated_at")
VALUES
  (
    gen_random_uuid(),
    'admin@kerma.go.id',
    '$2a$12$EEMDZBfO5c6BhBDi4PgTNeRzEY1FhvGaM7qV1QgPHBa18Xco/1vRu',
    'Kolonel Adm. Hendra Wijaya',
    '197804122003121001',
    'Kolonel',
    'Administrator Utama Sistem Kerma',
    'Bidang Sistem Informasi',
    'Pusat Sistem Informasi & Kerma',
    '+62 812-8000-0001',
    (SELECT "id" FROM "personnel" WHERE "nip" = '197804122003121001' LIMIT 1),
    (SELECT "id" FROM "roles" WHERE "code" = 'ADMIN' LIMIT 1),
    TRUE,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'staf@kerma.go.id',
    '$2a$12$gGuuz6F8/888Bgd1lvQJyO0se3BX1JzpCOsPwPxgfKCle1G1LccpG',
    'Mayor Laut (P) Aditya Pratama',
    '198607152010121004',
    'Mayor',
    'Perwira Staf Operasional Kerma',
    'Bidang Kerja Sama Luar Negeri',
    'Direktorat Kerja Sama Strategis',
    '+62 812-8000-0002',
    (SELECT "id" FROM "personnel" WHERE "nip" = '198607152010121004' LIMIT 1),
    (SELECT "id" FROM "roles" WHERE "code" = 'STAF' LIMIT 1),
    TRUE,
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'kabid@kerma.go.id',
    '$2a$12$egpl7pqUVvVE3Y7BYDrnBeW1p1D99j8/wHkLEnhk1Bts79qCUEraa',
    'Kolonel Sus. Dr. Kusuma Negara, M.Si.',
    '197509201999031002',
    'Kolonel',
    'Kepala Bidang Kerja Sama Operasional',
    'Bidang Kerja Sama Operasional',
    'Direktorat Kerja Sama Strategis',
    '+62 812-8000-0003',
    (SELECT "id" FROM "personnel" WHERE "nip" = '197509201999031002' LIMIT 1),
    (SELECT "id" FROM "roles" WHERE "code" = 'KABID' LIMIT 1),
    TRUE,
    NOW(),
    NOW()
  )
ON CONFLICT ("email") DO UPDATE
SET "role_id" = EXCLUDED."role_id",
    "personnel_id" = COALESCE("users"."personnel_id", EXCLUDED."personnel_id"),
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

-- 6. ESSENTIAL COUNTRIES
INSERT INTO "countries" ("id", "iso2", "iso3", "name", "region", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'ID', 'IDN', 'Indonesia', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'SG', 'SGP', 'Singapura', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'MY', 'MYS', 'Malaysia', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'TH', 'THA', 'Thailand', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'PH', 'PHL', 'Filipina', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'VN', 'VNM', 'Vietnam', 'Asia Tenggara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'AU', 'AUS', 'Australia', 'Oseania', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'JP', 'JPN', 'Jepang', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'KR', 'KOR', 'Korea Selatan', 'Asia Timur', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'US', 'USA', 'Amerika Serikat', 'Amerika Utara', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'GB', 'GBR', 'Inggris', 'Eropa Barat', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'CH', 'CHE', 'Swiss', 'Eropa Barat', TRUE, NOW(), NOW())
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
