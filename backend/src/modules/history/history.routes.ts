import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import {
  ActivityStatus,
  PhotoCategory,
  ReportDocumentCategory,
  ReportStatus,
  ReviewDecision,
  RoleCode,
} from '@prisma/client';
import { z } from 'zod';
import PDFDocument from 'pdfkit';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } from 'docx';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { uploadDocuments, uploadImages } from '../../middleware/upload';
import { AppError } from '../../middleware/errorHandler';
import { storageService } from '../../services/storage.service';
import { recordAudit } from '../../services/audit.service';
import { appendTimeline } from '../../services/timeline.service';
import { notifyRoles, notifyUser } from '../../services/notification.service';
import { ACTIVITY_DETAIL_INCLUDE } from '../activities/activities.service';

const router = Router();
router.use(authenticate);

const reportUpsertSchema = z.object({
  executionSummary: z.string().optional().nullable(),
  results: z.string().optional().nullable(),
  conclusions: z.string().optional().nullable(),
  followUp: z.string().optional().nullable(),
  requiresFollowUp: z.boolean().optional().default(false),
  reportStatus: z.nativeEnum(ReportStatus).optional(),
});

const reviewSchema = z.object({
  decision: z.nativeEnum(ReviewDecision),
  notes: z.string().optional().nullable(),
});

