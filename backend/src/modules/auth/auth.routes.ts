import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../../services/audit.service';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi.'),
  newPassword: z.string().min(8, 'Password baru minimal 8 karakter.'),
});

function signTokens(user: { id: string; email: string; roleCode: string }) {
  const accessToken = jwt.sign(
    { sub: user.id, email: user.email, roleCode: user.roleCode },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
  const refreshToken = jwt.sign(
    { sub: user.id, type: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'] }
  );
  return { accessToken, refreshToken };
}

router.post(
  '/login',
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const user = await prisma.user.findFirst({
        where: { email: email.toLowerCase().trim(), deletedAt: null },
        include: {
          role: {
            include: {
              rolePermissions: { include: { permission: true } },
            },
          },
        },
      });

      if (!user || !user.isActive) {
        throw new AppError(401, 'Email atau password salah, atau akun tidak aktif.', 'INVALID_CREDENTIALS');
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        throw new AppError(401, 'Email atau password salah.', 'INVALID_CREDENTIALS');
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      const tokens = signTokens({
        id: user.id,
        email: user.email,
        roleCode: user.role.code,
      });

      await recordAudit({
        userId: user.id,
        userEmail: user.email,
        userRole: user.role.code,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id,
        req,
      });

      res.json({
        success: true,
        data: {
          ...tokens,
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            nip: user.nip,
            rank: user.rank,
            position: user.position,
            unit: user.unit,
            roleCode: user.role.code,
            roleName: user.role.name,
            permissions: user.role.rolePermissions.map((rp) => rp.permission.code),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/refresh',
  validateBody(refreshSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body;
      const decoded = jwt.verify(refreshToken, env.jwtRefreshSecret) as { sub: string; type?: string };
      if (decoded.type !== 'refresh') {
        throw new AppError(401, 'Refresh token tidak valid.', 'INVALID_TOKEN');
      }

      const user = await prisma.user.findFirst({
        where: { id: decoded.sub, isActive: true, deletedAt: null },
        include: { role: true },
      });
      if (!user) {
        throw new AppError(401, 'Akun tidak ditemukan atau tidak aktif.', 'UNAUTHORIZED');
      }

      const tokens = signTokens({
        id: user.id,
        email: user.email,
        roleCode: user.role.code,
      });

      res.json({ success: true, data: tokens });
    } catch (err) {
      next(new AppError(401, 'Sesi refresh kedaluwarsa. Silakan login ulang.', 'INVALID_TOKEN'));
    }
  }
);

router.post('/logout', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await recordAudit({
      action: 'LOGOUT',
      entity: 'User',
      entityId: req.user!.id,
      req,
    });
    res.json({ success: true, message: 'Logout berhasil.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        role: {
          include: { rolePermissions: { include: { permission: true } } },
        },
      },
    });
    if (!user) {
      throw new AppError(404, 'User tidak ditemukan.', 'NOT_FOUND');
    }
    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        nip: user.nip,
        rank: user.rank,
        position: user.position,
        unit: user.unit,
        phone: user.phone,
        roleCode: user.role.code,
        roleName: user.role.name,
        permissions: user.role.rolePermissions.map((rp) => rp.permission.code),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) throw new AppError(404, 'User tidak ditemukan.', 'NOT_FOUND');

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new AppError(400, 'Password saat ini tidak sesuai.', 'INVALID_PASSWORD');
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);
      await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

      await recordAudit({
        action: 'UPDATE',
        entity: 'UserPassword',
        entityId: user.id,
        req,
      });

      res.json({ success: true, message: 'Password berhasil diperbarui.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
