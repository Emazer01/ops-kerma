# System Architecture — OPERASIONAL KERMA

## 1. Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
    User["Pengguna (Admin / Staf / Kabid)"] -->|HTTPS / Browser| Next["Frontend: Next.js 15 + React + Tailwind + FullCalendar + Recharts"]
    Next -->|REST API + JWT Bearer| Express["Backend: Node.js + Express + TypeScript"]
    subgraph BackendLayers ["Backend Modular Architecture"]
        Middleware["Auth JWT + RBAC + Rate Limit + Helmet + Zod Validation + Multer"]
        Services["Domain Services: Activities, History, Archives, Dashboard, Reports, Audit, Timeline, Notifications"]
        Storage["Storage Abstraction Layer"]
        Middleware --> Services
        Services --> Storage
    end
    Express --> Middleware
    Services -->|Prisma ORM| PG[("PostgreSQL 17 Database")]
    Storage -->|Dev: STORAGE_DRIVER=local| LocalFS[("Private Local Storage ./uploads")]
    Storage -->|Prod: STORAGE_DRIVER=s3| S3[("S3-Compatible Object Storage")]
```

---

## 2. Struktur Folder Proyek

```text
ops-kerma/
├── docs/                       # Dokumentasi SRS, Arsitektur, ERD, API, UI/UX, Roadmap
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # 25 model PostgreSQL normalized dengan UUID
│   │   └── seed.ts             # Data awal roles, permissions, users, negara, master & sample
│   ├── uploads/                # Penyimpanan file privat (TIDAK diekspos via static URL)
│   └── src/
│       ├── config/             # env.ts, prisma.ts
│       ├── middleware/         # auth.ts, rbac.ts, validate.ts, upload.ts, errorHandler.ts
│       ├── services/           # storage.service.ts, audit.service.ts, timeline.service.ts, notification.service.ts
│       ├── modules/
│       │   ├── auth/           # Login, refresh token, profile, change password
│       │   ├── users/          # User CRUD, Role & Permission management
│       │   ├── master/         # ActivityTypes, Personnel, Counterparts, Countries, Locations, Venues
│       │   ├── dashboard/      # 7 KPIs, 6 chart aggregations, upcoming, recent, attention required
│       │   ├── activities/     # Activity CRUD, conflict detection, calendar feed, prep docs, reschedule
│       │   ├── history/        # History list, report upsert, submit, Kabid review, docs, photos, PDF/DOCX export
│       │   ├── archives/       # Counterpart archives CRUD, versioned docs, activity linking
│       │   ├── files/          # Authenticated RBAC file preview & download streaming
│       │   ├── reports/        # 9 operational recap reports + Excel & PDF export
│       │   ├── audit/          # Audit log viewer
│       │   ├── notifications/  # Notification feed & mark-read
│       │   └── settings/       # System settings
│       ├── app.ts
│       └── server.ts
└── frontend/
    └── src/
        ├── app/                # Next.js App Router pages
        ├── components/         # UI primitives, Layout (Sidebar/Topbar), ActivityForm, FilePreviewModal
        ├── context/            # AuthContext
        └── lib/                # api.ts, types.ts, constants.ts, utils.ts
```

---

## 3. Arsitektur Keamanan & Penyimpanan Dokumen

1. **Private Storage by Default**: Tidak ada file di `uploads/` yang dapat diakses melalui URL publik.
2. **Authenticated Streaming**: Semua preview (PDF iframe, galeri foto) dan download diproses melalui `/api/files/:bucket/:fileId/preview` atau `/download`, yang memverifikasi token JWT, memeriksa permission RBAC, dan menulis entri `DOWNLOAD` ke `audit_logs`.
3. **Storage Abstraction**: `StorageService` mendukung `LocalStorageProvider` untuk development dan `S3StorageProvider` (via `@aws-sdk/client-s3`) untuk production dengan pergantian melalui environment variable `STORAGE_DRIVER`.
4. **No External AI**: Tidak ada dokumen organisasi yang dikirim ke layanan pihak ketiga atau AI eksternal.
