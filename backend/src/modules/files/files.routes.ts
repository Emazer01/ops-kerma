import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { AppError } from '../../middleware/errorHandler';
import { storageService } from '../../services/storage.service';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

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
