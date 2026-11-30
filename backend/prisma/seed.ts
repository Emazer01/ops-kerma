import {
  ActivityScope,
  ActivityStatus,
  ArchiveCategory,
  DateMode,
  ExecutionFormat,
  LocationScope,
  OrganizerOrigin,
  PrepDocumentCategory,
  PrismaClient,
  ReportStatus,
  ReviewDecision,
  RoleCode,
} from '@prisma/client';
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

async function main() {
  console.log('Memulai proses seed database OPERASIONAL KERMA...');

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

  // 2. Users
  const adminPassword = await bcrypt.hash('Admin123!', 12);
  const stafPassword = await bcrypt.hash('Staf123!', 12);
  const kabidPassword = await bcrypt.hash('Kabid123!', 12);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@kerma.go.id' },
    update: { fullName: 'Kolonel Adm. Hendra Wijaya', roleId: roleMap.get(RoleCode.ADMIN)! },
    create: {
      email: 'admin@kerma.go.id',
      passwordHash: adminPassword,
      fullName: 'Kolonel Adm. Hendra Wijaya',
      nip: '197804122003121001',
      rank: 'Kolonel',
      position: 'Administrator Utama Sistem Kerma',
      unit: 'Pusat Sistem Informasi & Kerma',
      phone: '+62 812-8000-0001',
      roleId: roleMap.get(RoleCode.ADMIN)!,
    },
  });

  const stafUser = await prisma.user.upsert({
    where: { email: 'staf@kerma.go.id' },
    update: { fullName: 'Mayor Laut (P) Aditya Pratama', roleId: roleMap.get(RoleCode.STAF)! },
    create: {
      email: 'staf@kerma.go.id',
      passwordHash: stafPassword,
      fullName: 'Mayor Laut (P) Aditya Pratama',
      nip: '198607152010121004',
      rank: 'Mayor',
      position: 'Perwira Staf Operasional Kerma',
      unit: 'Bidang Kerja Sama Luar Negeri',
      phone: '+62 812-8000-0002',
      roleId: roleMap.get(RoleCode.STAF)!,
    },
  });

  const kabidUser = await prisma.user.upsert({
    where: { email: 'kabid@kerma.go.id' },
    update: { fullName: 'Brigjen TNI (Purn) / Kabid Kusuma Negara', roleId: roleMap.get(RoleCode.KABID)! },
    create: {
      email: 'kabid@kerma.go.id',
      passwordHash: kabidPassword,
      fullName: 'Kolonel Sus. Dr. Kusuma Negara, M.Si.',
      nip: '197509201999031002',
      rank: 'Kolonel',
      position: 'Kepala Bidang Kerja Sama Operasional',
      unit: 'Direktorat Kerja Sama Strategis',
      phone: '+62 812-8000-0003',
      roleId: roleMap.get(RoleCode.KABID)!,
    },
  });

  // 3. Countries
  const countryMap = new Map<string, string>();
  for (const c of COUNTRIES) {
    const country = await prisma.country.upsert({
      where: { iso2: c.iso2 },
      update: { name: c.name, iso3: c.iso3, region: c.region },
      create: c,
    });
    countryMap.set(c.iso2, country.id);
  }

  // 4. Activity Types (5 default options)
  const activityTypesData = [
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

  const typeMap = new Map<string, string>();
  for (const t of activityTypesData) {
    const rec = await prisma.activityType.upsert({
      where: { code: t.code },
      update: t,
      create: t,
    });
    typeMap.set(t.code, rec.id);
  }

  // 5. Locations & Venues
  const locationDefs = [
    { iso2: 'ID', province: 'DKI Jakarta', city: 'Jakarta Pusat', venue: 'Gedung Utama Kerma Lt. 3', address: 'Jl. Medan Merdeka Barat No. 14, Jakarta Pusat' },
    { iso2: 'ID', province: 'Bali', city: 'Badung (Nusa Dua)', venue: 'Bali International Convention Centre', address: 'Kawasan Pariwisata Nusa Dua, Bali' },
    { iso2: 'SG', province: 'Central Region', city: 'Singapura', venue: 'Changi Command & Staff Centre', address: '110 Tanah Merah Coast Rd, Singapura' },
    { iso2: 'JP', province: 'Tokyo', city: 'Tokyo', venue: 'Ichigaya Defense Complex', address: '5-1 Ichigayahonmuracho, Shinjuku, Tokyo' },
    { iso2: 'AU', province: 'ACT', city: 'Canberra', venue: 'Russell Offices Auditorium', address: 'Russell Dr, Canberra ACT 2600' },
    { iso2: 'US', province: 'Virginia', city: 'Washington D.C. / Arlington', venue: 'Joint Cyber Operations Center', address: 'Arlington, VA 22202, USA' },
    { iso2: 'CH', province: 'Geneva', city: 'Jenewa', venue: 'Palais des Nations Conference Room XII', address: 'Av. de la Paix 14, 1211 Genève' },
    { iso2: 'MY', province: 'Wilayah Persekutuan', city: 'Kuala Lumpur', venue: 'Wisma Pertahanan Kuala Lumpur', address: 'Jalan Padang Tembak, 50634 Kuala Lumpur' },
  ];

  const locMap = new Map<string, { locationId: string; venueId: string; province: string; city: string; venueName: string; address: string; countryId: string }>();
  for (const l of locationDefs) {
    const countryId = countryMap.get(l.iso2)!;
    const loc = await prisma.location.upsert({
      where: {
        countryId_province_city: { countryId, province: l.province, city: l.city },
      },
      update: {},
      create: { countryId, province: l.province, city: l.city },
    });

    let venue = await prisma.venue.findFirst({ where: { locationId: loc.id, name: l.venue } });
    if (!venue) {
      venue = await prisma.venue.create({
        data: { locationId: loc.id, name: l.venue, address: l.address },
      });
    }
    locMap.set(l.city, {
      locationId: loc.id,
      venueId: venue.id,
      province: l.province,
      city: l.city,
      venueName: l.venue,
      address: l.address,
      countryId,
    });
  }

  // 6. Master Personnel
  const personnelData = [
    { fullName: 'Kolonel Sus. Dr. Kusuma Negara, M.Si.', nip: '197509201999031002', rank: 'Kolonel', position: 'Kepala Bidang Kerma', unit: 'Bidang Kerma Strategis', email: 'kusuma@kerma.go.id', phone: '0811100001' },
    { fullName: 'Letkol Inf. Bagus Setiawan, S.Sos.', nip: '198103112005011003', rank: 'Letnan Kolonel', position: 'Kasi Kerja Sama Bilateral', unit: 'Subbid Bilateral Asia-Pasifik', email: 'bagus@kerma.go.id', phone: '0811100002' },
    { fullName: 'Mayor Laut (P) Aditya Pratama', nip: '198607152010121004', rank: 'Mayor', position: 'Perwira Staf Operasional', unit: 'Bidang Kerja Sama Luar Negeri', email: 'aditya@kerma.go.id', phone: '0811100003' },
    { fullName: 'Mayor Lek. Ratna Dewi Anggraini, M.T.', nip: '198711022011012005', rank: 'Mayor', position: 'Analis Keamanan Siber', unit: 'Satuan Siber & Sandi', email: 'ratna@kerma.go.id', phone: '0811100004' },
    { fullName: 'Kapten Czi. Dimas Prakoso', nip: '199004222014021006', rank: 'Kapten', position: 'Perwira Protokol & Logistik', unit: 'Bagian Protokol Kerma', email: 'dimas@kerma.go.id', phone: '0811100005' },
    { fullName: 'Kapten Adm. Siti Rahmawati, S.I.P.', nip: '199108182015032007', rank: 'Kapten', position: 'Analis Hubungan Internasional', unit: 'Subbid Multilateral', email: 'siti@kerma.go.id', phone: '0811100006' },
    { fullName: 'Lettu Sus. Fajar Nugroho, S.Kom.', nip: '199402102018011008', rank: 'Letnan Satu', position: 'Staf Teknis Pertukaran Data', unit: 'Satuan Siber & Sandi', email: 'fajar@kerma.go.id', phone: '0811100007' },
    { fullName: 'PNS IV/a Budi Santoso, M.H.', nip: '198305192008121009', rank: 'Pembina', position: 'Perancang Perjanjian Kerma', unit: 'Bagian Hukum & Perjanjian', email: 'budi@kerma.go.id', phone: '0811100008' },
  ];

  const personnelList = [];
  for (const p of personnelData) {
    const rec = await prisma.personnel.upsert({
      where: { nip: p.nip },
      update: p,
      create: p,
    });
    personnelList.push(rec);
  }

  // 7. Master Counterparts
  const counterpartDefs = [
    { name: 'Cyber Security Agency of Singapore (CSA)', iso2: 'SG', institution: 'Ministry of Digital Development and Information', organization: 'CSA Singapore', counterpartType: 'Lembaga Pemerintah Luar Negeri', contactPerson: 'Director Tan Wei Ming', notes: 'Mitra strategis pertukaran intelijen ancaman siber regional.' },
    { name: 'Australian Signals Directorate (ASD)', iso2: 'AU', institution: 'Department of Defence Australia', organization: 'ASD Canberra', counterpartType: 'Instansi Pertahanan & Siber Asing', contactPerson: 'Ms. Claire Henderson', notes: 'Kerja sama bilateral pertahanan siber dan pelatihan teknis.' },
    { name: 'National Center of Incident Readiness (NISC)', iso2: 'JP', institution: 'Cabinet Secretariat of Japan', organization: 'NISC Tokyo', counterpartType: 'Lembaga Pemerintah Luar Negeri', contactPerson: 'Kenji Takahashi', notes: 'Dialog tahunan keamanan infrastruktur kritis.' },
    { name: 'UN Office for Disarmament Affairs (UNODA)', iso2: 'CH', institution: 'United Nations Secretariat', organization: 'UNODA Geneva', counterpartType: 'Organisasi Internasional', contactPerson: 'Dr. Elena Rostova', notes: 'Forum multilateral norma siber dan keamanan internasional.' },
    { name: 'BSSN (Badan Siber dan Sandi Negara)', iso2: 'ID', institution: 'Pemerintah Republik Indonesia', organization: 'BSSN RI', counterpartType: 'Instansi Pemerintah Dalam Negeri', contactPerson: 'Direktur Kerma BSSN', notes: 'Koordinasi pengamanan siber nasional lintas instansi.' },
    { name: 'Kementerian Luar Negeri RI (Dit. Polkam)', iso2: 'ID', institution: 'Kementerian Luar Negeri', organization: 'Ditjen Multilateral / Polkam', counterpartType: 'Kementerian Dalam Negeri', contactPerson: 'Sekretaris Direktorat', notes: 'Koordinasi diplomasi pertahanan dan perjanjian internasional.' },
    { name: 'US Cyber Command (USCYBERCOM) Liaison', iso2: 'US', institution: 'US Department of Defense', organization: 'USCYBERCOM', counterpartType: 'Instansi Pertahanan & Siber Asing', contactPerson: 'Col. Marcus Vance', notes: 'Latihan bersama dan pertukaran informasi taktis.' },
    { name: 'National Cyber Security Agency (NACSA)', iso2: 'MY', institution: 'Prime Minister Department Malaysia', organization: 'NACSA Malaysia', counterpartType: 'Lembaga Pemerintah Luar Negeri', contactPerson: 'Dato Ahmad Fauzi', notes: 'Kerja sama bilateral kawasan Selat Malaka & ASEAN.' },
  ];

  const counterpartMap = new Map<string, string>();
  for (const cp of counterpartDefs) {
    const existing = await prisma.counterpart.findFirst({ where: { name: cp.name } });
    if (existing) {
      counterpartMap.set(cp.name, existing.id);
    } else {
      const created = await prisma.counterpart.create({
        data: {
          name: cp.name,
          countryId: countryMap.get(cp.iso2)!,
          institution: cp.institution,
          organization: cp.organization,
          counterpartType: cp.counterpartType,
          contactPerson: cp.contactPerson,
          notes: cp.notes,
        },
      });
      counterpartMap.set(cp.name, created.id);
    }
  }

  // 8. Seed Sample Activities if none exist
  const existingCount = await prisma.activity.count();
  if (existingCount === 0) {
    const now = new Date();
    const addDays = (days: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + days);
      return d;
    };

    const jkt = locMap.get('Jakarta Pusat')!;
    const bali = locMap.get('Badung (Nusa Dua)')!;
    const sg = locMap.get('Singapura')!;
    const tokyo = locMap.get('Tokyo')!;
    const canberra = locMap.get('Canberra')!;
    const geneva = locMap.get('Jenewa')!;

    // Activity 1: Completed (Foreign organizer, held in Indonesia) with approved report
    const act1 = await prisma.activity.create({
      data: {
        title: 'Bilateral Cyber Threat Intelligence Exchange RI – Singapura',
        activityTypeId: typeMap.get('DISKUSI_INTELIJEN_SIBER')!,
        description: 'Pertemuan pertukaran analisis ancaman siber kawasan ASEAN dan penyusunan protokol respon insiden lintas negara.',
        organizerInstitution: 'Cyber Security Agency of Singapore (CSA) & Kerma RI',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.LUAR_NEGERI,
        locationScope: LocationScope.INDONESIA,
        executionFormat: ExecutionFormat.OFFLINE,
        locationCountryId: jkt.countryId,
        locationId: jkt.locationId,
        venueId: jkt.venueId,
        locationProvince: jkt.province,
        locationCity: jkt.city,
        locationAddress: jkt.address,
        venueName: jkt.venueName,
        dateMode: DateMode.DATE_RANGE,
        startDate: addDays(-18),
        endDate: addDays(-17),
        startTime: '09:00',
        endTime: '16:30',
        timezone: 'Asia/Jakarta',
        notes: 'Delegasi Singapura berjumlah 6 orang.',
        preparationInstructions: 'Siapkan ruang rapat steril dan bahan paparan ancaman APT Q4.',
        status: ActivityStatus.COMPLETED,
        createdById: stafUser.id,
        updatedById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[0].id, isPic: true, roleInActivity: 'Ketua Delegasi / PIC' },
            { personnelId: personnelList[3].id, isPic: false, roleInActivity: 'Narasumber Teknis Siber' },
            { personnelId: personnelList[6].id, isPic: false, roleInActivity: 'Notulis & Staf Teknis' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('Cyber Security Agency of Singapore (CSA)')!, isPrimary: true, roleNotes: 'Delegasi Utama' },
            { counterpartId: counterpartMap.get('BSSN (Badan Siber dan Sandi Negara)')!, isPrimary: false, roleNotes: 'Pendamping Nasional' },
          ],
        },
      },
    });

    await prisma.activityReport.create({
      data: {
        activityId: act1.id,
        reportStatus: ReportStatus.LAPORAN_LENGKAP,
        executionSummary: 'Pertemuan berlangsung selama 2 hari dengan pembahasan 4 agenda utama pertukaran indikator kompromi (IoC) dan mekanisme eskalasi insiden.',
        results: 'Disepakati Point of Contact (PoC) 24/7 dan jadwal latihan tabletop kuartal berikutnya.',
        conclusions: 'Sinergi pertukaran intelijen siber RI–Singapura berjalan sangat produktif dan konstruktif.',
        followUp: 'Penandatanganan SOP Pertukaran IoC pada pertemuan teknis bulan depan.',
        requiresFollowUp: true,
        submittedAt: addDays(-14),
        approvedAt: addDays(-12),
        createdById: stafUser.id,
        updatedById: stafUser.id,
      },
    });

    await prisma.activityReview.create({
      data: {
        activityId: act1.id,
        reviewerId: kabidUser.id,
        decision: ReviewDecision.APPROVED,
        notes: 'Laporan lengkap dan terstruktur dengan baik. Segera tindak lanjuti penyusunan SOP IoC.',
      },
    });

    await prisma.activityTimeline.createMany({
      data: [
        { activityId: act1.id, actorId: stafUser.id, eventType: 'CREATED', title: 'Rencana kegiatan dibuat', description: 'Rencana bilateral dibuat oleh Staf Operasional.' },
        { activityId: act1.id, actorId: stafUser.id, eventType: 'STATUS_CHANGED', title: 'Status diubah menjadi Completed', description: 'Kegiatan telah selesai dilaksanakan.' },
        { activityId: act1.id, actorId: kabidUser.id, eventType: 'REVIEW_APPROVED', title: 'Laporan Disetujui (Laporan Lengkap)', description: 'Kabid menyetujui laporan hasil pelaksanaan.' },
      ],
    });

    // Activity 2: Completed needing report / revision (Domestic organizer, held abroad)
    const act2 = await prisma.activity.create({
      data: {
        title: 'Puldata Pengamanan Infrastruktur Kritis & Siber – Tokyo',
        activityTypeId: typeMap.get('PULDATA')!,
        description: 'Kunjungan kerja pengumpulan data mekanisme ketahanan siber sektor energi dan perhubungan di Jepang.',
        organizerInstitution: 'Direktorat Kerja Sama Strategis',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.DALAM_NEGERI,
        locationScope: LocationScope.LUAR_INDONESIA,
        executionFormat: ExecutionFormat.OFFLINE,
        locationCountryId: tokyo.countryId,
        locationId: tokyo.locationId,
        venueId: tokyo.venueId,
        locationProvince: tokyo.province,
        locationCity: tokyo.city,
        locationAddress: tokyo.address,
        venueName: tokyo.venueName,
        dateMode: DateMode.DATE_RANGE,
        startDate: addDays(-8),
        endDate: addDays(-5),
        startTime: '08:30',
        endTime: '17:00',
        timezone: 'Asia/Tokyo',
        notes: 'Membawa surat tugas diplomatik.',
        status: ActivityStatus.COMPLETED,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[1].id, isPic: true, roleInActivity: 'Ketua Tim Puldata' },
            { personnelId: personnelList[2].id, isPic: false, roleInActivity: 'Sekretaris Tim' },
            { isExternal: true, externalName: 'Dr. Aris Munandar', externalRank: 'Ahli Madya', externalPosition: 'Peneliti Siber', externalInstitution: 'BRIN', isPic: false, roleInActivity: 'Tenaga Ahli Eksternal' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('National Center of Incident Readiness (NISC)')!, isPrimary: true },
          ],
        },
      },
    });

    await prisma.activityReport.create({
      data: {
        activityId: act2.id,
        reportStatus: ReportStatus.MENUNGGU_REVIEW,
        executionSummary: 'Tim melaksanakan kunjungan ke NISC Tokyo dan pusat pemantauan infrastruktur kritis.',
        results: 'Diperoleh 3 model kerangka tata kelola CSIRT sektoral yang dapat diadaptasi.',
        conclusions: 'Rekomendasi penguatan koordinasi lintas sektor nasional.',
        followUp: 'Paparan hasil puldata kepada pimpinan.',
        requiresFollowUp: true,
        submittedAt: addDays(-2),
        createdById: stafUser.id,
      },
    });

    await prisma.activityTimeline.create({
      data: { activityId: act2.id, actorId: stafUser.id, eventType: 'REPORT_SUBMITTED', title: 'Laporan diajukan untuk review', description: 'Menunggu persetujuan Kepala Bidang.' },
    });

    // Activity 3: Completed without report yet (for Attention Required)
    const act3 = await prisma.activity.create({
      data: {
        title: 'Courtesy Call Delegasi Australian Signals Directorate (ASD)',
        activityTypeId: typeMap.get('COURTESY_CALL')!,
        description: 'Kunjungan kehormatan delegasi pimpinan ASD Australia membahas agenda latihan siber tahunan.',
        organizerInstitution: 'Australian Signals Directorate (ASD)',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.LUAR_NEGERI,
        locationScope: LocationScope.INDONESIA,
        executionFormat: ExecutionFormat.OFFLINE,
        locationCountryId: jkt.countryId,
        locationId: jkt.locationId,
        venueId: jkt.venueId,
        locationProvince: jkt.province,
        locationCity: jkt.city,
        locationAddress: jkt.address,
        venueName: jkt.venueName,
        dateMode: DateMode.SINGLE_DATE,
        startDate: addDays(-3),
        endDate: addDays(-3),
        startTime: '10:00',
        endTime: '12:00',
        timezone: 'Asia/Jakarta',
        status: ActivityStatus.COMPLETED,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[0].id, isPic: true, roleInActivity: 'Pejabat Penerima' },
            { personnelId: personnelList[4].id, isPic: false, roleInActivity: 'Protokol' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('Australian Signals Directorate (ASD)')!, isPrimary: true },
          ],
        },
      },
    });

    await prisma.activityReport.create({
      data: {
        activityId: act3.id,
        reportStatus: ReportStatus.BELUM_DILAPORKAN,
        createdById: stafUser.id,
      },
    });

    // Activity 4: On Going (International Org in Indonesia)
    await prisma.activity.create({
      data: {
        title: 'Workshop Regional Norma Keamanan Siber PBB (UNODA)',
        activityTypeId: typeMap.get('TRAINING_COURSE')!,
        description: 'Pelatihan dan lokakarya implementasi 11 norma perilaku negara bertanggung jawab di ruang siber.',
        organizerInstitution: 'UN Office for Disarmament Affairs (UNODA)',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.ORGANISASI_INTERNASIONAL,
        locationScope: LocationScope.INDONESIA,
        executionFormat: ExecutionFormat.HYBRID,
        locationCountryId: bali.countryId,
        locationId: bali.locationId,
        venueId: bali.venueId,
        locationProvince: bali.province,
        locationCity: bali.city,
        locationAddress: bali.address,
        venueName: bali.venueName,
        dateMode: DateMode.DATE_RANGE,
        startDate: addDays(0),
        endDate: addDays(2),
        startTime: '09:00',
        endTime: '17:00',
        timezone: 'Asia/Makassar',
        status: ActivityStatus.ON_GOING,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[5].id, isPic: true, roleInActivity: 'PIC Delegasi RI' },
            { personnelId: personnelList[7].id, isPic: false, roleInActivity: 'Tim Hukum Internasional' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('UN Office for Disarmament Affairs (UNODA)')!, isPrimary: true },
            { counterpartId: counterpartMap.get('Kementerian Luar Negeri RI (Dit. Polkam)')!, isPrimary: false },
          ],
        },
      },
    });

    // Activity 5: Upcoming Ready (Approaching in 3 days)
    await prisma.activity.create({
      data: {
        title: 'Rapat Koordinasi Terpadu Pengamanan Siber Nasional',
        activityTypeId: typeMap.get('DISKUSI_INTELIJEN_SIBER')!,
        description: 'Koordinasi lintas kementerian/lembaga terkait kesiapan pengamanan sistem elektronik strategis.',
        organizerInstitution: 'BSSN & Direktorat Kerma',
        scope: ActivityScope.DALAM_NEGERI,
        organizerOrigin: OrganizerOrigin.DALAM_NEGERI,
        locationScope: LocationScope.INDONESIA,
        executionFormat: ExecutionFormat.OFFLINE,
        locationCountryId: jkt.countryId,
        locationId: jkt.locationId,
        venueId: jkt.venueId,
        locationProvince: jkt.province,
        locationCity: jkt.city,
        locationAddress: jkt.address,
        venueName: jkt.venueName,
        dateMode: DateMode.SINGLE_DATE,
        startDate: addDays(3),
        endDate: addDays(3),
        startTime: '13:30',
        endTime: '16:00',
        timezone: 'Asia/Jakarta',
        preparationInstructions: 'Konfirmasi kehadiran pejabat eselon II BSSN dan Kemenlu.',
        status: ActivityStatus.READY,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[2].id, isPic: true, roleInActivity: 'PIC Pelaksana' },
            { personnelId: personnelList[3].id, isPic: false, roleInActivity: 'Paparan Teknis' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('BSSN (Badan Siber dan Sandi Negara)')!, isPrimary: true },
          ],
        },
      },
    });

    // Activity 6: Upcoming Preparation (Singapore)
    await prisma.activity.create({
      data: {
        title: 'Joint Cyber Defense Exercise Planning Conference',
        activityTypeId: typeMap.get('TRAINING_COURSE')!,
        description: 'Konferensi perencanaan skenario latihan pertahanan siber bersama.',
        organizerInstitution: 'CSA Singapore',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.LUAR_NEGERI,
        locationScope: LocationScope.LUAR_INDONESIA,
        executionFormat: ExecutionFormat.OFFLINE,
        locationCountryId: sg.countryId,
        locationId: sg.locationId,
        venueId: sg.venueId,
        locationProvince: sg.province,
        locationCity: sg.city,
        locationAddress: sg.address,
        venueName: sg.venueName,
        dateMode: DateMode.DATE_RANGE,
        startDate: addDays(10),
        endDate: addDays(12),
        startTime: '09:00',
        endTime: '16:00',
        timezone: 'Asia/Singapore',
        status: ActivityStatus.PREPARATION,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[3].id, isPic: true, roleInActivity: 'PIC Tim Teknis' },
            { personnelId: personnelList[6].id, isPic: false, roleInActivity: 'Perencana Skenario' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('Cyber Security Agency of Singapore (CSA)')!, isPrimary: true },
          ],
        },
      },
    });

    // Activity 7: Planned (UNODA Geneva, International Org abroad)
    await prisma.activity.create({
      data: {
        title: 'Sidang Kelompok Kerja Terbuka Keamanan Siber PBB',
        activityTypeId: typeMap.get('LAIN_LAIN')!,
        customActivityType: 'Sidang Multilateral Keamanan Siber',
        description: 'Partisipasi delegasi dalam sesi pembahasan laporan tahunan OEWG PBB.',
        organizerInstitution: 'UNODA',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.ORGANISASI_INTERNASIONAL,
        locationScope: LocationScope.LUAR_INDONESIA,
        executionFormat: ExecutionFormat.HYBRID,
        locationCountryId: geneva.countryId,
        locationId: geneva.locationId,
        venueId: geneva.venueId,
        locationProvince: geneva.province,
        locationCity: geneva.city,
        locationAddress: geneva.address,
        venueName: geneva.venueName,
        dateMode: DateMode.DATE_RANGE,
        startDate: addDays(22),
        endDate: addDays(25),
        startTime: '10:00',
        endTime: '18:00',
        timezone: 'Europe/Zurich',
        status: ActivityStatus.PLANNED,
        createdById: stafUser.id,
        personnel: {
          create: [
            { personnelId: personnelList[5].id, isPic: true, roleInActivity: 'Delegasi Tetap' },
            { personnelId: personnelList[7].id, isPic: false, roleInActivity: 'Penasihat Hukum' },
          ],
        },
        counterparts: {
          create: [
            { counterpartId: counterpartMap.get('UN Office for Disarmament Affairs (UNODA)')!, isPrimary: true },
          ],
        },
      },
    });

    // Activity 8: Postponed
    await prisma.activity.create({
      data: {
        title: 'Dialog Strategis Kerma Pertahanan Siber Canberra',
        activityTypeId: typeMap.get('DISKUSI_INTELIJEN_SIBER')!,
        description: 'Penyelarasan agenda kerja sama intelijen siber tahun anggaran mendatang.',
        organizerInstitution: 'Department of Defence Australia',
        scope: ActivityScope.LUAR_NEGERI,
        organizerOrigin: OrganizerOrigin.LUAR_NEGERI,
        locationScope: LocationScope.LUAR_INDONESIA,
        executionFormat: ExecutionFormat.ONLINE,
        locationCountryId: canberra.countryId,
        locationId: canberra.locationId,
        venueId: canberra.venueId,
        locationProvince: canberra.province,
        locationCity: canberra.city,
        locationAddress: canberra.address,
        venueName: canberra.venueName,
        dateMode: DateMode.SINGLE_DATE,
        startDate: addDays(15),
        endDate: addDays(15),
        startTime: '10:00',
        endTime: '12:00',
        timezone: 'Australia/Sydney',
        notes: 'Ditunda menunggu penyesuaian jadwal delegasi Australia.',
        status: ActivityStatus.POSTPONED,
        createdById: stafUser.id,
        personnel: {
          create: [{ personnelId: personnelList[1].id, isPic: true, roleInActivity: 'PIC' }],
        },
        counterparts: {
          create: [{ counterpartId: counterpartMap.get('Australian Signals Directorate (ASD)')!, isPrimary: true }],
        },
      },
    });

    // 9. Seed Counterpart Archives
    const arch1 = await prisma.counterpartArchive.create({
      data: {
        title: 'Laporan Analisis Lanskap Ancaman Siber Regional ASEAN Q4',
        counterpartId: counterpartMap.get('Cyber Security Agency of Singapore (CSA)'),
        counterpartName: 'Cyber Security Agency of Singapore (CSA)',
        countryId: countryMap.get('SG')!,
        institution: 'Ministry of Digital Development and Information',
        category: ArchiveCategory.LAPORAN_INFORMASI_COUNTERPART,
        reportDate: addDays(-15),
        relatedActivityDate: addDays(-18),
        informationSource: 'Pertukaran Resmi Bilateral RI–Singapura',
        summary: 'Ringkasan tren serangan ransomware dan aktor ancaman persisten tingkat lanjut yang menargetkan infrastruktur publik di Asia Tenggara.',
        tags: ['siber', 'asean', 'singapura', 'threat-intel'],
        notes: 'Dokumen berklasifikasi terbatas internal Kerma.',
        createdById: stafUser.id,
      },
    });

    await prisma.archiveActivityRelation.create({
      data: {
        archiveId: arch1.id,
        activityId: act1.id,
        notes: 'Dokumen informasi pendukung yang dibahas dalam pertemuan bilateral.',
      },
    });

    await prisma.counterpartArchive.create({
      data: {
        title: 'Laporan Kunjungan Teknis Tata Kelola Infrastruktur Kritis Jepang',
        counterpartId: counterpartMap.get('National Center of Incident Readiness (NISC)'),
        counterpartName: 'National Center of Incident Readiness (NISC)',
        countryId: countryMap.get('JP')!,
        institution: 'Cabinet Secretariat of Japan',
        category: ArchiveCategory.LAPORAN_KUNJUNGAN,
        reportDate: addDays(-4),
        relatedActivityDate: addDays(-8),
        informationSource: 'Hasil Puldata Tim Tokyo',
        summary: 'Dokumentasi arsitektur koordinasi NISC dalam perlindungan sektor energi, telekomunikasi, dan transportasi.',
        tags: ['jepang', 'puldata', 'infrastruktur-kritis'],
        createdById: stafUser.id,
        activityRelations: {
          create: { activityId: act2.id, notes: 'Hasil langsung kegiatan Puldata Tokyo.' },
        },
      },
    });

    // 10. Notifications
    await prisma.notification.create({
      data: {
        userId: kabidUser.id,
        type: 'REPORT_PENDING_REVIEW',
        title: 'Laporan Menunggu Review',
        message: 'Laporan kegiatan "Puldata Pengamanan Infrastruktur Kritis & Siber – Tokyo" telah diajukan untuk review Kabid.',
        link: `/history/${act2.id}`,
      },
    });

    await prisma.notification.create({
      data: {
        userId: stafUser.id,
        type: 'REPORT_MISSING',
        title: 'Laporan Kegiatan Belum Diisi',
        message: 'Kegiatan "Courtesy Call Delegasi Australian Signals Directorate (ASD)" telah selesai namun belum memiliki laporan.',
        link: `/history/${act3.id}`,
      },
    });

    // 11. System Settings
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

    // 12. Initial Audit Log
    await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        userEmail: adminUser.email,
        userRole: 'ADMIN',
        action: 'SYSTEM_SEED',
        entity: 'System',
        details: { message: 'Inisialisasi data awal OPERASIONAL KERMA berhasil.' },
      },
    });
  }

  console.log('Seed OPERASIONAL KERMA selesai dengan sukses.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
