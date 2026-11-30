import { prisma } from '../config/prisma';

export async function appendTimeline(params: {
  activityId: string;
  actorId?: string | null;
  eventType: string;
  title: string;
  description?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await prisma.activityTimeline.create({
    data: {
      activityId: params.activityId,
      actorId: params.actorId ?? null,
      eventType: params.eventType,
      title: params.title,
      description: params.description,
      metadata: (params.metadata as object) ?? undefined,
    },
  });
}
