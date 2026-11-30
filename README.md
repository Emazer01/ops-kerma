# OPERASIONAL KERMA — Sistem Informasi Manajemen Kegiatan Kerja Sama

Aplikasi web enterprise-grade untuk mengelola seluruh siklus kegiatan kerja sama dalam dan luar negeri: perencanaan, penjadwalan & kalender, persiapan dokumen, pelaksanaan, pelaporan hasil, dokumentasi foto, review pimpinan, pelaporan rekap, serta arsip laporan informasi counterpart.

---

## Teknologi yang Digunakan

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, FullCalendar, Recharts, React Hook Form + Zod.
- **Backend**: Node.js, Express.js, TypeScript, REST API, JWT + Refresh Token, RBAC, Multer, Zod, ExcelJS, PDFKit, DOCX.
- **Database**: PostgreSQL 17 + Prisma ORM (`schema.prisma` dengan 25 tabel ber-UUID).
- **File Storage**: Local Private Storage (`backend/uploads/`, hanya dapat diakses melalui endpoint terautentikasi & RBAC) atau S3-compatible object storage untuk production.

---

## Struktur Proyek

- `docs/` — Dokumen SRS, System Architecture, Database ERD, API Spec, UI/UX Design System, dan Roadmap.
- `backend/` — Server REST API Express + TypeScript + Prisma + PostgreSQL.
- `frontend/` — Aplikasi Web Next.js + Tailwind CSS.

---

## Panduan Instalasi & Menjalankan Secara Lokal

### Prasyarat
- Node.js >= 20
- PostgreSQL >= 15 (berjalan di port `5432`)

### 1. Konfigurasi Database & Backend
1. Pastikan service PostgreSQL berjalan dan buat database `ops_kerma` (atau sesuaikan kredensial di `backend/.env`):
   ```sql
   CREATE DATABASE ops_kerma;
   ```
2. Salin atau periksa file `backend/.env` (dari `backend/.env.example`):
   ```env
   DATABASE_URL="postgresql://postgres:PASSWORD_ANDA@localhost:5432/ops_kerma?schema=public"
   ```
3. Install dependencies, push skema Prisma, dan isi seed data awal (gunakan `npm.cmd` / `npx.cmd` pada Windows PowerShell):
   ```powershell
   cd backend
   npm.cmd install
   npx.cmd prisma generate
   npx.cmd prisma db push
   npx.cmd tsx prisma/seed.ts
   ```
4. Jalankan backend server:
   ```powershell
   npm.cmd run dev
   ```
   Backend berjalan di `http://localhost:4000`.

### 2. Konfigurasi & Menjalankan Frontend
1. Masuk ke folder `frontend/`, install dependencies, dan jalankan dev server:
   ```powershell
   cd frontend
   npm.cmd install
   npm.cmd run dev
   ```
2. Buka browser ke `http://localhost:3000`.

---

## Akun Pengujian Awal (Seed Data)

| Role | Email | Password |
|---|---|---|
| **Super Admin (ADMIN)** | `admin@kerma.go.id` | `Admin123!` |
| **Staf Operasional (STAF)** | `staf@kerma.go.id` | `Staf123!` |
| **Kepala Bidang (KABID)** | `kabid@kerma.go.id` | `Kabid123!` |

---

## Deployment Production

1. Set `NODE_ENV=production`, gunakan secret kuat pada `JWT_SECRET` dan `JWT_REFRESH_SECRET`.
2. Untuk Object Storage S3-compatible, atur `STORAGE_DRIVER=s3` beserta `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
3. Build backend (`npm.cmd run build` -> `npm.cmd start`) dan frontend (`npm.cmd run build` -> `npm.cmd start`), di belakang reverse proxy HTTPS (Nginx/Caddy).
4. Lakukan backup berkala PostgreSQL dengan `pg_dump` serta snapshot volume `uploads/` atau bucket S3.

### Deploy Database ke Supabase
Repositori ini sudah dilengkapi [supabase/config.toml](supabase/config.toml) dan migrasi SQL pada `supabase/migrations/` agar Supabase GitHub Integration / Supabase CLI otomatis mendeteksi skema database:

1. **Deteksi Otomatis via GitHub Integration / Supabase CLI**:
   - Hubungkan repositori ini di **Supabase Dashboard → Project Settings → Integrations → GitHub** (Supabase akan otomatis membaca `supabase/migrations/`).
   - Atau dorong manual melalui Supabase CLI:
     ```powershell
     supabase link --project-ref <PROJECT_REF>
     supabase db push
     ```
2. **Konfigurasi Environment Backend (`backend/.env`)**:
   - `DATABASE_URL`: Gunakan URL **Transaction Pooler** port `6543` (`?pgbouncer=true&sslmode=require`).
   - `DIRECT_URL`: Gunakan URL **Direct / Session Connection** port `5432` (`?sslmode=require`) untuk kebutuhan Prisma CLI.
3. **Seed Data Awal ke Supabase**:
   ```powershell
   cd backend
   npx.cmd prisma generate
   npx.cmd tsx prisma/seed.ts
   ```
