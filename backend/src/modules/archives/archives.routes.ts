import { Router, Request, Response, NextFunction } from 'express';
import { ArchiveCategory, RoleCode } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { uploadDocuments } from '../../middleware/upload';
import { AppError } from '../../middleware/errorHandler';
import { storageService } from '../../services/storage.service';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

const archiveBodySchema = z.object({
  title: z.string().min(3, 'Judul laporan wajib diisi.'),
  counterpartId: z.string().uuid().optional().nullable(),
  counterpartName: z.string().min(2, 'Nama counterpart wajib diisi.'),
  countryId: z.string().uuid('Negara wajib dipilih.'),
  institution: z.string().optional().nullable(),
  category: z.nativeEnum(ArchiveCategory).default(ArchiveCategory.LAPORAN_INFORMASI_COUNTERPART),
  customCategory: z.string().optional().nullable(),
  reportDate: z.string().min(1, 'Tanggal laporan wajib diisi.'),
  relatedActivityDate: z.string().optional().nullable(),
  informationSource: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  tags: z.array(z.string()).default([]),
  notes: z.string().optional().nullable(),
  relatedActivityIds: z.array(z.string().uuid()).optional().default([]),
});

const ARCHIVE_INCLUDE = {
  country: true,
  counterpart: true,
  createdBy: { select: { id: true, fullName: true, email: true } },
  documents: {
    include: { uploadedBy: { select: { id: true, fullName: true } } },
    orderBy: [{ documentGroup: 'asc' as const }, { version: 'desc' as const }],
  },
  activityRelations: {
    include: {
      activity: {
        include: { activityType: true, locationCountry: true },
      },
    },
  },
};

