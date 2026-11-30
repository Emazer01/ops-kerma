-- CreateEnum
CREATE TYPE "RoleCode" AS ENUM ('ADMIN', 'STAF', 'KABID');

-- CreateEnum
CREATE TYPE "ActivityScope" AS ENUM ('DALAM_NEGERI', 'LUAR_NEGERI');

-- CreateEnum
CREATE TYPE "OrganizerOrigin" AS ENUM ('DALAM_NEGERI', 'LUAR_NEGERI', 'ORGANISASI_INTERNASIONAL', 'LAINNYA');

-- CreateEnum
CREATE TYPE "LocationScope" AS ENUM ('INDONESIA', 'LUAR_INDONESIA');

-- CreateEnum
CREATE TYPE "ExecutionFormat" AS ENUM ('OFFLINE', 'ONLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "DateMode" AS ENUM ('SINGLE_DATE', 'DATE_RANGE');

-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('DRAFT', 'PLANNED', 'PREPARATION', 'READY', 'ON_GOING', 'COMPLETED', 'POSTPONED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PrepDocumentCategory" AS ENUM ('SURAT_UNDANGAN', 'TOR_KERANGKA_ACUAN', 'RUNDOWN_KEGIATAN', 'SURAT_PERINTAH', 'DOKUMEN_COUNTERPART', 'LAINNYA');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('BELUM_DILAPORKAN', 'DRAFT_LAPORAN', 'MENUNGGU_REVIEW', 'LAPORAN_LENGKAP', 'PERLU_REVISI');

-- CreateEnum
CREATE TYPE "ReportDocumentCategory" AS ENUM ('LAPORAN_PELAKSANAAN', 'LAPORAN_HASIL', 'NOTULENSI', 'EXECUTIVE_SUMMARY', 'DOKUMEN_TINDAK_LANJUT', 'LAINNYA');

-- CreateEnum
CREATE TYPE "PhotoCategory" AS ENUM ('FOTO_KEGIATAN', 'FOTO_PERTEMUAN', 'FOTO_BERSAMA', 'DOKUMENTASI_LAINNYA');

-- CreateEnum
CREATE TYPE "ReviewDecision" AS ENUM ('APPROVED', 'REVISION_REQUIRED', 'COMMENT');

-- CreateEnum
CREATE TYPE "ArchiveCategory" AS ENUM ('LAPORAN_INFORMASI_COUNTERPART', 'LAPORAN_KUNJUNGAN', 'LAPORAN_PERTEMUAN', 'LAPORAN_KERJA_SAMA', 'LAPORAN_TRAINING_COURSE', 'LAPORAN_KEGIATAN_INTERNASIONAL', 'LAIN_LAIN');

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" "RoleCode" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "nip" TEXT,
    "rank" TEXT,
    "position" TEXT,
    "bidang" TEXT,
    "unit" TEXT,
    "phone" TEXT,
    "personnel_id" UUID,
    "role_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_types" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "color" TEXT NOT NULL DEFAULT '#1D3557',
    "is_other" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personnel" (
    "id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "nip" TEXT,
    "rank" TEXT,
    "position" TEXT,
    "bidang" TEXT,
    "unit" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personnel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "countries" (
    "id" UUID NOT NULL,
    "iso2" VARCHAR(2) NOT NULL,
    "iso3" VARCHAR(3),
    "name" TEXT NOT NULL,
    "region" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "countries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "country_id" UUID NOT NULL,
    "province" TEXT,
    "city" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venues" (
    "id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "venues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counterparts" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "country_id" UUID NOT NULL,
    "institution" TEXT,
    "organization" TEXT,
    "counterpart_type" TEXT,
    "contact_person" TEXT,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "counterparts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "activity_type_id" UUID NOT NULL,
    "custom_activity_type" TEXT,
    "description" TEXT,
    "organizer_institution" TEXT,
    "scope" "ActivityScope" NOT NULL DEFAULT 'DALAM_NEGERI',
    "organizer_origin" "OrganizerOrigin" NOT NULL DEFAULT 'DALAM_NEGERI',
    "location_scope" "LocationScope" NOT NULL DEFAULT 'INDONESIA',
    "execution_format" "ExecutionFormat" NOT NULL DEFAULT 'OFFLINE',
    "location_country_id" UUID,
    "location_id" UUID,
    "venue_id" UUID,
    "location_province" TEXT,
    "location_city" TEXT,
    "location_address" TEXT,
    "venue_name" TEXT,
    "date_mode" "DateMode" NOT NULL DEFAULT 'SINGLE_DATE',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "start_time" VARCHAR(10),
    "end_time" VARCHAR(10),
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    "notes" TEXT,
    "additional_info" TEXT,
    "preparation_instructions" TEXT,
    "status" "ActivityStatus" NOT NULL DEFAULT 'PLANNED',
    "created_by_id" UUID NOT NULL,
    "updated_by_id" UUID,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_personnel" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "personnel_id" UUID,
    "is_external" BOOLEAN NOT NULL DEFAULT false,
    "external_name" TEXT,
    "external_rank" TEXT,
    "external_position" TEXT,
    "external_institution" TEXT,
    "is_pic" BOOLEAN NOT NULL DEFAULT false,
    "role_in_activity" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_personnel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_counterparts" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "counterpart_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "role_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_counterparts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_documents" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "category" "PrepDocumentCategory" NOT NULL DEFAULT 'LAINNYA',
    "title" TEXT,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_reports" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "report_status" "ReportStatus" NOT NULL DEFAULT 'BELUM_DILAPORKAN',
    "execution_summary" TEXT,
    "results" TEXT,
    "conclusions" TEXT,
    "follow_up" TEXT,
    "requires_follow_up" BOOLEAN NOT NULL DEFAULT false,
    "submitted_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "created_by_id" UUID,
    "updated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activity_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_report_documents" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "category" "ReportDocumentCategory" NOT NULL DEFAULT 'LAINNYA',
    "title" TEXT,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_report_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_documentation" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "category" "PhotoCategory" NOT NULL DEFAULT 'FOTO_KEGIATAN',
    "caption" TEXT,
    "description" TEXT,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_documentation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_reviews" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "decision" "ReviewDecision" NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_timeline" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "actor_id" UUID,
    "event_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_timeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "counterpart_archives" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "counterpart_id" UUID,
    "counterpart_name" TEXT NOT NULL,
    "country_id" UUID NOT NULL,
    "institution" TEXT,
    "category" "ArchiveCategory" NOT NULL DEFAULT 'LAPORAN_INFORMASI_COUNTERPART',
    "custom_category" TEXT,
    "report_date" DATE NOT NULL,
    "related_activity_date" DATE,
    "information_source" TEXT,
    "summary" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "created_by_id" UUID NOT NULL,
    "updated_by_id" UUID,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "counterpart_archives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archive_documents" (
    "id" UUID NOT NULL,
    "archive_id" UUID NOT NULL,
    "document_group" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_latest" BOOLEAN NOT NULL DEFAULT true,
    "original_name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "notes" TEXT,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archive_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archive_activity_relations" (
    "id" UUID NOT NULL,
    "archive_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archive_activity_relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "user_email" TEXT,
    "user_role" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT,
    "details" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_role_id_permission_id_key" ON "role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_personnel_id_key" ON "users"("personnel_id");

-- CreateIndex
CREATE INDEX "users_role_id_idx" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "activity_types_code_key" ON "activity_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "activity_types_name_key" ON "activity_types"("name");

-- CreateIndex
CREATE UNIQUE INDEX "personnel_nip_key" ON "personnel"("nip");

-- CreateIndex
CREATE INDEX "personnel_full_name_idx" ON "personnel"("full_name");

-- CreateIndex
CREATE INDEX "personnel_is_active_idx" ON "personnel"("is_active");

-- CreateIndex
CREATE INDEX "personnel_deleted_at_idx" ON "personnel"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "countries_iso2_key" ON "countries"("iso2");

-- CreateIndex
CREATE UNIQUE INDEX "countries_name_key" ON "countries"("name");

-- CreateIndex
CREATE INDEX "countries_name_idx" ON "countries"("name");

-- CreateIndex
CREATE INDEX "locations_country_id_idx" ON "locations"("country_id");

-- CreateIndex
CREATE UNIQUE INDEX "locations_country_id_province_city_key" ON "locations"("country_id", "province", "city");

-- CreateIndex
CREATE INDEX "venues_location_id_idx" ON "venues"("location_id");

-- CreateIndex
CREATE INDEX "counterparts_country_id_idx" ON "counterparts"("country_id");

-- CreateIndex
CREATE INDEX "counterparts_name_idx" ON "counterparts"("name");

-- CreateIndex
CREATE INDEX "counterparts_deleted_at_idx" ON "counterparts"("deleted_at");

-- CreateIndex
CREATE INDEX "activities_status_idx" ON "activities"("status");

-- CreateIndex
CREATE INDEX "activities_start_date_end_date_idx" ON "activities"("start_date", "end_date");

-- CreateIndex
CREATE INDEX "activities_activity_type_id_idx" ON "activities"("activity_type_id");

-- CreateIndex
CREATE INDEX "activities_location_country_id_idx" ON "activities"("location_country_id");

-- CreateIndex
CREATE INDEX "activities_deleted_at_idx" ON "activities"("deleted_at");

-- CreateIndex
CREATE INDEX "activity_personnel_activity_id_idx" ON "activity_personnel"("activity_id");

-- CreateIndex
CREATE INDEX "activity_personnel_personnel_id_idx" ON "activity_personnel"("personnel_id");

-- CreateIndex
CREATE INDEX "activity_counterparts_counterpart_id_idx" ON "activity_counterparts"("counterpart_id");

-- CreateIndex
CREATE UNIQUE INDEX "activity_counterparts_activity_id_counterpart_id_key" ON "activity_counterparts"("activity_id", "counterpart_id");

-- CreateIndex
CREATE INDEX "activity_documents_activity_id_idx" ON "activity_documents"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "activity_reports_activity_id_key" ON "activity_reports"("activity_id");

-- CreateIndex
CREATE INDEX "activity_reports_report_status_idx" ON "activity_reports"("report_status");

-- CreateIndex
CREATE INDEX "activity_report_documents_report_id_idx" ON "activity_report_documents"("report_id");

-- CreateIndex
CREATE INDEX "activity_documentation_activity_id_idx" ON "activity_documentation"("activity_id");

-- CreateIndex
CREATE INDEX "activity_reviews_activity_id_idx" ON "activity_reviews"("activity_id");

-- CreateIndex
CREATE INDEX "activity_timeline_activity_id_created_at_idx" ON "activity_timeline"("activity_id", "created_at");

-- CreateIndex
CREATE INDEX "counterpart_archives_country_id_idx" ON "counterpart_archives"("country_id");

-- CreateIndex
CREATE INDEX "counterpart_archives_counterpart_id_idx" ON "counterpart_archives"("counterpart_id");

-- CreateIndex
CREATE INDEX "counterpart_archives_category_idx" ON "counterpart_archives"("category");

-- CreateIndex
CREATE INDEX "counterpart_archives_report_date_idx" ON "counterpart_archives"("report_date");

-- CreateIndex
CREATE INDEX "counterpart_archives_deleted_at_idx" ON "counterpart_archives"("deleted_at");

-- CreateIndex
CREATE INDEX "archive_documents_archive_id_idx" ON "archive_documents"("archive_id");

-- CreateIndex
CREATE INDEX "archive_documents_archive_id_document_group_idx" ON "archive_documents"("archive_id", "document_group");

-- CreateIndex
CREATE INDEX "archive_activity_relations_activity_id_idx" ON "archive_activity_relations"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "archive_activity_relations_archive_id_activity_id_key" ON "archive_activity_relations"("archive_id", "activity_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- CreateIndex
CREATE INDEX "audit_logs_action_entity_idx" ON "audit_logs"("action", "entity");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_key_key" ON "system_settings"("key");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_personnel_id_fkey" FOREIGN KEY ("personnel_id") REFERENCES "personnel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "locations" ADD CONSTRAINT "locations_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venues" ADD CONSTRAINT "venues_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counterparts" ADD CONSTRAINT "counterparts_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_activity_type_id_fkey" FOREIGN KEY ("activity_type_id") REFERENCES "activity_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_location_country_id_fkey" FOREIGN KEY ("location_country_id") REFERENCES "countries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_personnel" ADD CONSTRAINT "activity_personnel_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_personnel" ADD CONSTRAINT "activity_personnel_personnel_id_fkey" FOREIGN KEY ("personnel_id") REFERENCES "personnel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_counterparts" ADD CONSTRAINT "activity_counterparts_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_counterparts" ADD CONSTRAINT "activity_counterparts_counterpart_id_fkey" FOREIGN KEY ("counterpart_id") REFERENCES "counterparts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_documents" ADD CONSTRAINT "activity_documents_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_documents" ADD CONSTRAINT "activity_documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_reports" ADD CONSTRAINT "activity_reports_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_reports" ADD CONSTRAINT "activity_reports_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_reports" ADD CONSTRAINT "activity_reports_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_report_documents" ADD CONSTRAINT "activity_report_documents_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "activity_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_report_documents" ADD CONSTRAINT "activity_report_documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_documentation" ADD CONSTRAINT "activity_documentation_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_documentation" ADD CONSTRAINT "activity_documentation_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_reviews" ADD CONSTRAINT "activity_reviews_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_reviews" ADD CONSTRAINT "activity_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_timeline" ADD CONSTRAINT "activity_timeline_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_timeline" ADD CONSTRAINT "activity_timeline_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counterpart_archives" ADD CONSTRAINT "counterpart_archives_counterpart_id_fkey" FOREIGN KEY ("counterpart_id") REFERENCES "counterparts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counterpart_archives" ADD CONSTRAINT "counterpart_archives_country_id_fkey" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counterpart_archives" ADD CONSTRAINT "counterpart_archives_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "counterpart_archives" ADD CONSTRAINT "counterpart_archives_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_documents" ADD CONSTRAINT "archive_documents_archive_id_fkey" FOREIGN KEY ("archive_id") REFERENCES "counterpart_archives"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_documents" ADD CONSTRAINT "archive_documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_activity_relations" ADD CONSTRAINT "archive_activity_relations_archive_id_fkey" FOREIGN KEY ("archive_id") REFERENCES "counterpart_archives"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archive_activity_relations" ADD CONSTRAINT "archive_activity_relations_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