// List History Activities (ON_GOING & COMPLETED)
router.get('/', requirePermission('history:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));
    const search = (req.query.search as string) || '';
    const reportStatus = req.query.reportStatus as ReportStatus | undefined;
    const activityTypeId = req.query.activityTypeId as string | undefined;
    const countryId = req.query.countryId as string | undefined;
    const sortBy = (req.query.sortBy as string) || 'endDate';
    const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : 'desc';
    const allowedSorts = ['endDate', 'startDate', 'title', 'status'];
    const orderField = allowedSorts.includes(sortBy) ? sortBy : 'endDate';

    const where: Record<string, unknown> = {
      deletedAt: null,
      status: { in: [ActivityStatus.ON_GOING, ActivityStatus.COMPLETED] },
    };

    if (activityTypeId) where.activityTypeId = activityTypeId;
    if (countryId) {
      where.OR = [
        { locationCountryId: countryId },
        { counterparts: { some: { counterpart: { countryId } } } },
      ];
    }
    if (reportStatus) {
      if (reportStatus === ReportStatus.BELUM_DILAPORKAN) {
        where.OR = [{ report: null }, { report: { reportStatus: ReportStatus.BELUM_DILAPORKAN } }];
      } else {
        where.report = { reportStatus };
      }
    }
    if (search) {
      where.AND = [
        {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { locationCity: { contains: search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.activity.count({ where }),
      prisma.activity.findMany({
        where,
        include: {
          activityType: true,
          locationCountry: true,
          personnel: { include: { personnel: true } },
          counterparts: { include: { counterpart: { include: { country: true } } } },
          report: {
            include: { _count: { select: { documents: true } } },
          },
          _count: { select: { documentation: true } },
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

// Upsert Execution Report Content
router.put(
  '/:activityId/report',
  requirePermission('report:write'),
  validateBody(reportUpsertSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const data = req.body;
      const report = await prisma.activityReport.upsert({
        where: { activityId },
        update: {
          executionSummary: data.executionSummary ?? undefined,
          results: data.results ?? undefined,
          conclusions: data.conclusions ?? undefined,
          followUp: data.followUp ?? undefined,
          requiresFollowUp: data.requiresFollowUp ?? false,
          reportStatus: data.reportStatus ?? ReportStatus.DRAFT_LAPORAN,
          updatedById: req.user!.id,
        },
        create: {
          activityId,
          executionSummary: data.executionSummary || null,
          results: data.results || null,
          conclusions: data.conclusions || null,
          followUp: data.followUp || null,
          requiresFollowUp: data.requiresFollowUp ?? false,
          reportStatus: data.reportStatus ?? ReportStatus.DRAFT_LAPORAN,
          createdById: req.user!.id,
          updatedById: req.user!.id,
        },
        include: { documents: true },
      });

      await appendTimeline({
        activityId,
        actorId: req.user!.id,
        eventType: 'REPORT_UPDATED',
        title: 'Laporan hasil kegiatan disimpan',
        description: `Status pelaporan: ${report.reportStatus}. Oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'UPDATE', entity: 'ActivityReport', entityId: report.id, details: { reportStatus: report.reportStatus }, req });

      res.json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  }
);

// Submit Report for Kabid Review
router.post(
  '/:activityId/report/submit',
  requirePermission('report:submit'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const report = await prisma.activityReport.upsert({
        where: { activityId },
        update: {
          reportStatus: ReportStatus.MENUNGGU_REVIEW,
          submittedAt: new Date(),
          updatedById: req.user!.id,
        },
        create: {
          activityId,
          reportStatus: ReportStatus.MENUNGGU_REVIEW,
          submittedAt: new Date(),
          createdById: req.user!.id,
          updatedById: req.user!.id,
        },
      });

      await notifyRoles({
        roles: [RoleCode.KABID, RoleCode.ADMIN],
        type: 'REPORT_PENDING_REVIEW',
        title: 'Laporan Menunggu Review',
        message: `${req.user!.fullName} mengajukan laporan kegiatan "${activity.title}" untuk direview.`,
        link: `/history/${activityId}`,
      });

      await appendTimeline({
        activityId,
        actorId: req.user!.id,
        eventType: 'REPORT_SUBMITTED',
        title: 'Laporan diajukan untuk review Kabid',
        description: `Diajukan oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'SUBMIT', entity: 'ActivityReport', entityId: report.id, req });
      res.json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  }
);

// Kabid Review & Approval / Revision
router.post(
  '/:activityId/review',
  requirePermission('report:review'),
  validateBody(reviewSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      const { decision, notes } = req.body;
      if (decision === ReviewDecision.REVISION_REQUIRED && (!notes || !notes.trim())) {
        throw new AppError(400, 'Catatan koreksi wajib diisi saat mengembalikan laporan untuk revisi.', 'NOTES_REQUIRED');
      }

      const review = await prisma.activityReview.create({
        data: {
          activityId,
          reviewerId: req.user!.id,
          decision,
          notes: notes || null,
        },
        include: { reviewer: { select: { id: true, fullName: true, position: true } } },
      });

      let newReportStatus: ReportStatus | undefined;
      if (decision === ReviewDecision.APPROVED) {
        newReportStatus = ReportStatus.LAPORAN_LENGKAP;
      } else if (decision === ReviewDecision.REVISION_REQUIRED) {
        newReportStatus = ReportStatus.PERLU_REVISI;
      }

      if (newReportStatus) {
        await prisma.activityReport.upsert({
          where: { activityId },
          update: {
            reportStatus: newReportStatus,
            approvedAt: decision === ReviewDecision.APPROVED ? new Date() : null,
            updatedById: req.user!.id,
          },
          create: {
            activityId,
            reportStatus: newReportStatus,
            approvedAt: decision === ReviewDecision.APPROVED ? new Date() : null,
            createdById: req.user!.id,
          },
        });
      }

      await notifyUser({
        userId: activity.createdById,
        type: decision === ReviewDecision.APPROVED ? 'REPORT_APPROVED' : 'REPORT_REVISION',
        title:
          decision === ReviewDecision.APPROVED
            ? 'Laporan Kegiatan Disetujui'
            : decision === ReviewDecision.REVISION_REQUIRED
            ? 'Laporan Perlu Revisi'
            : 'Catatan Review Baru',
        message: `${req.user!.fullName} memberikan hasil review pada "${activity.title}"${notes ? `: ${notes}` : '.'}`,
        link: `/history/${activityId}`,
      });

      await appendTimeline({
        activityId,
        actorId: req.user!.id,
        eventType: `REVIEW_${decision}`,
        title:
          decision === ReviewDecision.APPROVED
            ? 'Laporan Disetujui (Laporan Lengkap)'
            : decision === ReviewDecision.REVISION_REQUIRED
            ? 'Laporan Dikembalikan untuk Revisi'
            : 'Catatan Review Ditambahkan',
        description: notes || `Direview oleh ${req.user!.fullName}.`,
      });

      await recordAudit({
        action: 'REVIEW',
        entity: 'ActivityReview',
        entityId: review.id,
        details: { activityId, decision, notes },
        req,
      });

      res.status(201).json({ success: true, data: review });
    } catch (err) {
      next(err);
    }
  }
);

// Upload Report Documents (multi-file)
router.post(
  '/:activityId/report-documents',
  requirePermission('document:upload'),
  uploadDocuments.array('files', 15),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) throw new AppError(400, 'Pilih minimal satu file laporan.', 'NO_FILES');

      const report = await prisma.activityReport.upsert({
        where: { activityId },
        update: {},
        create: {
          activityId,
          reportStatus: ReportStatus.DRAFT_LAPORAN,
          createdById: req.user!.id,
        },
      });

      const category = (req.body.category as ReportDocumentCategory) || ReportDocumentCategory.LAINNYA;
      const title = (req.body.title as string) || null;

      const createdDocs = [];
      for (const file of files) {
        const stored = await storageService.saveFile('report-docs', file);
        const doc = await prisma.activityReportDocument.create({
          data: {
            reportId: report.id,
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
        activityId,
        actorId: req.user!.id,
        eventType: 'REPORT_DOC_UPLOADED',
        title: `${createdDocs.length} dokumen laporan diunggah`,
        description: `Kategori: ${category}. Oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'CREATE', entity: 'ActivityReportDocument', entityId: report.id, details: { count: createdDocs.length }, req });

      res.status(201).json({ success: true, data: createdDocs });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:activityId/report-documents/commit',
  requirePermission('document:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const files = Array.isArray(req.body.files) ? req.body.files : [];
      if (files.length === 0) throw new AppError(400, 'Metadata file laporan tidak boleh kosong.', 'NO_FILES');

      const report = await prisma.activityReport.upsert({
        where: { activityId },
        update: {},
        create: {
          activityId,
          reportStatus: ReportStatus.DRAFT_LAPORAN,
          createdById: req.user!.id,
        },
      });

      const category = (req.body.category as ReportDocumentCategory) || ReportDocumentCategory.LAINNYA;
      const title = (req.body.title as string) || null;

      const createdDocs = [];
      for (const f of files) {
        const storageKey = String(f.storageKey || '');
        if (!storageKey.startsWith('report-docs/') || storageKey.includes('..')) {
          throw new AppError(400, 'Storage key dokumen laporan tidak valid.', 'INVALID_STORAGE_KEY');
        }
        const exists = await storageService.fileExists(storageKey);
        if (!exists) {
          throw new AppError(400, `Berkas "${f.originalName}" belum berhasil diunggah ke storage.`, 'FILE_MISSING');
        }
        const doc = await prisma.activityReportDocument.create({
          data: {
            reportId: report.id,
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
        activityId,
        actorId: req.user!.id,
        eventType: 'REPORT_DOC_UPLOADED',
        title: `${createdDocs.length} dokumen laporan diunggah`,
        description: `Kategori: ${category}. Oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'CREATE', entity: 'ActivityReportDocument', entityId: report.id, details: { count: createdDocs.length, via: 'presigned' }, req });

      res.status(201).json({ success: true, data: createdDocs });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:activityId/report-documents/:docId',
  requirePermission('document:delete'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const docId = String(req.params.docId);
      const doc = await prisma.activityReportDocument.findUnique({ where: { id: docId } });
      if (!doc) throw new AppError(404, 'Dokumen laporan tidak ditemukan.', 'NOT_FOUND');

      await prisma.activityReportDocument.delete({ where: { id: docId } });
      await storageService.deleteFile(doc.storageKey);

      await recordAudit({ action: 'DELETE', entity: 'ActivityReportDocument', entityId: docId, req });
      res.json({ success: true, message: 'Dokumen laporan berhasil dihapus.' });
    } catch (err) {
      next(err);
    }
  }
);

// Upload Documentation Photos (multi-file)
router.post(
  '/:activityId/documentation',
  requirePermission('documentation:upload'),
  uploadImages.array('files', 20),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) throw new AppError(400, 'Pilih minimal satu gambar dokumentasi.', 'NO_FILES');

      const category = (req.body.category as PhotoCategory) || PhotoCategory.FOTO_KEGIATAN;
      const caption = (req.body.caption as string) || null;
      const description = (req.body.description as string) || null;

      const createdPhotos = [];
      for (const file of files) {
        const stored = await storageService.saveFile('documentation', file);
        const photo = await prisma.activityDocumentation.create({
          data: {
            activityId,
            category,
            caption: caption || file.originalname,
            description,
            originalName: stored.originalName,
            storageKey: stored.storageKey,
            mimeType: stored.mimeType,
            fileSize: stored.fileSize,
            uploadedById: req.user!.id,
          },
          include: { uploadedBy: { select: { id: true, fullName: true } } },
        });
        createdPhotos.push(photo);
      }

      await appendTimeline({
        activityId,
        actorId: req.user!.id,
        eventType: 'DOCUMENTATION_UPLOADED',
        title: `${createdPhotos.length} foto dokumentasi diunggah`,
        description: `Kategori: ${category}. Oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'CREATE', entity: 'ActivityDocumentation', entityId: activityId, details: { count: createdPhotos.length }, req });

      res.status(201).json({ success: true, data: createdPhotos });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:activityId/documentation/commit',
  requirePermission('documentation:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const activity = await prisma.activity.findFirst({ where: { id: activityId, deletedAt: null } });
      if (!activity) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');
      if (activity.status !== ActivityStatus.COMPLETED) {
        throw new AppError(
          400,
          'Status kegiatan harus diubah menjadi Terlaksana terlebih dahulu sebelum mengisi laporan atau mengunggah dokumentasi.',
          'ACTIVITY_NOT_COMPLETED'
        );
      }

      const files = Array.isArray(req.body.files) ? req.body.files : [];
      if (files.length === 0) throw new AppError(400, 'Metadata foto dokumentasi tidak boleh kosong.', 'NO_FILES');

      const category = (req.body.category as PhotoCategory) || PhotoCategory.FOTO_KEGIATAN;
      const caption = (req.body.caption as string) || null;
      const description = (req.body.description as string) || null;

      const createdPhotos = [];
      for (const f of files) {
        const storageKey = String(f.storageKey || '');
        if (!storageKey.startsWith('documentation/') || storageKey.includes('..')) {
          throw new AppError(400, 'Storage key dokumentasi tidak valid.', 'INVALID_STORAGE_KEY');
        }
        const exists = await storageService.fileExists(storageKey);
        if (!exists) {
          throw new AppError(400, `Berkas "${f.originalName}" belum berhasil diunggah ke storage.`, 'FILE_MISSING');
        }
        const photo = await prisma.activityDocumentation.create({
          data: {
            activityId,
            category,
            caption: caption || String(f.originalName),
            description,
            originalName: String(f.originalName),
            storageKey,
            mimeType: String(f.mimeType || 'application/octet-stream'),
            fileSize: Number(f.fileSize || 0),
            uploadedById: req.user!.id,
          },
          include: { uploadedBy: { select: { id: true, fullName: true } } },
        });
        createdPhotos.push(photo);
      }

      await appendTimeline({
        activityId,
        actorId: req.user!.id,
        eventType: 'DOCUMENTATION_UPLOADED',
        title: `${createdPhotos.length} foto dokumentasi diunggah`,
        description: `Kategori: ${category}. Oleh ${req.user!.fullName}.`,
      });

      await recordAudit({ action: 'CREATE', entity: 'ActivityDocumentation', entityId: activityId, details: { count: createdPhotos.length, via: 'presigned' }, req });

      res.status(201).json({ success: true, data: createdPhotos });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:activityId/documentation/:docId',
  requirePermission('documentation:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const docId = String(req.params.docId);
      const updated = await prisma.activityDocumentation.update({
        where: { id: docId },
        data: {
          caption: req.body.caption,
          description: req.body.description,
          category: req.body.category,
        },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:activityId/documentation/:docId',
  requirePermission('documentation:delete'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const docId = String(req.params.docId);
      const photo = await prisma.activityDocumentation.findUnique({ where: { id: docId } });
      if (!photo) throw new AppError(404, 'Dokumentasi tidak ditemukan.', 'NOT_FOUND');

      await prisma.activityDocumentation.delete({ where: { id: docId } });
      await storageService.deleteFile(photo.storageKey);

      await recordAudit({ action: 'DELETE', entity: 'ActivityDocumentation', entityId: docId, req });
      res.json({ success: true, message: 'Dokumentasi berhasil dihapus.' });
    } catch (err) {
      next(err);
    }
  }
);

// C.6 Auto-generate PDF Report
router.get(
  '/:activityId/export/pdf',
  requirePermission('report:export'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const act = await prisma.activity.findFirst({
        where: { id: activityId, deletedAt: null },
        include: ACTIVITY_DETAIL_INCLUDE,
      });
      if (!act) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      await recordAudit({ action: 'EXPORT', entity: 'ActivityReportPDF', entityId: activityId, req });

      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const safeName = act.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Laporan_${safeName}.pdf"`);
      doc.pipe(res);

      // Header
      doc.rect(0, 0, doc.page.width, 85).fill('#14243A');
      const logoPath = path.resolve(__dirname, '../../../assets/icon-dark.png');
      const textX = fs.existsSync(logoPath) ? 105 : 50;
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, 48, 18, { width: 46, height: 46 });
      }
      doc.fillColor('#C5A45B').fontSize(10).text('SISTEM INFORMASI MANAJEMEN KEGIATAN KERJA SAMA', textX, 22);
      doc.fillColor('#FFFFFF').fontSize(18).text('LAPORAN PELAKSANAAN KEGIATAN KERMA', textX, 38);
      doc.fillColor('#000000').moveDown(2.5);

      const addSection = (heading: string, content: string) => {
        doc.fontSize(12).fillColor('#1D3557').text(heading, { underline: true });
        doc.moveDown(0.3);
        doc.fontSize(10).fillColor('#1E293B').text(content || '-', { align: 'left' });
        doc.moveDown(0.8);
      };

      const startStr = act.startDate.toISOString().split('T')[0];
      const endStr = act.endDate.toISOString().split('T')[0];
      const waktu = `${startStr}${startStr !== endStr ? ` s.d. ${endStr}` : ''} (${act.startTime || '-'} - ${act.endTime || '-'} ${act.timezone})`;
      const tempat = [act.venueName, act.locationCity, act.locationProvince, act.locationCountry?.name].filter(Boolean).join(', ');
      const cpList = act.counterparts.map((c) => `- ${c.counterpart.name} (${c.counterpart.country.name})`).join('\n') || '-';
      const persList =
        act.personnel
          .map((p) => {
            const name = p.isExternal ? `${p.externalName} (${p.externalInstitution || 'Eksternal'})` : `${p.personnel?.rank || ''} ${p.personnel?.fullName || ''}`.trim();
            return `- ${name}${p.isPic ? ' [PIC]' : ''}${p.roleInActivity ? ` — ${p.roleInActivity}` : ''}`;
          })
          .join('\n') || '-';

      addSection('1. IDENTITAS KEGIATAN', `Nama Kegiatan: ${act.title}\nJenis Kegiatan: ${act.customActivityType || act.activityType.name}\nInstansi Penyelenggara: ${act.organizerInstitution || '-'}\nLingkup / Format: ${act.scope} / ${act.executionFormat}\nStatus Kegiatan: ${act.status}\nStatus Laporan: ${act.report?.reportStatus || 'BELUM_DILAPORKAN'}`);
      addSection('2. WAKTU DAN TEMPAT', `Waktu Pelaksanaan: ${waktu}\nLokasi / Tempat: ${tempat || '-'}\nAlamat: ${act.locationAddress || '-'}`);
      addSection('3. COUNTERPART YANG TERLIBAT', cpList);
      addSection('4. PERSONEL YANG TERLIBAT', persList);
      addSection('5. URAIAN PELAKSANAAN', act.report?.executionSummary || act.description || '-');
      addSection('6. HASIL KEGIATAN', act.report?.results || '-');
      addSection('7. DOKUMENTASI & LAMPIRAN', `Jumlah Dokumen Laporan: ${act.report?.documents.length || 0} berkas\nJumlah Foto Dokumentasi: ${act.documentation.length} foto\n${act.documentation.map((d, i) => `${i + 1}. ${d.caption || d.originalName} (${d.category})`).join('\n')}`);
      addSection('8. KESIMPULAN DAN TINDAK LANJUT', `Kesimpulan:\n${act.report?.conclusions || '-'}\n\nTindak Lanjut:\n${act.report?.followUp || '-'}`);

      doc.end();
    } catch (err) {
      next(err);
    }
  }
);

// C.6 Auto-generate DOCX Report
router.get(
  '/:activityId/export/docx',
  requirePermission('report:export'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const activityId = String(req.params.activityId);
      const act = await prisma.activity.findFirst({
        where: { id: activityId, deletedAt: null },
        include: ACTIVITY_DETAIL_INCLUDE,
      });
      if (!act) throw new AppError(404, 'Kegiatan tidak ditemukan.', 'NOT_FOUND');

      await recordAudit({ action: 'EXPORT', entity: 'ActivityReportDOCX', entityId: activityId, req });

      const startStr = act.startDate.toISOString().split('T')[0];
      const endStr = act.endDate.toISOString().split('T')[0];
      const waktu = `${startStr}${startStr !== endStr ? ` s.d. ${endStr}` : ''} (${act.startTime || '-'} - ${act.endTime || '-'} ${act.timezone})`;
      const tempat = [act.venueName, act.locationCity, act.locationProvince, act.locationCountry?.name].filter(Boolean).join(', ');

      const headingPara = (text: string) =>
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 240, after: 100 },
          border: { bottom: { color: '1D3557', space: 4, style: BorderStyle.SINGLE, size: 6 } },
          children: [new TextRun({ text, bold: true, color: '14243A', size: 24 })],
        });

      const bodyPara = (text: string) =>
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: text || '-', size: 22 })],
        });

      const children: Paragraph[] = [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
          children: [new TextRun({ text: 'OPERASIONAL KERMA — SISTEM INFORMASI MANAJEMEN KEGIATAN KERJA SAMA', bold: true, color: 'C5A45B', size: 20 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 300 },
          children: [new TextRun({ text: 'LAPORAN HASIL PELAKSANAAN KEGIATAN', bold: true, color: '14243A', size: 32 })],
        }),

        headingPara('1. IDENTITAS KEGIATAN'),
        bodyPara(`Nama Kegiatan: ${act.title}`),
        bodyPara(`Jenis Kegiatan: ${act.customActivityType || act.activityType.name}`),
        bodyPara(`Instansi Penyelenggara: ${act.organizerInstitution || '-'}`),
        bodyPara(`Klasifikasi: ${act.scope} | ${act.organizerOrigin} | ${act.executionFormat}`),
        bodyPara(`Status Pelaporan: ${act.report?.reportStatus || 'BELUM_DILAPORKAN'}`),

        headingPara('2. WAKTU DAN TEMPAT'),
        bodyPara(`Waktu: ${waktu}`),
        bodyPara(`Tempat / Venue: ${tempat || '-'}`),
        bodyPara(`Alamat: ${act.locationAddress || '-'}`),

        headingPara('3. COUNTERPART'),
        ...(act.counterparts.length > 0
          ? act.counterparts.map((c) => bodyPara(`• ${c.counterpart.name} (${c.counterpart.country.name})`))
          : [bodyPara('-')]),

        headingPara('4. PERSONEL YANG TERLIBAT'),
        ...(act.personnel.length > 0
          ? act.personnel.map((p) => {
              const name = p.isExternal ? `${p.externalName} (${p.externalInstitution || 'Eksternal'})` : `${p.personnel?.rank || ''} ${p.personnel?.fullName || ''}`.trim();
              return bodyPara(`• ${name}${p.isPic ? ' [PIC]' : ''}${p.roleInActivity ? ` — ${p.roleInActivity}` : ''}`);
            })
          : [bodyPara('-')]),

        headingPara('5. URAIAN PELAKSANAAN'),
        bodyPara(act.report?.executionSummary || act.description || '-'),

        headingPara('6. HASIL KEGIATAN'),
        bodyPara(act.report?.results || '-'),

        headingPara('7. DOKUMENTASI'),
        bodyPara(`Total Dokumen Laporan: ${act.report?.documents.length || 0} berkas | Total Foto Dokumentasi: ${act.documentation.length} foto`),
        ...act.documentation.map((d, idx) => bodyPara(`${idx + 1}. ${d.caption || d.originalName} (${d.category})`)),

        headingPara('8. KESIMPULAN DAN TINDAK LANJUT'),
        bodyPara(`Kesimpulan: ${act.report?.conclusions || '-'}`),
        bodyPara(`Tindak Lanjut: ${act.report?.followUp || '-'}`),
      ];

      const wordDoc = new Document({
        sections: [{ children }],
      });

      const buffer = await Packer.toBuffer(wordDoc);
      const safeName = act.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="Laporan_${safeName}.docx"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
