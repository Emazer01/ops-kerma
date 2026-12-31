import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { RoleCode } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from './errorHandler';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roleCode: RoleCode;
  roleName: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  email: string;
  roleCode: RoleCode;
}

const AUTH_CACHE_TTL_MS = 60_000; // 60 seconds
const authUserCache = new Map<string, { user: AuthUser; expiresAt: number }>();

export function invalidateAuthUserCache(userId?: string): void {
  if (userId) {
    authUserCache.delete(userId);
  } else {
    authUserCache.clear();
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Sesi autentikasi tidak ditemukan. Silakan login kembali.', 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;

    const now = Date.now();
    const cached = authUserCache.get(decoded.sub);
    if (cached && cached.expiresAt > now) {
      req.user = cached.user;
      next();
      return;
    }

    const user = await prisma.user.findFirst({
      where: {
        id: decoded.sub,
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: {
          select: {
            code: true,
            name: true,
            rolePermissions: {
              select: {
                permission: {
                  select: { code: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      authUserCache.delete(decoded.sub);
      throw new AppError(401, 'Akun tidak aktif atau tidak ditemukan.', 'UNAUTHORIZED');
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roleCode: user.role.code,
      roleName: user.role.name,
      permissions: user.role.rolePermissions.map((rp) => rp.permission.code),
    };

    authUserCache.set(user.id, { user: authUser, expiresAt: now + AUTH_CACHE_TTL_MS });
    req.user = authUser;

    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'Token tidak valid atau telah kedaluwarsa.', 'INVALID_TOKEN'));
  }
}