router.get('/', requirePermission('archive:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));
    const search = (req.query.search as string) || '';
    const countryId = req.query.countryId as string | undefined;
    const counterpartId = req.query.counterpartId as string | undefined;
    const category = req.query.category as ArchiveCategory | undefined;
    const year = req.query.year as string | undefined;
    const dateFrom = req.query.dateFrom as string | undefined;
    const dateTo = req.query.dateTo as string | undefined;
    const activityId = req.query.activityId as string | undefined;
    const sortBy = (req.query.sortBy as string) || 'reportDate';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
    const allowedSorts = ['reportDate', 'title', 'counterpartName', 'category', 'createdAt'];
    const orderField = allowedSorts.includes(sortBy) ? sortBy : 'reportDate';

    const where: Record<string, unknown> = { deletedAt: null };

    if (countryId) where.countryId = countryId;
    if (counterpartId) where.counterpartId = counterpartId;
    if (category) where.category = category;
    if (activityId) {
      where.activityRelations = { some: { activityId } };
    }

    if (year) {
      const y = Number(year);
      if (!Number.isNaN(y)) {
        where.reportDate = {
          gte: new Date(`${y}-01-01`),
          lte: new Date(`${y}-12-31`),
        };
      }
    } else if (dateFrom || dateTo) {
      where.reportDate = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { counterpartName: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
        { institution: { contains: search, mode: 'insensitive' } },
        { tags: { has: search.toLowerCase() } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.counterpartArchive.count({ where }),
      prisma.counterpartArchive.findMany({
        where,
        include: {
          country: true,
          counterpart: true,
          _count: { select: { documents: true, activityRelations: true } },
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

router.post(
  '/',
  requirePermission('archive:create'),
  validateBody(archiveBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const created = await prisma.counterpartArchive.create({
        data: {
          title: data.title,
          counterpartId: data.counterpartId || null,
          counterpartName: data.counterpartName,
          countryId: data.countryId,
          institution: data.institution || null,
          category: data.category,
          customCategory: data.customCategory || null,
          reportDate: new Date(data.reportDate),
          relatedActivityDate: data.relatedActivityDate ? new Date(data.relatedActivityDate) : null,
          informationSource: data.informationSource || null,
          summary: data.summary || null,
          tags: (data.tags as string[]).map((t) => t.trim().toLowerCase()).filter(Boolean),
          notes: data.notes || null,
          createdById: req.user!.id,
          updatedById: req.user!.id,
          activityRelations: {
            create: (data.relatedActivityIds as string[]).map((activityId) => ({ activityId })),
          },
        },
        include: ARCHIVE_INCLUDE,
      });

      await recordAudit({ action: 'CREATE', entity: 'CounterpartArchive', entityId: created.id, details: { title: created.title }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', requirePermission('archive:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const archive = await prisma.counterpartArchive.findFirst({
      where: { id, deletedAt: null },
      include: ARCHIVE_INCLUDE,
    });
    if (!archive) throw new AppError(404, 'Arsip laporan tidak ditemukan.', 'NOT_FOUND');

    // Related archives by same counterpart or country
    const relatedArchives = await prisma.counterpartArchive.findMany({
      where: {
        deletedAt: null,
        id: { not: id },
        OR: [
          ...(archive.counterpartId ? [{ counterpartId: archive.counterpartId }] : []),
          { countryId: archive.countryId },
        ],
      },
      include: { country: true },
      orderBy: { reportDate: 'desc' },
      take: 5,
    });

    res.json({ success: true, data: { ...archive, relatedArchives } });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/:id',
  requirePermission('archive:update'),
  validateBody(archiveBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.counterpartArchive.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new AppError(404, 'Arsip laporan tidak ditemukan.', 'NOT_FOUND');

      const data = req.body;
      const updated = await prisma.$transaction(async (tx) => {
        if (data.relatedActivityIds) {
          await tx.archiveActivityRelation.deleteMany({ where: { archiveId: id } });
        }
        return tx.counterpartArchive.update({
          where: { id },
          data: {
            title: data.title,
            counterpartId: data.counterpartId || null,
            counterpartName: data.counterpartName,
            countryId: data.countryId,
            institution: data.institution || null,
            category: data.category,
            customCategory: data.customCategory || null,
            reportDate: new Date(data.reportDate),
            relatedActivityDate: data.relatedActivityDate ? new Date(data.relatedActivityDate) : null,
            informationSource: data.informationSource || null,
            summary: data.summary || null,
            tags: (data.tags as string[]).map((t) => t.trim().toLowerCase()).filter(Boolean),
            notes: data.notes || null,
            updatedById: req.user!.id,
            ...(data.relatedActivityIds
              ? {
                  activityRelations: {
                    create: (data.relatedActivityIds as string[]).map((activityId) => ({ activityId })),
                  },
                }
              : {}),
          },
          include: ARCHIVE_INCLUDE,
        });
      });

      await recordAudit({ action: 'UPDATE', entity: 'CounterpartArchive', entityId: id, details: { title: updated.title }, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requirePermission('archive:delete'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.counterpartArchive.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError(404, 'Arsip tidak ditemukan.', 'NOT_FOUND');

    if (req.user!.roleCode !== RoleCode.ADMIN && existing.createdById !== req.user!.id) {
      throw new AppError(403, 'Anda tidak memiliki hak untuk menghapus arsip ini.', 'FORBIDDEN');
    }

    await prisma.counterpartArchive.update({ where: { id }, data: { deletedAt: new Date(), updatedById: req.user!.id } });
    await recordAudit({ action: 'DELETE', entity: 'CounterpartArchive', entityId: id, req });
    res.json({ success: true, message: 'Arsip berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// Upload Archive Documents with Version History
router.post(
  '/:id/documents',
  requirePermission('document:upload'),
  uploadDocuments.array('files', 15),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const archive = await prisma.counterpartArchive.findFirst({ where: { id, deletedAt: null } });
      if (!archive) throw new AppError(404, 'Arsip tidak ditemukan.', 'NOT_FOUND');

      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) throw new AppError(400, 'Pilih minimal satu file arsip.', 'NO_FILES');

      const explicitGroup = req.body.documentGroup as string | undefined;
      const notes = (req.body.notes as string) || null;
      const uploadedDocs = [];

      for (const file of files) {
        const groupKey = (explicitGroup || file.originalname).trim();
        const latestExisting = await prisma.archiveDocument.findFirst({
          where: { archiveId: id, documentGroup: groupKey },
          orderBy: { version: 'desc' },
        });

        const nextVersion = latestExisting ? latestExisting.version + 1 : 1;
        if (latestExisting) {
          await prisma.archiveDocument.updateMany({
            where: { archiveId: id, documentGroup: groupKey },
            data: { isLatest: false },
          });
        }

        const stored = await storageService.saveFile('archive-docs', file);
        const created = await prisma.archiveDocument.create({
          data: {
            archiveId: id,
            documentGroup: groupKey,
            version: nextVersion,
            isLatest: true,
            originalName: stored.originalName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            notes,
            uploadedById: req.user!.id,
          },
          include: { uploadedBy: { select: { id: true, fullName: true } } },
        });
        uploadedDocs.push(created);
      }

      await recordAudit({ action: 'CREATE', entity: 'ArchiveDocument', entityId: id, details: { count: uploadedDocs.length }, req });
      res.status(201).json({ success: true, data: uploadedDocs });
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
      const doc = await prisma.archiveDocument.findFirst({ where: { id: docId, archiveId: id } });
      if (!doc) throw new AppError(404, 'Dokumen arsip tidak ditemukan.', 'NOT_FOUND');

      await prisma.archiveDocument.delete({ where: { id: docId } });
      await storageService.deleteFile(doc.storageKey);

      await recordAudit({ action: 'DELETE', entity: 'ArchiveDocument', entityId: docId, req });
      res.json({ success: true, message: 'Dokumen arsip berhasil dihapus.' });
    } catch (err) {
      next(err);
    }
  }
);

// Link / Unlink Related Activity
router.post('/:id/activities', requirePermission('archive:update'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const { activityId, notes } = req.body;
    const rel = await prisma.archiveActivityRelation.upsert({
      where: { archiveId_activityId: { archiveId: id, activityId } },
      update: { notes: notes || null },
      create: { archiveId: id, activityId, notes: notes || null },
      include: { activity: { include: { activityType: true, locationCountry: true } } },
    });
    res.status(201).json({ success: true, data: rel });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/activities/:activityId', requirePermission('archive:update'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await prisma.archiveActivityRelation.deleteMany({
      where: { archiveId: String(req.params.id), activityId: String(req.params.activityId) },
    });
    res.json({ success: true, message: 'Relasi kegiatan dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
