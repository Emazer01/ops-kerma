import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { AppError } from '../../middleware/errorHandler';
import { validateUploadMeta } from '../../middleware/upload';
import { storageService } from '../../services/storage.service';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

const presignSchema = z.object({
  folder: z.enum(['activity-docs', 'report-docs', 'documentation', 'archive-docs']),
  files: z
    .array(
      z.object({
        originalName: z.string().min(1).max(255),
        mimeType: z.string().optional().default('application/octet-stream'),
        fileSize: z.number().int().positive(),
      })
    )
    .min(1)
    .max(20),
});

router.post('/presign-upload', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = presignSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'Metadata file upload tidak valid.', 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const { folder, files } = parsed.data;
    const isImageFolder = folder === 'documentation';
    const requiredPerm = isImageFolder ? 'documentation:upload' : 'document:upload';
    const permissions = req.user?.permissions || [];
    if (!permissions.includes(requiredPerm)) {
      throw new AppError(403, 'Anda tidak memiliki izin mengunggah berkas ini.', 'FORBIDDEN');
    }

    if (files.length > (isImageFolder ? 20 : 15)) {
      throw new AppError(400, `Maksimum ${isImageFolder ? 20 : 15} file per unggahan.`, 'TOO_MANY_FILES');
    }

    for (const f of files) {
      validateUploadMeta(
        { originalName: f.originalName, mimeType: f.mimeType, fileSize: f.fileSize },
        isImageFolder ? 'image' : 'document'
      );
    }

    if (env.storageDriver !== 's3') {
      res.json({
        success: true,
        data: { driver: 'local', items: [] },
      });
      return;
    }

    const items = await Promise.all(
      files.map(async (f) => {
        const signed = await storageService.createPresignedUploadUrl(
          folder,
          f.originalName,
          f.mimeType,
          600
        );
        return {
          storageKey: signed.storageKey,
          uploadUrl: signed.uploadUrl,
          originalName: f.originalName,
          mimeType: signed.mimeType,
          fileSize: f.fileSize,
        };
      })
    );

    res.json({
      success: true,
      data: { driver: 's3', items },
    });
  } catch (err) {
    next(err);
  }
});

type BucketType = 'activity-doc' | 'report-doc' | 'documentation' | 'archive-doc';

async function resolveFileRecord(bucket: BucketType, fileId: string) {
  if (bucket === 'activity-doc') {
    const rec = await prisma.activityDocument.findUnique({ where: { id: fileId } });
    return rec ? { ...rec, entityName: 'ActivityDocument' } : null;
  }
  if (bucket === 'report-doc') {
    const rec = await prisma.activityReportDocument.findUnique({ where: { id: fileId } });
    return rec ? { ...rec, entityName: 'ActivityReportDocument' } : null;
  }
  if (bucket === 'documentation') {
    const rec = await prisma.activityDocumentation.findUnique({ where: { id: fileId } });
    return rec ? { ...rec, entityName: 'ActivityDocumentation' } : null;
  }
  if (bucket === 'archive-doc') {
    const rec = await prisma.archiveDocument.findUnique({ where: { id: fileId } });
    return rec ? { ...rec, entityName: 'ArchiveDocument' } : null;
  }
  return null;
}

async function handleFileStream(req: Request, res: Response, next: NextFunction, mode: 'preview' | 'download') {
  try {
    const bucket = String(req.params.bucket) as BucketType;
    const fileId = String(req.params.fileId);

    if (!['activity-doc', 'report-doc', 'documentation', 'archive-doc'].includes(bucket)) {
      throw new AppError(400, 'Bucket dokumen tidak valid.', 'INVALID_BUCKET');
    }

    const fileRec = await resolveFileRecord(bucket, fileId);
    if (!fileRec) {
      throw new AppError(404, 'Dokumen tidak ditemukan.', 'NOT_FOUND');
    }

    const exists = await storageService.fileExists(fileRec.storageKey);
    if (!exists) {
      throw new AppError(404, 'File fisik tidak ditemukan di penyimpanan.', 'FILE_MISSING');
    }

    await recordAudit({
      action: mode === 'download' ? 'DOWNLOAD' : 'PREVIEW',
      entity: fileRec.entityName,
      entityId: fileId,
      details: { fileName: fileRec.originalName },
      req,
    });

    const safeFileName = encodeURIComponent(fileRec.originalName);
    res.setHeader('Content-Type', fileRec.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      mode === 'preview' ? `inline; filename*=UTF-8''${safeFileName}` : `attachment; filename*=UTF-8''${safeFileName}`
    );

    const stream = await storageService.getFileStream(fileRec.storageKey);
    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

router.get('/:bucket/:fileId/preview', requirePermission('document:download'), (req, res, next) =>
  handleFileStream(req, res, next, 'preview')
);

router.get('/:bucket/:fileId/download', requirePermission('document:download'), (req, res, next) =>
  handleFileStream(req, res, next, 'download')
);

export default router;
