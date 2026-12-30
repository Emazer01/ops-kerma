import { PrismaClient, RoleCode } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS: Array<{ code: string; module: string; description: string }> = [
  { code: 'dashboard:read', module: 'Dashboard', description: 'Melihat dashboard monitoring' },
  { code: 'activity:read', module: 'Kegiatan', description: 'Melihat daftar dan detail rencana kegiatan' },
  { code: 'activity:create', module: 'Kegiatan', description: 'Membuat rencana kegiatan baru' },
  { code: 'activity:update', module: 'Kegiatan', description: 'Mengubah rencana kegiatan' },
  { code: 'activity:delete', module: 'Kegiatan', description: 'Menghapus rencana kegiatan' },
  { code: 'activity:duplicate', module: 'Kegiatan', description: 'Menduplikasi rencana kegiatan' },
  { code: 'activity:reschedule', module: 'Kalender', description: 'Mengubah jadwal dari kalender' },
  { code: 'activity:override_conflict', module: 'Kalender', description: 'Melakukan override peringatan konflik jadwal' },
  { code: 'document:upload', module: 'Dokumen', description: 'Mengunggah dokumen persiapan dan laporan' },
  { code: 'document:download', module: 'Dokumen', description: 'Mengunduh dan mempreview dokumen' },
  { code: 'document:delete', module: 'Dokumen', description: 'Menghapus dokumen' },
  { code: 'history:read', module: 'History', description: 'Melihat history dan hasil kegiatan' },
  { code: 'report:write', module: 'Laporan', description: 'Mengisi laporan hasil pelaksanaan kegiatan' },
  { code: 'report:submit', module: 'Laporan', description: 'Mengajukan laporan untuk review' },
  { code: 'report:review', module: 'Laporan', description: 'Melakukan review, koreksi, dan persetujuan laporan' },
  { code: 'report:export', module: 'Laporan', description: 'Mengekspor laporan Excel, PDF, dan DOCX' },
  { code: 'documentation:upload', module: 'Dokumentasi', description: 'Mengunggah foto dokumentasi kegiatan' },
  { code: 'documentation:delete', module: 'Dokumentasi', description: 'Menghapus foto dokumentasi' },
  { code: 'archive:read', module: 'Arsip', description: 'Melihat arsip laporan informasi counterpart' },
  { code: 'archive:create', module: 'Arsip', description: 'Membuat arsip laporan counterpart baru' },
  { code: 'archive:update', module: 'Arsip', description: 'Mengubah arsip laporan counterpart' },
  { code: 'archive:delete', module: 'Arsip', description: 'Menghapus arsip laporan counterpart' },
  { code: 'master:read', module: 'Master Data', description: 'Melihat data master' },
  { code: 'master:write', module: 'Master Data', description: 'Mengelola data master' },
  { code: 'user:manage', module: 'Manajemen User', description: 'Mengelola akun pengguna dan hak akses' },
  { code: 'audit:read', module: 'Audit Log', description: 'Melihat catatan audit sistem' },
  { code: 'settings:manage', module: 'Pengaturan', description: 'Mengubah pengaturan sistem' },
];

const ROLE_PERMISSION_MAP: Record<RoleCode, string[]> = {
  ADMIN: PERMISSIONS.map((p) => p.code),
  STAF: [
    'dashboard:read',
    'activity:read',
    'activity:create',
    'activity:update',
    'activity:duplicate',
    'activity:reschedule',
    'document:upload',
    'document:download',
    'document:delete',
    'history:read',
    'report:write',
    'report:submit',
    'report:export',
    'documentation:upload',
    'documentation:delete',
    'archive:read',
    'archive:create',
    'archive:update',
    'master:read',
  ],
  KABID: [
    'dashboard:read',
    'activity:read',
    'activity:override_conflict',
    'document:download',
    'history:read',
    'report:review',
    'report:export',
    'archive:read',
    'master:read',
  ],
};

