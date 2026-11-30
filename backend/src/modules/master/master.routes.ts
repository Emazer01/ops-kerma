import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

// ==================== ACTIVITY TYPES ====================
const activityTypeSchema = z.object({
  code: z.string().min(2).optional(),
  name: z.string().min(2, 'Nama jenis kegiatan wajib diisi.'),
  description: z.string().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Format warna hex tidak valid.').default('#1D3557'),
  isOther: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional().default(10),
});

router.get('/activity-types', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.activityType.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      include: { _count: { select: { activities: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/activity-types',
  requirePermission('master:write'),
  validateBody(activityTypeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const code =
        data.code ||
        data.name
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_|_$/g, '') +
          '_' +
          Date.now().toString().slice(-4);

      const created = await prisma.activityType.create({
        data: {
          code,
          name: data.name,
          description: data.description || null,
          color: data.color || '#1D3557',
          isOther: Boolean(data.isOther),
          isActive: data.isActive ?? true,
          sortOrder: data.sortOrder ?? 10,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'ActivityType', entityId: created.id, details: { name: created.name }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/activity-types/:id',
  requirePermission('master:write'),
  validateBody(activityTypeSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.activityType.update({
        where: { id },
        data: req.body,
      });
      await recordAudit({ action: 'UPDATE', entity: 'ActivityType', entityId: id, details: req.body, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/activity-types/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const usageCount = await prisma.activity.count({ where: { activityTypeId: id, deletedAt: null } });
    if (usageCount > 0) {
      throw new AppError(
        400,
        `Jenis kegiatan tidak dapat dihapus karena sedang digunakan oleh ${usageCount} kegiatan. Nonaktifkan saja kategori ini.`,
        'IN_USE'
      );
    }
    await prisma.activityType.delete({ where: { id } });
    await recordAudit({ action: 'DELETE', entity: 'ActivityType', entityId: id, req });
    res.json({ success: true, message: 'Jenis kegiatan berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== PERSONNEL ====================
const personnelSchema = z.object({
  fullName: z.string().min(2, 'Nama lengkap wajib diisi.'),
  nip: z.string().optional().nullable(),
  rank: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  bidang: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/personnel', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.personnel.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { nip: { contains: search, mode: 'insensitive' } },
                { rank: { contains: search, mode: 'insensitive' } },
                { bidang: { contains: search, mode: 'insensitive' } },
                { unit: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { fullName: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/personnel',
  requirePermission('master:write'),
  validateBody(personnelSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const created = await prisma.personnel.create({
        data: {
          fullName: data.fullName,
          nip: data.nip || null,
          rank: data.rank || null,
          position: data.position || null,
          bidang: data.bidang || null,
          unit: data.unit || null,
          email: data.email || null,
          phone: data.phone || null,
          isActive: data.isActive ?? true,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'Personnel', entityId: created.id, details: { fullName: created.fullName }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/personnel/:id',
  requirePermission('master:write'),
  validateBody(personnelSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const data = req.body;
      const updated = await prisma.personnel.update({
        where: { id },
        data: {
          ...data,
          email: data.email === '' ? null : data.email,
          nip: data.nip === '' ? null : data.nip,
        },
      });
      await recordAudit({ action: 'UPDATE', entity: 'Personnel', entityId: id, details: { fullName: updated.fullName }, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/personnel/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.personnel.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await recordAudit({ action: 'DELETE', entity: 'Personnel', entityId: id, req });
    res.json({ success: true, message: 'Data personel berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== COUNTERPARTS ====================
const counterpartSchema = z.object({
  name: z.string().min(2, 'Nama counterpart wajib diisi.'),
  countryId: z.string().uuid('Negara wajib dipilih.'),
  institution: z.string().optional().nullable(),
  organization: z.string().optional().nullable(),
  counterpartType: z.string().optional().nullable(),
  contactPerson: z.string().optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal('')),
  contactPhone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/counterparts', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const countryId = req.query.countryId as string | undefined;
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.counterpart.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(countryId ? { countryId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { institution: { contains: search, mode: 'insensitive' } },
                { organization: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { country: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/counterparts',
  requirePermission('master:write'),
  validateBody(counterpartSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const created = await prisma.counterpart.create({
        data: {
          name: data.name,
          countryId: data.countryId,
          institution: data.institution || null,
          organization: data.organization || null,
          counterpartType: data.counterpartType || null,
          contactPerson: data.contactPerson || null,
          contactEmail: data.contactEmail || null,
          contactPhone: data.contactPhone || null,
          notes: data.notes || null,
          isActive: data.isActive ?? true,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'CREATE', entity: 'Counterpart', entityId: created.id, details: { name: created.name }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/counterparts/:id',
  requirePermission('master:write'),
  validateBody(counterpartSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const data = req.body;
      const updated = await prisma.counterpart.update({
        where: { id },
        data: {
          ...data,
          contactEmail: data.contactEmail === '' ? null : data.contactEmail,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'UPDATE', entity: 'Counterpart', entityId: id, details: { name: updated.name }, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/counterparts/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.counterpart.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await recordAudit({ action: 'DELETE', entity: 'Counterpart', entityId: id, req });
    res.json({ success: true, message: 'Data counterpart berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== COUNTRIES, LOCATIONS, VENUES ====================
const countrySchema = z.object({
  iso2: z.string().length(2),
  iso3: z.string().max(3).optional().nullable(),
  name: z.string().min(2),
  region: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/countries', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const items = await prisma.country.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { iso2: { contains: search, mode: 'insensitive' } },
              { region: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/countries',
  requirePermission('master:write'),
  validateBody(countrySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.country.create({
        data: {
          iso2: req.body.iso2.toUpperCase(),
          iso3: req.body.iso3 ? req.body.iso3.toUpperCase() : null,
          name: req.body.name,
          region: req.body.region || null,
          isActive: req.body.isActive ?? true,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'Country', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

const locationSchema = z.object({
  countryId: z.string().uuid(),
  province: z.string().optional().nullable(),
  city: z.string().min(2),
  isActive: z.boolean().optional().default(true),
});

router.get('/locations', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const countryId = req.query.countryId as string | undefined;
    const items = await prisma.location.findMany({
      where: countryId ? { countryId } : undefined,
      include: { country: true, venues: true },
      orderBy: [{ country: { name: 'asc' } }, { city: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/locations',
  requirePermission('master:write'),
  validateBody(locationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.location.create({
        data: {
          countryId: req.body.countryId,
          province: req.body.province || null,
          city: req.body.city,
          isActive: req.body.isActive ?? true,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'CREATE', entity: 'Location', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/locations/:id',
  requirePermission('master:write'),
  validateBody(locationSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.location.update({
        where: { id },
        data: req.body,
        include: { country: true },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/locations/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.location.delete({ where: { id } });
    res.json({ success: true, message: 'Lokasi berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

const venueSchema = z.object({
  locationId: z.string().uuid(),
  name: z.string().min(2),
  address: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/venues', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const locationId = req.query.locationId as string | undefined;
    const items = await prisma.venue.findMany({
      where: locationId ? { locationId } : undefined,
      include: { location: { include: { country: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/venues',
  requirePermission('master:write'),
  validateBody(venueSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.venue.create({
        data: {
          locationId: req.body.locationId,
          name: req.body.name,
          address: req.body.address || null,
          isActive: req.body.isActive ?? true,
        },
        include: { location: { include: { country: true } } },
      });
      await recordAudit({ action: 'CREATE', entity: 'Venue', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/venues/:id',
  requirePermission('master:write'),
  validateBody(venueSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.venue.update({
        where: { id },
        data: req.body,
        include: { location: { include: { country: true } } },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/venues/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.venue.delete({ where: { id } });
    res.json({ success: true, message: 'Venue berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
