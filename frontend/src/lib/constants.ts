import {
  ActivityScope,
  ActivityStatus,
  ArchiveCategory,
  ExecutionFormat,
  LocationScope,
  OrganizerOrigin,
  ReportStatus,
  RoleCode,
} from './types';

export const ACTIVITY_STATUS_META: Record<
  ActivityStatus,
  { label: string; badgeClass: string; calendarColor: string }
> = {
  DRAFT: { label: 'Draft', badgeClass: 'bg-slate-100 text-slate-700 border-slate-300', calendarColor: '#64748B' },
  PLANNED: { label: 'Planned', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200', calendarColor: '#2563EB' },
  PREPARATION: { label: 'Preparation', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200', calendarColor: '#B45309' },
  READY: { label: 'Ready', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200', calendarColor: '#059669' },
  ON_GOING: { label: 'On Going', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300', calendarColor: '#CA8A04' },
  COMPLETED: { label: 'Terlaksana', badgeClass: 'bg-green-100 text-green-800 border-green-300', calendarColor: '#16A34A' },
  POSTPONED: { label: 'Postponed', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300', calendarColor: '#EA580C' },
  CANCELLED: { label: 'Cancelled', badgeClass: 'bg-red-100 text-red-800 border-red-300', calendarColor: '#DC2626' },
};

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; badgeClass: string }
> = {
  BELUM_DILAPORKAN: { label: 'Belum Dilaporkan', badgeClass: 'bg-slate-100 text-slate-700 border-slate-300' },
  DRAFT_LAPORAN: { label: 'Draft Laporan', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  MENUNGGU_REVIEW: { label: 'Menunggu Review', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300' },
  LAPORAN_LENGKAP: { label: 'Laporan Lengkap', badgeClass: 'bg-green-100 text-green-800 border-green-300' },
  PERLU_REVISI: { label: 'Perlu Revisi', badgeClass: 'bg-red-100 text-red-800 border-red-300' },
};

export const SCOPE_LABELS: Record<ActivityScope, string> = {
  DALAM_NEGERI: 'Dalam Negeri',
  LUAR_NEGERI: 'Luar Negeri',
};

export const ORGANIZER_ORIGIN_LABELS: Record<OrganizerOrigin, string> = {
  DALAM_NEGERI: 'Dalam Negeri',
  LUAR_NEGERI: 'Luar Negeri',
  ORGANISASI_INTERNASIONAL: 'Organisasi Internasional',
  LAINNYA: 'Lainnya',
};

export const LOCATION_SCOPE_LABELS: Record<LocationScope, string> = {
  INDONESIA: 'Indonesia',
  LUAR_INDONESIA: 'Luar Indonesia',
};

export const EXECUTION_FORMAT_LABELS: Record<ExecutionFormat, string> = {
  OFFLINE: 'Offline (Tatap Muka)',
  ONLINE: 'Online (Daring)',
  HYBRID: 'Hybrid',
};

export const PREP_DOC_CATEGORIES = [
  { value: 'SURAT_UNDANGAN', label: 'Surat Undangan' },
  { value: 'TOR_KERANGKA_ACUAN', label: 'TOR / Kerangka Acuan' },
  { value: 'RUNDOWN_KEGIATAN', label: 'Rundown Kegiatan' },
  { value: 'SURAT_PERINTAH', label: 'Surat Perintah' },
  { value: 'DOKUMEN_COUNTERPART', label: 'Dokumen Counterpart' },
  { value: 'LAINNYA', label: 'Dokumen Pendukung Lainnya' },
];

export const REPORT_DOC_CATEGORIES = [
  { value: 'LAPORAN_PELAKSANAAN', label: 'Laporan Pelaksanaan Kegiatan' },
  { value: 'LAPORAN_HASIL', label: 'Laporan Hasil Kegiatan' },
  { value: 'NOTULENSI', label: 'Notulensi' },
  { value: 'EXECUTIVE_SUMMARY', label: 'Executive Summary' },
  { value: 'DOKUMEN_TINDAK_LANJUT', label: 'Dokumen Tindak Lanjut' },
  { value: 'LAINNYA', label: 'Dokumen Pendukung Lainnya' },
];

export const PHOTO_CATEGORIES = [
  { value: 'FOTO_KEGIATAN', label: 'Foto Kegiatan' },
  { value: 'FOTO_PERTEMUAN', label: 'Foto Pertemuan' },
  { value: 'FOTO_BERSAMA', label: 'Foto Bersama' },
  { value: 'DOKUMENTASI_LAINNYA', label: 'Dokumentasi Lainnya' },
];

export const ARCHIVE_CATEGORY_LABELS: Record<ArchiveCategory, string> = {
  LAPORAN_INFORMASI_COUNTERPART: 'Laporan Informasi Counterpart',
  LAPORAN_KUNJUNGAN: 'Laporan Kunjungan',
  LAPORAN_PERTEMUAN: 'Laporan Pertemuan',
  LAPORAN_KERJA_SAMA: 'Laporan Kerja Sama',
  LAPORAN_TRAINING_COURSE: 'Laporan Training / Course',
  LAPORAN_KEGIATAN_INTERNASIONAL: 'Laporan Kegiatan Internasional',
  LAIN_LAIN: 'Lain-lain',
};

export const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: 'Super Admin',
  STAF: 'Staf Operasional',
  KABID: 'Kepala Bidang',
};

export const TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Jayapura',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/Zurich',
  'Europe/London',
  'America/New_York',
  'UTC',
];
