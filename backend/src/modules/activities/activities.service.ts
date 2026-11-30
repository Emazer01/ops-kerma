import { prisma } from '../../config/prisma';

export interface ConflictCheckInput {
  excludeActivityId?: string;
  startDate: string;
  endDate: string;
  startTime?: string | null;
  endTime?: string | null;
  personnelIds: string[];
  venueId?: string | null;
  venueName?: string | null;
}

export interface ConflictDetail {
  type: 'PERSONNEL_CONFLICT' | 'VENUE_CONFLICT';
  activityId: string;
  activityTitle: string;
  startDate: Date;
  endDate: Date;
  startTime: string | null;
  endTime: string | null;
  personnelId?: string;
  personnelName?: string;
  venueName?: string;
}

function timesOverlap(
  aStart?: string | null,
  aEnd?: string | null,
  bStart?: string | null,
  bEnd?: string | null
): boolean {
  if (!aStart || !aEnd || !bStart || !bEnd) return true; // Full day or unspecified time counts as potential overlap
  return aStart < bEnd && bStart < aEnd;
}

export async function detectScheduleConflicts(input: ConflictCheckInput): Promise<ConflictDetail[]> {
  const start = new Date(input.startDate);
  const end = new Date(input.endDate);

  const overlappingActivities = await prisma.activity.findMany({
    where: {
      deletedAt: null,
      status: { notIn: ['CANCELLED', 'POSTPONED'] },
      ...(input.excludeActivityId ? { id: { not: input.excludeActivityId } } : {}),
      startDate: { lte: end },
      endDate: { gte: start },
    },
    include: {
      personnel: {
        include: { personnel: true },
      },
    },
  });

  const conflicts: ConflictDetail[] = [];

  for (const act of overlappingActivities) {
    const timeMatches = timesOverlap(input.startTime, input.endTime, act.startTime, act.endTime);
    if (!timeMatches) continue;

    // 1. Check personnel conflicts
    if (input.personnelIds.length > 0) {
      for (const ap of act.personnel) {
        if (ap.personnelId && input.personnelIds.includes(ap.personnelId)) {
          conflicts.push({
            type: 'PERSONNEL_CONFLICT',
            activityId: act.id,
            activityTitle: act.title,
            startDate: act.startDate,
            endDate: act.endDate,
            startTime: act.startTime,
            endTime: act.endTime,
            personnelId: ap.personnelId,
            personnelName: ap.personnel?.fullName || 'Personel',
          });
        }
      }
    }

    // 2. Check venue conflicts
    if (
      (input.venueId && act.venueId === input.venueId) ||
      (input.venueName &&
        act.venueName &&
        input.venueName.trim().toLowerCase() === act.venueName.trim().toLowerCase())
    ) {
      conflicts.push({
        type: 'VENUE_CONFLICT',
        activityId: act.id,
        activityTitle: act.title,
        startDate: act.startDate,
        endDate: act.endDate,
        startTime: act.startTime,
        endTime: act.endTime,
        venueName: act.venueName || undefined,
      });
    }
  }

  return conflicts;
}

export const ACTIVITY_DETAIL_INCLUDE = {
  activityType: true,
  locationCountry: true,
  location: { include: { country: true } },
  venue: true,
  createdBy: { select: { id: true, fullName: true, email: true, role: { select: { code: true, name: true } } } },
  updatedBy: { select: { id: true, fullName: true, email: true } },
  personnel: {
    include: { personnel: true },
    orderBy: [{ isPic: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  counterparts: {
    include: { counterpart: { include: { country: true } } },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  documents: {
    include: { uploadedBy: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
  report: {
    include: {
      documents: {
        include: { uploadedBy: { select: { id: true, fullName: true } } },
        orderBy: { createdAt: 'desc' as const },
      },
    },
  },
  documentation: {
    include: { uploadedBy: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
  reviews: {
    include: { reviewer: { select: { id: true, fullName: true, position: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
  timeline: {
    include: { actor: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: 'desc' as const },
  },
  archiveRelations: {
    include: {
      archive: {
        include: { country: true, counterpart: true },
      },
    },
  },
};
