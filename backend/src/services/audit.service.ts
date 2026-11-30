import { Request } from 'express';
import { prisma } from '../config/prisma';

export interface AuditEntry {
  userId?: string | null;
  userEmail?: string | null;
  userRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  req?: Request;
}

export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    const ipAddress =
      entry.req?.ip ||
      (entry.req?.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
      null;
    const userAgent = entry.req?.headers['user-agent'] || null;

    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? entry.req?.user?.id ?? null,
        userEmail: entry.userEmail ?? entry.req?.user?.email ?? null,
        userRole: entry.userRole ?? entry.req?.user?.roleCode ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        details: (entry.details as object) ?? undefined,
        ipAddress,
        userAgent,
      },
    });
  } catch (err) {
    console.error('[AuditLog Error]', err);
  }
}