const COUNTRIES = [
  { iso2: 'ID', iso3: 'IDN', name: 'Indonesia', region: 'Asia Tenggara' },
  { iso2: 'SG', iso3: 'SGP', name: 'Singapura', region: 'Asia Tenggara' },
  { iso2: 'MY', iso3: 'MYS', name: 'Malaysia', region: 'Asia Tenggara' },
  { iso2: 'TH', iso3: 'THA', name: 'Thailand', region: 'Asia Tenggara' },
  { iso2: 'PH', iso3: 'PHL', name: 'Filipina', region: 'Asia Tenggara' },
  { iso2: 'VN', iso3: 'VNM', name: 'Vietnam', region: 'Asia Tenggara' },
  { iso2: 'BN', iso3: 'BRN', name: 'Brunei Darussalam', region: 'Asia Tenggara' },
  { iso2: 'KH', iso3: 'KHM', name: 'Kamboja', region: 'Asia Tenggara' },
  { iso2: 'LA', iso3: 'LAO', name: 'Laos', region: 'Asia Tenggara' },
  { iso2: 'MM', iso3: 'MMR', name: 'Myanmar', region: 'Asia Tenggara' },
  { iso2: 'TL', iso3: 'TLS', name: 'Timor Leste', region: 'Asia Tenggara' },
  { iso2: 'AU', iso3: 'AUS', name: 'Australia', region: 'Oseania' },
  { iso2: 'NZ', iso3: 'NZL', name: 'Selandia Baru', region: 'Oseania' },
  { iso2: 'PG', iso3: 'PNG', name: 'Papua Nugini', region: 'Oseania' },
  { iso2: 'JP', iso3: 'JPN', name: 'Jepang', region: 'Asia Timur' },
  { iso2: 'KR', iso3: 'KOR', name: 'Korea Selatan', region: 'Asia Timur' },
  { iso2: 'CN', iso3: 'CHN', name: 'Tiongkok', region: 'Asia Timur' },
  { iso2: 'TW', iso3: 'TWN', name: 'Taiwan', region: 'Asia Timur' },
  { iso2: 'IN', iso3: 'IND', name: 'India', region: 'Asia Selatan' },
  { iso2: 'PK', iso3: 'PAK', name: 'Pakistan', region: 'Asia Selatan' },
  { iso2: 'BD', iso3: 'BGD', name: 'Bangladesh', region: 'Asia Selatan' },
  { iso2: 'LK', iso3: 'LKA', name: 'Sri Lanka', region: 'Asia Selatan' },
  { iso2: 'SA', iso3: 'SAU', name: 'Arab Saudi', region: 'Timur Tengah' },
  { iso2: 'AE', iso3: 'ARE', name: 'Uni Emirat Arab', region: 'Timur Tengah' },
  { iso2: 'QA', iso3: 'QAT', name: 'Qatar', region: 'Timur Tengah' },
  { iso2: 'TR', iso3: 'TUR', name: 'Turki', region: 'Timur Tengah & Eropa' },
  { iso2: 'JO', iso3: 'JOR', name: 'Yordania', region: 'Timur Tengah' },
  { iso2: 'EG', iso3: 'EGY', name: 'Mesir', region: 'Afrika Utara' },
  { iso2: 'US', iso3: 'USA', name: 'Amerika Serikat', region: 'Amerika Utara' },
  { iso2: 'CA', iso3: 'CAN', name: 'Kanada', region: 'Amerika Utara' },
  { iso2: 'BR', iso3: 'BRA', name: 'Brasil', region: 'Amerika Selatan' },
  { iso2: 'GB', iso3: 'GBR', name: 'Inggris', region: 'Eropa Barat' },
  { iso2: 'FR', iso3: 'FRA', name: 'Prancis', region: 'Eropa Barat' },
  { iso2: 'DE', iso3: 'DEU', name: 'Jerman', region: 'Eropa Barat' },
  { iso2: 'NL', iso3: 'NLD', name: 'Belanda', region: 'Eropa Barat' },
  { iso2: 'BE', iso3: 'BEL', name: 'Belgia', region: 'Eropa Barat' },
  { iso2: 'CH', iso3: 'CHE', name: 'Swiss', region: 'Eropa Barat' },
  { iso2: 'IT', iso3: 'ITA', name: 'Italia', region: 'Eropa Selatan' },
  { iso2: 'ES', iso3: 'ESP', name: 'Spanyol', region: 'Eropa Selatan' },
  { iso2: 'PT', iso3: 'PRT', name: 'Portugal', region: 'Eropa Selatan' },
  { iso2: 'SE', iso3: 'SWE', name: 'Swedia', region: 'Eropa Utara' },
  { iso2: 'NO', iso3: 'NOR', name: 'Norwegia', region: 'Eropa Utara' },
  { iso2: 'DK', iso3: 'DNK', name: 'Denmark', region: 'Eropa Utara' },
  { iso2: 'FI', iso3: 'FIN', name: 'Finlandia', region: 'Eropa Utara' },
  { iso2: 'PL', iso3: 'POL', name: 'Polandia', region: 'Eropa Timur' },
  { iso2: 'RU', iso3: 'RUS', name: 'Rusia', region: 'Eropa Timur' },
  { iso2: 'UA', iso3: 'UKR', name: 'Ukraina', region: 'Eropa Timur' },
  { iso2: 'ZA', iso3: 'ZAF', name: 'Afrika Selatan', region: 'Afrika' },
  { iso2: 'MA', iso3: 'MAR', name: 'Maroko', region: 'Afrika Utara' },
  { iso2: 'KE', iso3: 'KEN', name: 'Kenya', region: 'Afrika Timur' },
];

