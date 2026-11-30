export type RoleCode = 'ADMIN' | 'STAF' | 'KABID';

export type ActivityScope = 'DALAM_NEGERI' | 'LUAR_NEGERI';
export type OrganizerOrigin = 'DALAM_NEGERI' | 'LUAR_NEGERI' | 'ORGANISASI_INTERNASIONAL' | 'LAINNYA';
export type LocationScope = 'INDONESIA' | 'LUAR_INDONESIA';
export type ExecutionFormat = 'OFFLINE' | 'ONLINE' | 'HYBRID';
export type DateMode = 'SINGLE_DATE' | 'DATE_RANGE';

export type ActivityStatus =
  | 'DRAFT'
  | 'PLANNED'
  | 'PREPARATION'
  | 'READY'
  | 'ON_GOING'
  | 'COMPLETED'
  | 'POSTPONED'
  | 'CANCELLED';

export type ReportStatus =
  | 'BELUM_DILAPORKAN'
  | 'DRAFT_LAPORAN'
  | 'MENUNGGU_REVIEW'
  | 'LAPORAN_LENGKAP'
  | 'PERLU_REVISI';

export type ArchiveCategory =
  | 'LAPORAN_INFORMASI_COUNTERPART'
  | 'LAPORAN_KUNJUNGAN'
  | 'LAPORAN_PERTEMUAN'
  | 'LAPORAN_KERJA_SAMA'
  | 'LAPORAN_TRAINING_COURSE'
  | 'LAPORAN_KEGIATAN_INTERNASIONAL'
  | 'LAIN_LAIN';

export interface UserProfile {
  id: string;
  email: string;
  personnelId?: string | null;
  fullName: string;
  nip?: string | null;
  rank?: string | null;
  position?: string | null;
  bidang?: string | null;
  unit?: string | null;
  phone?: string | null;
  roleCode: RoleCode;
  roleName: string;
  permissions: string[];
  isActive?: boolean;
  lastLoginAt?: string | null;
}

export interface Country {
  id: string;
  iso2: string;
  iso3?: string | null;
  name: string;
  region?: string | null;
  isActive: boolean;
}

export interface LocationItem {
  id: string;
  countryId: string;
  province?: string | null;
  city: string;
  isActive: boolean;
  country: Country;
  venues?: VenueItem[];
}

export interface VenueItem {
  id: string;
  locationId: string;
  name: string;
  address?: string | null;
  isActive: boolean;
  location?: LocationItem;
}

export interface ActivityType {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  color: string;
  isOther: boolean;
  isActive: boolean;
  sortOrder: number;
  _count?: { activities: number };
}

export interface Personnel {
  id: string;
  fullName: string;
  nip?: string | null;
  rank?: string | null;
  position?: string | null;
  bidang?: string | null;
  unit?: string | null;
  email?: string | null;
  phone?: string | null;
  isActive: boolean;
}

export interface Counterpart {
  id: string;
  name: string;
  countryId: string;
  country: Country;
  institution?: string | null;
  organization?: string | null;
  counterpartType?: string | null;
  contactPerson?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
  isActive: boolean;
}

export interface FileRecord {
  id: string;
  category?: string;
  title?: string | null;
  caption?: string | null;
  description?: string | null;
  originalName: string;
  mimeType: string;
  fileSize: number;
  version?: number;
  isLatest?: boolean;
  documentGroup?: string;
  notes?: string | null;
  createdAt: string;
  uploadedBy?: { id: string; fullName: string };
}

export interface ActivityPersonnelItem {
  id?: string;
  personnelId?: string | null;
  personnel?: Personnel | null;
  isExternal: boolean;
  externalName?: string | null;
  externalRank?: string | null;
  externalPosition?: string | null;
  externalInstitution?: string | null;
  isPic: boolean;
  roleInActivity?: string | null;
}

export interface ActivityCounterpartItem {
  id?: string;
  counterpartId: string;
  counterpart: Counterpart;
  isPrimary: boolean;
  roleNotes?: string | null;
}

export interface Activity {
  id: string;
  title: string;
  activityTypeId: string;
  activityType: ActivityType;
  customActivityType?: string | null;
  description?: string | null;
  organizerInstitution?: string | null;
  scope: ActivityScope;
  organizerOrigin: OrganizerOrigin;
  locationScope: LocationScope;
  executionFormat: ExecutionFormat;
  locationCountryId?: string | null;
  locationCountry?: Country | null;
  locationId?: string | null;
  venueId?: string | null;
  locationProvince?: string | null;
  locationCity?: string | null;
  locationAddress?: string | null;
  venueName?: string | null;
  dateMode: DateMode;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  timezone: string;
  notes?: string | null;
  additionalInfo?: string | null;
  preparationInstructions?: string | null;
  status: ActivityStatus;
  createdAt: string;
  updatedAt: string;
  createdBy?: { id: string; fullName: string; email: string };
  personnel: ActivityPersonnelItem[];
  counterparts: ActivityCounterpartItem[];
  documents?: FileRecord[];
  report?: {
    id: string;
    reportStatus: ReportStatus;
    executionSummary?: string | null;
    results?: string | null;
    conclusions?: string | null;
    followUp?: string | null;
    requiresFollowUp: boolean;
    submittedAt?: string | null;
    approvedAt?: string | null;
    documents?: FileRecord[];
    _count?: { documents: number };
  } | null;
  documentation?: FileRecord[];
  reviews?: Array<{
    id: string;
    decision: 'APPROVED' | 'REVISION_REQUIRED' | 'COMMENT';
    notes?: string | null;
    createdAt: string;
    reviewer: { id: string; fullName: string; position?: string | null };
  }>;
  timeline?: Array<{
    id: string;
    eventType: string;
    title: string;
    description?: string | null;
    createdAt: string;
    actor?: { id: string; fullName: string } | null;
  }>;
  archiveRelations?: Array<{
    id: string;
    archive: CounterpartArchive;
  }>;
  _count?: { documents: number; documentation: number };
}

export interface CounterpartArchive {
  id: string;
  title: string;
  counterpartId?: string | null;
  counterpart?: Counterpart | null;
  counterpartName: string;
  countryId: string;
  country: Country;
  institution?: string | null;
  category: ArchiveCategory;
  customCategory?: string | null;
  reportDate: string;
  relatedActivityDate?: string | null;
  informationSource?: string | null;
  summary?: string | null;
  tags: string[];
  notes?: string | null;
  createdAt: string;
  createdBy?: { id: string; fullName: string };
  documents?: FileRecord[];
  activityRelations?: Array<{
    id: string;
    activityId: string;
    notes?: string | null;
    activity: Activity;
  }>;
  relatedArchives?: CounterpartArchive[];
  _count?: { documents: number; activityRelations: number };
}

export interface ConflictDetail {
  type: 'PERSONNEL_CONFLICT' | 'VENUE_CONFLICT';
  activityId: string;
  activityTitle: string;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  personnelName?: string;
  venueName?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
