import { RoleCode } from '@prisma/client';
import { prisma } from '../config/prisma';

export async function notifyUser(params: {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link,
    },
  });
}

export async function notifyRoles(params: {
  roles: RoleCode[];
  type: string;
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      role: { code: { in: params.roles } },
    },
    select: { id: true },
  });

  if (users.length === 0) return;

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link,
    })),
  });
}