const ACTIVITY_TYPES = [
  {
    code: 'DISKUSI_INTELIJEN_SIBER',
    name: 'Diskusi Kerja Sama Intelijen dan Siber',
    description: 'Pertemuan teknis dan strategis terkait pertukaran informasi intelijen dan keamanan siber.',
    color: '#1D3557',
    isOther: false,
    sortOrder: 1,
  },
  {
    code: 'COURTESY_CALL',
    name: 'Courtesy Call (CC)',
    description: 'Kunjungan kehormatan resmi pimpinan atau delegasi counterpart.',
    color: '#C5A45B',
    isOther: false,
    sortOrder: 2,
  },
  {
    code: 'TRAINING_COURSE',
    name: 'Training / Course',
    description: 'Pelatihan, kursus teknis, workshop, atau peningkatan kapasitas bersama.',
    color: '#16A34A',
    isOther: false,
    sortOrder: 3,
  },
  {
    code: 'PULDATA',
    name: 'Puldata (Kunjungan Kerja)',
    description: 'Pengumpulan data, peninjauan lapangan, atau kunjungan kerja operasional.',
    color: '#D97706',
    isOther: false,
    sortOrder: 4,
  },
  {
    code: 'LAIN_LAIN',
    name: 'Lain-lain',
    description: 'Jenis kegiatan kerja sama lainnya dengan penamaan manual.',
    color: '#64748B',
    isOther: true,
    sortOrder: 5,
  },
];

async function main() {
  console.log('Memulai proses seed data produksi OPERASIONAL KERMA...');

  // 1. Permissions & Roles
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  const roleDefs: Array<{ code: RoleCode; name: string; description: string }> = [
    {
      code: RoleCode.ADMIN,
      name: 'Super Admin',
      description: 'Administrator sistem dengan akses penuh ke seluruh modul dan pengaturan.',
    },
    {
      code: RoleCode.STAF,
      name: 'Staf Operasional',
      description: 'Pengelola rencana kegiatan, dokumen persiapan, pelaporan hasil, dokumentasi, dan arsip.',
    },
    {
      code: RoleCode.KABID,
      name: 'Kepala Bidang',
      description: 'Pengawas operasional, monitoring jadwal, dan reviewer/approver laporan kegiatan.',
    },
  ];

  const roleMap = new Map<RoleCode, string>();
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
    roleMap.set(r.code, role.id);

    const allowedCodes = ROLE_PERMISSION_MAP[r.code];
    for (const code of allowedCodes) {
      const permId = permByCode.get(code);
      if (permId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
          update: {},
          create: { roleId: role.id, permissionId: permId },
        });
      }
    }
  }

  // 2. Single Super Admin Account
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@kerma.go.id';
  const adminPasswordRaw = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';
  const adminPasswordHash = await bcrypt.hash(adminPasswordRaw, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      fullName: 'Super Admin',
      position: 'Administrator Sistem',
      unit: 'Operasional Kerma',
      nip: null,
      rank: null,
      phone: null,
      personnelId: null,
      roleId: roleMap.get(RoleCode.ADMIN)!,
      isActive: true,
      deletedAt: null,
    },
    create: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      fullName: 'Super Admin',
      position: 'Administrator Sistem',
      unit: 'Operasional Kerma',
      roleId: roleMap.get(RoleCode.ADMIN)!,
      isActive: true,
    },
  });

  // 3. Countries (Reference Data)
  for (const c of COUNTRIES) {
    await prisma.country.upsert({
      where: { iso2: c.iso2 },
      update: { name: c.name, iso3: c.iso3, region: c.region },
      create: c,
    });
  }

  // 4. Activity Types (5 Default Categories)
  for (const t of ACTIVITY_TYPES) {
    await prisma.activityType.upsert({
      where: { code: t.code },
      update: t,
      create: t,
    });
  }

  // 5. System Settings
  await prisma.systemSetting.upsert({
    where: { key: 'general' },
    update: {},
    create: {
      key: 'general',
      value: {
        organizationName: 'Direktorat Kerja Sama Strategis',
        systemTitle: 'OPERASIONAL KERMA',
        upcomingReminderDays: 7,
        maxUploadSizeMb: 25,
        archiveCategories: [
          'LAPORAN_INFORMASI_COUNTERPART',
          'LAPORAN_KUNJUNGAN',
          'LAPORAN_PERTEMUAN',
          'LAPORAN_KERJA_SAMA',
          'LAPORAN_TRAINING_COURSE',
          'LAPORAN_KEGIATAN_INTERNASIONAL',
          'LAIN_LAIN',
        ],
      },
      description: 'Pengaturan umum operasional aplikasi KERMA',
    },
  });

  console.log('Seed data produksi OPERASIONAL KERMA selesai dengan sukses.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
