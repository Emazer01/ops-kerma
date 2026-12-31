import { Router, Request, Response, NextFunction } from 'express';
import {
  ActivityScope,
  ActivityStatus,
  DateMode,
  ExecutionFormat,
  LocationScope,
  OrganizerOrigin,
  PrepDocumentCategory,
  ReportStatus,
  RoleCode,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { uploadDocuments } from '../../middleware/upload';
import { AppError } from '../../middleware/errorHandler';
import { storageService } from '../../services/storage.service';
import { recordAudit } from '../../services/audit.service';
import { appendTimeline } from '../../services/timeline.service';
import {
  ACTIVITY_DETAIL_INCLUDE,
  assertPreparationReadyForStatus,
  computeAutoActivityStatus,
  detectScheduleConflicts,
  evaluatePreparationProgress,
} from './activities.service';

const router = Router();
router.use(authenticate);

const personnelItemSchema = z.object({
  personnelId: z.string().uuid().optional().nullable(),
  isExternal: z.boolean().default(false),
  externalName: z.string().optional().nullable(),
  externalRank: z.string().optional().nullable(),
  externalPosition: z.string().optional().nullable(),
  externalInstitution: z.string().optional().nullable(),
  isPic: z.boolean().default(false),
  roleInActivity: z.string().optional().nullable(),
});

const counterpartItemSchema = z.object({
  counterpartId: z.string().uuid(),
  isPrimary: z.boolean().default(false),
  roleNotes: z.string().optional().nullable(),
});

const activityBodySchema = z.object({
  title: z.string().min(3, 'Nama kegiatan minimal 3 karakter.'),
  activityTypeId: z.string().uuid('Jenis kegiatan wajib dipilih.'),
  customActivityType: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  organizerInstitution: z.string().optional().nullable(),

  scope: z.nativeEnum(ActivityScope),
  organizerOrigin: z.nativeEnum(OrganizerOrigin),
  locationScope: z.nativeEnum(LocationScope),
  executionFormat: z.nativeEnum(ExecutionFormat),

  locationCountryId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  venueId: z.string().uuid().optional().nullable(),
  locationProvince: z.string().optional().nullable(),
  locationCity: z.string().optional().nullable(),
  locationAddress: z.string().optional().nullable(),
  venueName: z.string().optional().nullable(),

  dateMode: z.nativeEnum(DateMode).default(DateMode.SINGLE_DATE),
  startDate: z.string().min(1, 'Tanggal mulai wajib diisi.'),
  endDate: z.string().optional().nullable(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  timezone: z.string().default('Asia/Jakarta'),

  notes: z.string().optional().nullable(),
  additionalInfo: z.string().optional().nullable(),
  preparationInstructions: z.string().optional().nullable(),
  status: z.nativeEnum(ActivityStatus).default(ActivityStatus.PLANNED),

  personnel: z.array(personnelItemSchema).default([]),
  counterparts: z.array(counterpartItemSchema).default([]),
  overrideConflicts: z.boolean().optional().default(false),
});

const conflictCheckSchema = z.object({
  excludeActivityId: z.string().uuid().optional(),
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  personnelIds: z.array(z.string().uuid()).default([]),
  venueId: z.string().uuid().optional().nullable(),
  venueName: z.string().optional().nullable(),
});

const rescheduleSchema = z.object({
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  overrideConflicts: z.boolean().optional().default(false),
});

const statusSchema = z.object({
  status: z.nativeEnum(ActivityStatus),
  notes: z.string().optional(),
});

const notesUpdateSchema = z.object({
  notes: z.string().optional().nullable(),
  additionalInfo: z.string().optional().nullable(),
  preparationInstructions: z.string().optional().nullable(),
});

function buildActivityFilter(query: Request['query']) {
  const search = (query.search as string) || '';
  const activityTypeId = query.activityTypeId as string | undefined;
  const status = query.status as ActivityStatus | undefined;
  const scope = query.scope as ActivityScope | undefined;
  const locationScope = query.locationScope as LocationScope | undefined;
  const countryId = query.countryId as string | undefined;
  const counterpartId = query.counterpartId as string | undefined;
  const personnelId = query.personnelId as string | undefined;
  const dateFrom = query.dateFrom as string | undefined;
  const dateTo = query.dateTo as string | undefined;

  const where: Record<string, unknown> = { deletedAt: null };

  if (activityTypeId) where.activityTypeId = activityTypeId;
  if (status) where.status = status;
  if (scope) where.scope = scope;
  if (locationScope) where.locationScope = locationScope;
  if (countryId) {
    where.OR = [
      { locationCountryId: countryId },
      { counterparts: { some: { counterpart: { countryId } } } },
    ];
  }
  if (counterpartId) {
    where.counterparts = { some: { counterpartId } };
  }
  if (personnelId) {
    where.personnel = { some: { personnelId } };
  }
  if (dateFrom || dateTo) {
    where.AND = [
      ...(dateFrom ? [{ endDate: { gte: new Date(dateFrom) } }] : []),
      ...(dateTo ? [{ startDate: { lte: new Date(dateTo) } }] : []),
    ];
  }
  if (search) {
    const searchOr = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { organizerInstitution: { contains: search, mode: 'insensitive' } },
      { locationCity: { contains: search, mode: 'insensitive' } },
      { venueName: { contains: search, mode: 'insensitive' } },
    ];
    if (where.OR) {
      where.AND = [...((where.AND as unknown[]) || []), { OR: searchOr }];
    } else {
      where.OR = searchOr;
    }
  }

  return where;
}

// List Activities
router.get('/', requirePermission('activity:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));
    const sortBy = (req.query.sortBy as string) || 'startDate';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
    const where = buildActivityFilter(req.query);

    const allowedSorts = ['startDate', 'title', 'status', 'locationCity', 'createdAt'];
    const orderField = allowedSorts.includes(sortBy) ? sortBy : 'startDate';

    const [total, items] = await Promise.all([
      prisma.activity.count({ where }),
      prisma.activity.findMany({
        where,
        include: {
          activityType: true,
          locationCountry: true,
          personnel: { include: { personnel: true } },
          counterparts: { include: { counterpart: { include: { country: true } } } },
          report: { select: { id: true, reportStatus: true } },
          _count: { select: { documents: true, documentation: true } },
        },
        orderBy: { [orderField]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      success: true,
      data: items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// Calendar Feed for FullCalendar
router.get('/calendar', requirePermission('activity:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const where = buildActivityFilter(req.query);
    const activities = await prisma.activity.findMany({
      where,
      include: {
        activityType: true,
        locationCountry: true,
        personnel: { include: { personnel: true } },
        counterparts: { include: { counterpart: { include: { country: true } } } },
      },
      orderBy: { startDate: 'asc' },
    });

    const statusColors: Record<ActivityStatus, string> = {
      DRAFT: '#64748B',
      PLANNED: '#2563EB',
      PREPARATION: '#B45309',
      READY: '#059669',
      ON_GOING: '#CA8A04',
      COMPLETED: '#16A34A',
      POSTPONED: '#EA580C',
      CANCELLED: '#DC2626',
    };

    const events = activities.map((act) => {
      const startIso = act.startDate.toISOString().split('T')[0];
      const endDateObj = new Date(act.endDate);
      // FullCalendar exclusive allDay end date needs +1 day when all-day
      const endPlusOne = new Date(endDateObj);
      endPlusOne.setDate(endPlusOne.getDate() + 1);

      const hasTime = Boolean(act.startTime && act.endTime && act.dateMode === 'SINGLE_DATE');
      const start = hasTime ? `${startIso}T${act.startTime}:00` : startIso;
      const end = hasTime
        ? `${act.endDate.toISOString().split('T')[0]}T${act.endTime}:00`
        : endPlusOne.toISOString().split('T')[0];
      const eventColor = statusColors[act.status] || '#64748B';

      return {
        id: act.id,
        title: act.title,
        start,
        end,
        allDay: !hasTime,
        backgroundColor: eventColor,
        borderColor: eventColor,
        extendedProps: {
          status: act.status,
          activityType: act.activityType.name,
          locationCity: act.locationCity,
          locationCountry: act.locationCountry?.name,
          venueName: act.venueName,
          executionFormat: act.executionFormat,
          scope: act.scope,
          startTime: act.startTime,
          endTime: act.endTime,
          dateMode: act.dateMode,
          rawStartDate: startIso,
          rawEndDate: act.endDate.toISOString().split('T')[0],
          counterparts: act.counterparts.map((c) => c.counterpart.name),
          personnel: act.personnel.map((p) => p.isExternal ? p.externalName : p.personnel?.fullName).filter(Boolean),
        },
      };
    });

    res.json({ success: true, data: events });
  } catch (err) {
    next(err);
  }
});

// Check Schedule Conflicts
router.post(
  '/check-conflicts',
  requirePermission('activity:read'),
  validateBody(conflictCheckSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body;
      const conflicts = await detectScheduleConflicts({
        excludeActivityId: body.excludeActivityId,
        startDate: body.startDate,
        endDate: body.endDate || body.startDate,
        startTime: body.startTime,
        endTime: body.endTime,
        personnelIds: body.personnelIds || [],
        venueId: body.venueId,
        venueName: body.venueName,
      });

      res.json({
        success: true,
        data: {
          hasConflicts: conflicts.length > 0,
          conflicts,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Create Activity
router.post(
  '/',
  requirePermission('activity:create'),
  validateBody(activityBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const effectiveEndDate =
        data.dateMode === DateMode.SINGLE_DATE || !data.endDate ? data.startDate : data.endDate;

      if (new Date(effectiveEndDate) < new Date(data.startDate)) {
        throw new AppError(400, 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.', 'INVALID_DATE_RANGE');
      }

      const personnelIds = (data.personnel as Array<{ personnelId?: string | null }>)
        .map((p) => p.personnelId)
        .filter((id): id is string => Boolean(id));

      const conflicts = await detectScheduleConflicts({
        startDate: data.startDate,
        endDate: effectiveEndDate,
        startTime: data.startTime,
        endTime: data.endTime,
        personnelIds,
        venueId: data.venueId,
        venueName: data.venueName,
      });

      if (conflicts.length > 0 && !data.overrideConflicts) {
        res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'Terdeteksi bentrok jadwal personel atau lokasi/venue.',
          conflicts,
        });
        return;
      }

      const progress = evaluatePreparationProgress(data.preparationInstructions, []);
      assertPreparationReadyForStatus(data.status, progress);
      const effectiveStatus = computeAutoActivityStatus(
        data.status,
        progress,
        new Date(data.startDate),
        new Date(effectiveEndDate)
      );

      const created = await prisma.activity.create({
        data: {
          title: data.title,
          activityTypeId: data.activityTypeId,
          customActivityType: data.customActivityType || null,
          description: data.description || null,
          organizerInstitution: data.organizerInstitution || null,
          scope: data.scope,
          organizerOrigin: data.organizerOrigin,
          locationScope: data.locationScope,
          executionFormat: data.executionFormat,
          locationCountryId: data.locationCountryId || null,
          locationId: data.locationId || null,
          venueId: data.venueId || null,
          locationProvince: data.locationProvince || null,
          locationCity: data.locationCity || null,
          locationAddress: data.locationAddress || null,
          venueName: data.venueName || null,
          dateMode: data.dateMode,
          startDate: new Date(data.startDate),
          endDate: new Date(effectiveEndDate),
          startTime: data.startTime || null,
          endTime: data.endTime || null,
          timezone: data.timezone || 'Asia/Jakarta',
          notes: data.notes || null,
          additionalInfo: data.additionalInfo || null,
          preparationInstructions: data.preparationInstructions || null,
          status: effectiveStatus,
          createdById: req.user!.id,
          updatedById: req.user!.id,
          personnel: {
            create: data.personnel.map((p: z.infer<typeof personnelItemSchema>) => ({
              personnelId: p.isExternal ? null : p.personnelId || null,
              isExternal: p.isExternal,
              externalName: p.isExternal ? p.externalName || null : null,
              externalRank: p.isExternal ? p.externalRank || null : null,
              externalPosition: p.isExternal ? p.externalPosition || null : null,
              externalInstitution: p.isExternal ? p.externalInstitution || null : null,
              isPic: p.isPic,
              roleInActivity: p.roleInActivity || null,
            })),
          },
          counterparts: {
            create: data.counterparts.map((c: z.infer<typeof counterpartItemSchema>) => ({
              counterpartId: c.counterpartId,
              isPrimary: c.isPrimary,
              roleNotes: c.roleNotes || null,
            })),
          },
        },
        include: ACTIVITY_DETAIL_INCLUDE,
      });

      if (created.status === ActivityStatus.ON_GOING || created.status === ActivityStatus.COMPLETED) {
        await prisma.activityReport.create({
          data: {
            activityId: created.id,
            reportStatus: ReportStatus.BELUM_DILAPORKAN,
            createdById: req.user!.id,
          },
        });
      }

      await appendTimeline({
        activityId: created.id,
        actorId: req.user!.id,
        eventType: 'CREATED',
        title: 'Rencana kegiatan dibuat',
        description:
          conflicts.length > 0 && data.overrideConflicts
            ? `Dibuat dengan override ${conflicts.length} konflik jadwal oleh ${req.user!.fullName}.`
            : `Dibuat oleh ${req.user!.fullName} dengan status ${created.status}.`,
      });

      await recordAudit({
        action: 'CREATE',
        entity: 'Activity',
        entityId: created.id,
        details: { title: created.title, overrideConflicts: data.overrideConflicts },
        req,
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Detail Activity
router.get('/:id', requirePermission('activity:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const activity = await prisma.activity.findFirst({
      where: { id, deletedAt: null },
      include: ACTIVITY_DETAIL_INCLUDE,
    });
    if (!activity) {
      throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
    }

    if (activity.status === ActivityStatus.READY) {
      const progress = evaluatePreparationProgress(
        activity.preparationInstructions,
        activity.documents.map((d) => d.id)
      );
      const autoStatus = computeAutoActivityStatus(
        activity.status,
        progress,
        activity.startDate,
        activity.endDate
      );
      if (autoStatus === ActivityStatus.ON_GOING) {
        const promoted = await prisma.activity.update({
          where: { id },
          data: { status: ActivityStatus.ON_GOING },
          include: ACTIVITY_DETAIL_INCLUDE,
        });
        await prisma.activityReport.upsert({
          where: { activityId: id },
          update: {},
          create: {
            activityId: id,
            reportStatus: ReportStatus.BELUM_DILAPORKAN,
            createdById: req.user!.id,
          },
        });
        await appendTimeline({
          activityId: id,
          actorId: req.user!.id,
          eventType: 'STATUS_AUTO_UPDATED',
          title: 'Status otomatis berubah menjadi ON_GOING',
          description: 'Jadwal kegiatan telah memasuki tanggal pelaksanaan dengan persiapan lengkap.',
        });
        res.json({ success: true, data: promoted });
        return;
      }
    }

    res.json({ success: true, data: activity });
  } catch (err) {
    next(err);
  }
});

// Update Activity
router.put(
  '/:id',
  requirePermission('activity:update'),
  validateBody(activityBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.activity.findFirst({
        where: { id, deletedAt: null },
        include: { documents: { select: { id: true } } },
      });
      if (!existing) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const data = req.body;
      const effectiveEndDate =
        data.dateMode === DateMode.SINGLE_DATE || !data.endDate ? data.startDate : data.endDate;

      if (new Date(effectiveEndDate) < new Date(data.startDate)) {
        throw new AppError(400, 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.', 'INVALID_DATE_RANGE');
      }

      const progress = evaluatePreparationProgress(
        data.preparationInstructions,
        existing.documents.map((d) => d.id)
      );
      assertPreparationReadyForStatus(data.status, progress);
      const effectiveStatus = computeAutoActivityStatus(
        data.status,
        progress,
        new Date(data.startDate),
        new Date(effectiveEndDate)
      );

      const personnelIds = (data.personnel as Array<{ personnelId?: string | null }>)
        .map((p) => p.personnelId)
        .filter((pid): pid is string => Boolean(pid));

      const conflicts = await detectScheduleConflicts({
        excludeActivityId: id,
        startDate: data.startDate,
        endDate: effectiveEndDate,
        startTime: data.startTime,
        endTime: data.endTime,
        personnelIds,
        venueId: data.venueId,
        venueName: data.venueName,
      });

      if (conflicts.length > 0 && !data.overrideConflicts) {
        res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'Terdeteksi bentrok jadwal personel atau lokasi/venue.',
          conflicts,
        });
        return;
      }

      const updated = await prisma.$transaction(async (tx) => {
        await tx.activityPersonnel.deleteMany({ where: { activityId: id } });
        await tx.activityCounterpart.deleteMany({ where: { activityId: id } });

        return tx.activity.update({
          where: { id },
          data: {
            title: data.title,
            activityTypeId: data.activityTypeId,
            customActivityType: data.customActivityType || null,
            description: data.description || null,
            organizerInstitution: data.organizerInstitution || null,
            scope: data.scope,
            organizerOrigin: data.organizerOrigin,
            locationScope: data.locationScope,
            executionFormat: data.executionFormat,
            locationCountryId: data.locationCountryId || null,
            locationId: data.locationId || null,
            venueId: data.venueId || null,
            locationProvince: data.locationProvince || null,
            locationCity: data.locationCity || null,
            locationAddress: data.locationAddress || null,
            venueName: data.venueName || null,
            dateMode: data.dateMode,
            startDate: new Date(data.startDate),
            endDate: new Date(effectiveEndDate),
            startTime: data.startTime || null,
            endTime: data.endTime || null,
            timezone: data.timezone || 'Asia/Jakarta',
            notes: data.notes || null,
            additionalInfo: data.additionalInfo || null,
            preparationInstructions: data.preparationInstructions || null,
            status: effectiveStatus,
            updatedById: req.user!.id,
            personnel: {
              create: data.personnel.map((p: z.infer<typeof personnelItemSchema>) => ({
                personnelId: p.isExternal ? null : p.personnelId || null,
                isExternal: p.isExternal,
                externalName: p.isExternal ? p.externalName || null : null,
                externalRank: p.isExternal ? p.externalRank || null : null,
                externalPosition: p.isExternal ? p.externalPosition || null : null,
                externalInstitution: p.isExternal ? p.externalInstitution || null : null,
                isPic: p.isPic,
                roleInActivity: p.roleInActivity || null,
              })),
            },
            counterparts: {
              create: data.counterparts.map((c: z.infer<typeof counterpartItemSchema>) => ({
                counterpartId: c.counterpartId,
                isPrimary: c.isPrimary,
                roleNotes: c.roleNotes || null,
              })),
            },
          },
          include: ACTIVITY_DETAIL_INCLUDE,
        });
      });

      if (updated.status === ActivityStatus.ON_GOING || updated.status === ActivityStatus.COMPLETED) {
        await prisma.activityReport.upsert({
          where: { activityId: id },
          update: {},
          create: {
            activityId: id,
            reportStatus: ReportStatus.BELUM_DILAPORKAN,
            createdById: req.user!.id,
          },
        });
      }

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'UPDATED',
        title: 'Informasi kegiatan diperbarui',
        description: `Diperbarui oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'UPDATE',
        entity: 'Activity',
        entityId: id,
        details: { title: updated.title, status: updated.status },
        req,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Calendar Drag & Drop Reschedule
router.patch(
  '/:id/reschedule',
  requirePermission('activity:reschedule'),
  validateBody(rescheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.activity.findFirst({
        where: { id, deletedAt: null },
        include: { personnel: true },
      });
      if (!existing) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const { startDate, endDate, startTime, endTime, overrideConflicts } = req.body;
      const effectiveEnd = endDate || startDate;

      const personnelIds = existing.personnel
        .map((p) => p.personnelId)
        .filter((pid): pid is string => Boolean(pid));

      const conflicts = await detectScheduleConflicts({
        excludeActivityId: id,
        startDate,
        endDate: effectiveEnd,
        startTime: startTime ?? existing.startTime,
        endTime: endTime ?? existing.endTime,
        personnelIds,
        venueId: existing.venueId,
        venueName: existing.venueName,
      });

      if (conflicts.length > 0 && !overrideConflicts) {
        res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'Perubahan jadwal menimbulkan bentrok pada personel atau venue.',
          conflicts,
        });
        return;
      }

      const updated = await prisma.activity.update({
        where: { id },
        data: {
          startDate: new Date(startDate),
          endDate: new Date(effectiveEnd),
          dateMode: startDate === effectiveEnd ? DateMode.SINGLE_DATE : DateMode.DATE_RANGE,
          ...(startTime !== undefined ? { startTime } : {}),
          ...(endTime !== undefined ? { endTime } : {}),
          updatedById: req.user!.id,
        },
      });

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'RESCHEDULED',
        title: 'Jadwal kegiatan diubah dari kalender',
        description: `Jadwal baru: ${startDate} s.d. ${effectiveEnd}${overrideConflicts ? ' (dengan override konflik)' : ''}.`,
      });

      await recordAudit({
        action: 'UPDATE',
        entity: 'ActivityReschedule',
        entityId: id,
        details: { startDate, endDate: effectiveEnd, overrideConflicts },
        req,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Update Status
router.patch(
  '/:id/status',
  requirePermission('activity:update'),
  validateBody(statusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.activity.findFirst({
        where: { id, deletedAt: null },
        include: { documents: { select: { id: true } } },
      });
      if (!existing) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const { status, notes } = req.body;
      const progress = evaluatePreparationProgress(
        existing.preparationInstructions,
        existing.documents.map((d) => d.id)
      );
      assertPreparationReadyForStatus(status, progress);

      const updated = await prisma.activity.update({
        where: { id },
        data: { status, updatedById: req.user!.id },
      });

      if (status === ActivityStatus.ON_GOING || status === ActivityStatus.COMPLETED) {
        await prisma.activityReport.upsert({
          where: { activityId: id },
          update: {},
          create: {
            activityId: id,
            reportStatus: ReportStatus.BELUM_DILAPORKAN,
            createdById: req.user!.id,
          },
        });
      }

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'STATUS_CHANGED',
        title: `Status berubah menjadi ${status}`,
        description: notes || `Diubah dari ${existing.status} ke ${status} oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'UPDATE',
        entity: 'ActivityStatus',
        entityId: id,
        details: { from: existing.status, to: status, notes },
        req,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Update Notes & Preparation Instructions Inline
router.patch(
  '/:id/notes',
  requirePermission('activity:update'),
  validateBody(notesUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.activity.findFirst({
        where: { id, deletedAt: null },
        include: { documents: { select: { id: true } } },
      });
      if (!existing) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const { notes, additionalInfo, preparationInstructions } = req.body;
      const nextPrepInstructions =
        preparationInstructions !== undefined
          ? preparationInstructions
          : existing.preparationInstructions;
      const progress = evaluatePreparationProgress(
        nextPrepInstructions,
        existing.documents.map((d) => d.id)
      );
      const nextStatus = computeAutoActivityStatus(
        existing.status,
        progress,
        existing.startDate,
        existing.endDate
      );

      const updated = await prisma.activity.update({
        where: { id },
        data: {
          ...(notes !== undefined ? { notes: notes || null } : {}),
          ...(additionalInfo !== undefined ? { additionalInfo: additionalInfo || null } : {}),
          ...(preparationInstructions !== undefined
            ? { preparationInstructions: preparationInstructions || null }
            : {}),
          ...(nextStatus !== existing.status ? { status: nextStatus } : {}),
          updatedById: req.user!.id,
        },
      });

      if (nextStatus !== existing.status) {
        if (nextStatus === ActivityStatus.ON_GOING) {
          await prisma.activityReport.upsert({
            where: { activityId: id },
            update: {},
            create: {
              activityId: id,
              reportStatus: ReportStatus.BELUM_DILAPORKAN,
              createdById: req.user!.id,
            },
          });
        }
        await appendTimeline({
          activityId: id,
          actorId: req.user!.id,
          eventType: 'STATUS_AUTO_UPDATED',
          title: `Status otomatis berubah menjadi ${nextStatus}`,
          description: `Diperbarui otomatis dari ${existing.status} ke ${nextStatus} berdasarkan progres instruksi persiapan (${progress.fulfilled}/${progress.total}).`,
        });
      }

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'NOTES_UPDATED',
        title: 'Catatan & instruksi persiapan diperbarui',
        description: `Diperbarui langsung dari detail kegiatan oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'UPDATE',
        entity: 'ActivityNotes',
        entityId: id,
        details: { notes, preparationInstructions, additionalInfo },
        req,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Duplicate Activity
router.post('/:id/duplicate', requirePermission('activity:duplicate'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const source = await prisma.activity.findFirst({
      where: { id, deletedAt: null },
      include: { personnel: true, counterparts: true },
    });
    if (!source) throw new AppError(404, 'Kegiatan sumber tidak ditemukan.', 'NOT_FOUND');

    const duplicated = await prisma.activity.create({
      data: {
        title: `${source.title} (Salinan)`,
        activityTypeId: source.activityTypeId,
        customActivityType: source.customActivityType,
        description: source.description,
        organizerInstitution: source.organizerInstitution,
        scope: source.scope,
        organizerOrigin: source.organizerOrigin,
        locationScope: source.locationScope,
        executionFormat: source.executionFormat,
        locationCountryId: source.locationCountryId,
        locationId: source.locationId,
        venueId: source.venueId,
        locationProvince: source.locationProvince,
        locationCity: source.locationCity,
        locationAddress: source.locationAddress,
        venueName: source.venueName,
        dateMode: source.dateMode,
        startDate: source.startDate,
        endDate: source.endDate,
        startTime: source.startTime,
        endTime: source.endTime,
        timezone: source.timezone,
        notes: source.notes,
        additionalInfo: source.additionalInfo,
        preparationInstructions: source.preparationInstructions,
        status: ActivityStatus.DRAFT,
        createdById: req.user!.id,
        updatedById: req.user!.id,
        personnel: {
          create: source.personnel.map((p) => ({
            personnelId: p.personnelId,
            isExternal: p.isExternal,
            externalName: p.externalName,
            externalRank: p.externalRank,
            externalPosition: p.externalPosition,
            externalInstitution: p.externalInstitution,
            isPic: p.isPic,
            roleInActivity: p.roleInActivity,
          })),
        },
        counterparts: {
          create: source.counterparts.map((c) => ({
            counterpartId: c.counterpartId,
            isPrimary: c.isPrimary,
            roleNotes: c.roleNotes,
          })),
        },
      },
      include: ACTIVITY_DETAIL_INCLUDE,
    });

    await appendTimeline({
      activityId: duplicated.id,
      actorId: req.user!.id,
      eventType: 'DUPLICATED',
      title: 'Kegiatan diduplikasi',
      description: `Diduplikasi dari "${source.title}" oleh ${req.user!.fullName}.`,
    });

    await recordAudit({ action: 'CREATE', entity: 'ActivityDuplicate', entityId: duplicated.id, details: { sourceId: id }, req });

    res.status(201).json({ success: true, data: duplicated });
  } catch (err) {
    next(err);
  }
});

// Soft Delete Activity
router.delete('/:id', requirePermission('activity:delete'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.activity.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

    if (req.user!.roleCode !== RoleCode.ADMIN && existing.createdById !== req.user!.id) {
      throw new AppError(403, 'Anda hanya dapat menghapus kegiatan yang Anda buat sendiri.', 'FORBIDDEN');
    }

    await prisma.activity.update({
      where: { id },
      data: { deletedAt: new Date(), updatedById: req.user!.id },
    });

    await recordAudit({ action: 'DELETE', entity: 'Activity', entityId: id, details: { title: existing.title }, req });
    res.json({ success: true, message: 'Kegiatan berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// Upload Preparation Documents (multi-file)
router.post(
  '/:id/documents',
  requirePermission('document:upload'),
  uploadDocuments.array('files', 15),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const activity = await prisma.activity.findFirst({ where: { id, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        throw new AppError(400, 'Pilih minimal satu file untuk diunggah.', 'NO_FILES');
      }

      const category = (req.body.category as PrepDocumentCategory) || PrepDocumentCategory.LAINNYA;
      const title = (req.body.title as string) || null;

      const createdDocs = [];
      for (const file of files) {
        const stored = await storageService.saveFile('activity-docs', file);
        const doc = await prisma.activityDocument.create({
          data: {
            activityId: id,
            category,
            title: title || file.originalname,
            originalName: stored.originalName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            uploadedById: req.user!.id,
          },
          include: { uploadedBy: { select: { id: true, fullName: true } } },
        });
        createdDocs.push(doc);
      }

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'PREP_DOC_UPLOADED',
        title: `${createdDocs.length} dokumen persiapan diunggah`,
        description: `Diunggah oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'CREATE',
        entity: 'ActivityDocument',
        entityId: id,
        details: { count: createdDocs.length, category },
        req,
      });

      res.status(201).json({ success: true, data: createdDocs });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/documents/commit',
  requirePermission('document:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const activity = await prisma.activity.findFirst({ where: { id, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const files = Array.isArray(req.body.files) ? req.body.files : [];
      if (files.length === 0) {
        throw new AppError(400, 'Metadata file tidak boleh kosong.', 'NO_FILES');
      }

      const category = (req.body.category as PrepDocumentCategory) || PrepDocumentCategory.LAINNYA;
      const title = (req.body.title as string) || null;

      const createdDocs = [];
      for (const f of files) {
        const storageKey = String(f.storageKey || '');
        if (!storageKey.startsWith('activity-docs/') || storageKey.includes('..')) {
          throw new AppError(400, 'Storage key dokumen tidak valid.', 'INVALID_STORAGE_KEY');
        }
        const exists = await storageService.fileExists(storageKey);
        if (!exists) {
          throw new AppError(400, `Berkas "${f.originalName}" belum berhasil diunggah ke storage.`, 'FILE_MISSING');
        }
        const doc = await prisma.activityDocument.create({
          data: {
            activityId: id,
            category,
            title: title || String(f.originalName),
            originalName: String(f.originalName),
            storageKey,
            mimeType: String(f.mimeType || 'application/octet-stream'),
            fileSize: Number(f.fileSize || 0),
            uploadedById: req.user!.id,
          },
          include: { uploadedBy: { select: { id: true, fullName: true } } },
        });
        createdDocs.push(doc);
      }

      await appendTimeline({
        activityId: id,
        actorId: req.user!.id,
        eventType: 'PREP_DOC_UPLOADED',
        title: `${createdDocs.length} dokumen persiapan diunggah`,
        description: `Diunggah oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'CREATE',
        entity: 'ActivityDocument',
        entityId: id,
        details: { count: createdDocs.length, category, via: 'presigned' },
        req,
      });

      res.status(201).json({ success: true, data: createdDocs });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id/documents/:docId',
  requirePermission('document:delete'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const docId = String(req.params.docId);
      const doc = await prisma.activityDocument.findFirst({ where: { id: docId, activityId: id } });
      if (!doc) throw new AppError(404, 'Dokumen tidak ditemukan.', 'NOT_FOUND');

      await prisma.activityDocument.delete({ where: { id: docId } });
      await storageService.deleteFile(doc.storageKey);

      await recordAudit({ action: 'DELETE', entity: 'ActivityDocument', entityId: docId, details: { fileName: doc.originalName }, req });
      res.json({ success: true, message: 'Dokumen persiapan berhasil dihapus.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
