import { NextFunction, Request, Response } from 'express';
import { RoleCode } from '@prisma/client';
import { AppError } from './errorHandler';

export function requireRole(...roles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Autentikasi diperlukan.', 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.roleCode)) {
      next(
        new AppError(
          403,
          'Anda tidak memiliki kewenangan role untuk mengakses sumber daya ini.',
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Autentikasi diperlukan.', 'UNAUTHORIZED'));
      return;
    }
    if (req.user.roleCode === RoleCode.ADMIN) {
      next();
      return;
    }
    const hasAll = requiredPermissions.every((perm) => req.user!.permissions.includes(perm));
    if (!hasAll) {
      next(
        new AppError(
          403,
          'Anda tidak memiliki izin operasional untuk tindakan ini.',
          'FORBIDDEN'
        )
      );
      return;
    }
    next();
  };
}
