import { Router, Request, Response, NextFunction } from 'express';
import { RoleCode } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    const general = settings.find((s) => s.key === 'general')?.value || {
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
    };
    res.json({ success: true, data: general });
  } catch (err) {
    next(err);
  }
});

router.put('/', requireRole(RoleCode.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await prisma.systemSetting.upsert({
      where: { key: 'general' },
      update: { value: req.body },
      create: {
        key: 'general',
        value: req.body,
        description: 'Pengaturan umum operasional aplikasi KERMA',
      },
    });
    await recordAudit({ action: 'UPDATE', entity: 'SystemSetting', entityId: updated.id, details: req.body, req });
    res.json({ success: true, data: updated.value });
  } catch (err) {
    next(err);
  }
});

export default router;
