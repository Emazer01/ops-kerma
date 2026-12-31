import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { RoleCode } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate, invalidateAuthUserCache } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

const createUserSchema = z.object({
  email: z.string().email('Email tidak valid.'),
  password: z.string().min(8, 'Password minimal 8 karakter.'),
  personnelId: z.string().uuid().optional().nullable(),
  fullName: z.string().min(2, 'Nama lengkap wajib diisi.').optional(),
  nip: z.string().optional().nullable(),
  rank: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  bidang: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  roleCode: z.nativeEnum(RoleCode),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = createUserSchema.partial().extend({
  password: z.string().min(8).optional().or(z.literal('')),
});

const updateRolePermsSchema = z.object({
  permissionCodes: z.array(z.string()),
});

router.get('/', requireRole(RoleCode.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { unit: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { role: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: users.map((u) => ({
        id: u.id,
        email: u.email,
        personnelId: u.personnelId,
        fullName: u.fullName,
        nip: u.nip,
        rank: u.rank,
        position: u.position,
        bidang: u.bidang,
        unit: u.unit,
        phone: u.phone,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        roleCode: u.role.code,
        roleName: u.role.name,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole(RoleCode.ADMIN),
  validateBody(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const role = await prisma.role.findUnique({ where: { code: data.roleCode } });
      if (!role) throw new AppError(400, 'Role tidak valid.', 'INVALID_ROLE');

      let personnelData: {
        fullName: string;
        nip: string | null;
        rank: string | null;
        position: string | null;
        bidang: string | null;
        unit: string | null;
        phone: string | null;
      } | null = null;

      if (data.personnelId) {
        const p = await prisma.personnel.findFirst({ where: { id: data.personnelId, deletedAt: null } });
        if (!p) throw new AppError(400, 'Personel yang dipilih tidak ditemukan.', 'INVALID_PERSONNEL');
        personnelData = {
          fullName: p.fullName,
          nip: p.nip,
          rank: p.rank,
          position: p.position,
          bidang: p.bidang,
          unit: p.unit,
          phone: p.phone,
        };
      }

      if (!personnelData && !data.fullName) {
        throw new AppError(400, 'Personel atau nama lengkap wajib diisi.', 'VALIDATION_ERROR');
      }

      const passwordHash = await bcrypt.hash(data.password, 12);
      const user = await prisma.user.create({
        data: {
          email: data.email.toLowerCase().trim(),
          passwordHash,
          personnelId: data.personnelId || null,
          fullName: personnelData?.fullName || data.fullName,
          nip: personnelData ? personnelData.nip : data.nip || null,
          rank: personnelData ? personnelData.rank : data.rank || null,
          position: personnelData ? personnelData.position : data.position || null,
          bidang: personnelData ? personnelData.bidang : data.bidang || null,
          unit: personnelData ? personnelData.unit : data.unit || null,
          phone: personnelData ? personnelData.phone : data.phone || null,
          roleId: role.id,
          isActive: data.isActive ?? true,
        },
        include: { role: true },
      });

      await recordAudit({
        action: 'CREATE',
        entity: 'User',
        entityId: user.id,
        details: { email: user.email, roleCode: user.role.code },
        req,
      });

      res.status(201).json({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          roleCode: user.role.code,
          roleName: user.role.name,
          isActive: user.isActive,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requireRole(RoleCode.ADMIN),
  validateBody(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const existing = await prisma.user.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new AppError(404, 'User tidak ditemukan.', 'NOT_FOUND');

      const data = req.body;
      let roleId = existing.roleId;
      if (data.roleCode) {
        const role = await prisma.role.findUnique({ where: { code: data.roleCode } });
        if (!role) throw new AppError(400, 'Role tidak valid.', 'INVALID_ROLE');
        roleId = role.id;
      }

      let synced: Record<string, unknown> = {};
      if (data.personnelId) {
        const p = await prisma.personnel.findFirst({ where: { id: data.personnelId, deletedAt: null } });
        if (!p) throw new AppError(400, 'Personel yang dipilih tidak ditemukan.', 'INVALID_PERSONNEL');
        synced = {
          personnelId: p.id,
          fullName: p.fullName,
          nip: p.nip,
          rank: p.rank,
          position: p.position,
          bidang: p.bidang,
          unit: p.unit,
          phone: p.phone,
        };
      }

      const updatePayload: Record<string, unknown> = {
        email: data.email ? data.email.toLowerCase().trim() : existing.email,
        fullName: data.fullName ?? existing.fullName,
        nip: data.nip !== undefined ? data.nip : existing.nip,
        rank: data.rank !== undefined ? data.rank : existing.rank,
        position: data.position !== undefined ? data.position : existing.position,
        bidang: data.bidang !== undefined ? data.bidang : existing.bidang,
        unit: data.unit !== undefined ? data.unit : existing.unit,
        phone: data.phone !== undefined ? data.phone : existing.phone,
        isActive: data.isActive !== undefined ? data.isActive : existing.isActive,
        roleId,
        ...synced,
      };

      if (data.password && data.password.length >= 8) {
        updatePayload.passwordHash = await bcrypt.hash(data.password, 12);
      }

      const updated = await prisma.user.update({
        where: { id },
        data: updatePayload,
        include: { role: true },
      });
      invalidateAuthUserCache(id);

      await recordAudit({
        action: 'UPDATE',
        entity: 'User',
        entityId: id,
        details: { email: updated.email, roleCode: updated.role.code, isActive: updated.isActive },
        req,
      });

      res.json({
        success: true,
        data: {
          id: updated.id,
          email: updated.email,
          fullName: updated.fullName,
          roleCode: updated.role.code,
          roleName: updated.role.name,
          isActive: updated.isActive,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requireRole(RoleCode.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    if (id === req.user!.id) {
      throw new AppError(400, 'Tidak dapat menghapus akun yang sedang digunakan.', 'SELF_DELETE');
    }
    await prisma.user.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    invalidateAuthUserCache(id);
    await recordAudit({ action: 'DELETE', entity: 'User', entityId: id, req });
    res.json({ success: true, message: 'Pengguna berhasil dinonaktifkan dan dihapus.' });
  } catch (err) {
    next(err);
  }
});

router.get('/roles/list', requireRole(RoleCode.ADMIN), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { users: true } },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
    ]);

    res.json({
      success: true,
      data: {
        roles: roles.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          description: r.description,
          userCount: r._count.users,
          permissions: r.rolePermissions.map((rp) => rp.permission.code),
        })),
        allPermissions: permissions,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/roles/:roleId/permissions',
  requireRole(RoleCode.ADMIN),
  validateBody(updateRolePermsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const roleId = String(req.params.roleId);
      const role = await prisma.role.findUnique({ where: { id: roleId } });
      if (!role) throw new AppError(404, 'Role tidak ditemukan.', 'NOT_FOUND');

      const { permissionCodes } = req.body;
      const perms = await prisma.permission.findMany({
        where: { code: { in: permissionCodes } },
      });

      await prisma.$transaction([
        prisma.rolePermission.deleteMany({ where: { roleId } }),
        prisma.rolePermission.createMany({
          data: perms.map((p) => ({ roleId, permissionId: p.id })),
        }),
      ]);
      invalidateAuthUserCache();

      await recordAudit({
        action: 'UPDATE',
        entity: 'RolePermission',
        entityId: roleId,
        details: { roleCode: role.code, permissionCount: perms.length },
        req,
      });

      res.json({ success: true, message: 'Hak akses role berhasil diperbarui.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
