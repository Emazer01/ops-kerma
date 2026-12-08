import { ActivityStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middleware/errorHandler';

export interface PrepTodoItem {
  id: string;
  task: string;
  note: string;
  documentIds: string[];
  completed: boolean;
}

export interface PrepProgress {
  total: number;
  fulfilled: number;
  missingTasks: string[];
  isAllFulfilled: boolean;
}

export function evaluatePreparationProgress(
  raw: string | null | undefined,
  existingDocumentIds: string[]
): PrepProgress {
  let items: PrepTodoItem[] = [];
  if (raw && raw.trim()) {
    try {
      const parsed = JSON.parse(raw) as { items?: unknown };
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
        items = parsed.items.map((item, idx) => {
          const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          return {
            id: typeof rec.id === 'string' && rec.id ? rec.id : `item-${idx}`,
            task: typeof rec.task === 'string' ? rec.task : '',
            note: typeof rec.note === 'string' ? rec.note : '',
            documentIds: Array.isArray(rec.documentIds)
              ? rec.documentIds.filter((d): d is string => typeof d === 'string')
              : [],
            completed: Boolean(rec.completed),
          };
        });
      }
    } catch {
      items = raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => ({
          id: `legacy-${idx}`,
          task: line,
          note: '',
          documentIds: [],
          completed: false,
        }));
    }
  }

  const validDocSet = new Set(existingDocumentIds);
  const nonEmptyItems = items.filter((item) => item.task.trim().length > 0);
  const missingTasks: string[] = [];
  let fulfilled = 0;

  for (const item of nonEmptyItems) {
    const validDocIds = item.documentIds.filter((docId) => validDocSet.has(docId));
    const hasDoc = validDocIds.length > 0;
    const hasNote = item.note.trim().length > 0;
    if (hasDoc || hasNote) {
      fulfilled += 1;
    } else {
      missingTasks.push(item.task.trim());
    }
  }

  const total = nonEmptyItems.length;
  return {
    total,
    fulfilled,
    missingTasks,
    isAllFulfilled: fulfilled === total,
  };
}

function getJakartaDateIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function computeAutoActivityStatus(
  currentStatus: ActivityStatus,
  progress: PrepProgress,
  startDate: Date,
  endDate: Date
): ActivityStatus {
  const autoManagedStatuses: ActivityStatus[] = [
    ActivityStatus.DRAFT,
    ActivityStatus.PLANNED,
    ActivityStatus.PREPARATION,
    ActivityStatus.READY,
  ];
  if (!autoManagedStatuses.includes(currentStatus)) {
    return currentStatus;
  }

  if (progress.total === 0) {
    if (currentStatus === ActivityStatus.READY) {
      const todayIso = getJakartaDateIso();
      const startIso = startDate.toISOString().split('T')[0];
      const endIso = endDate.toISOString().split('T')[0];
      if (todayIso >= startIso && todayIso <= endIso) {
        return ActivityStatus.ON_GOING;
      }
    }
    return currentStatus;
  }

  if (progress.isAllFulfilled) {
    const todayIso = getJakartaDateIso();
    const startIso = startDate.toISOString().split('T')[0];
    const endIso = endDate.toISOString().split('T')[0];
    if (todayIso >= startIso && todayIso <= endIso) {
      return ActivityStatus.ON_GOING;
    }
    return ActivityStatus.READY;
  }

  if (progress.fulfilled > 0) {
    return ActivityStatus.PREPARATION;
  }

  if (currentStatus === ActivityStatus.READY || currentStatus === ActivityStatus.PREPARATION) {
    return ActivityStatus.PLANNED;
  }
  return currentStatus;
}

export function assertPreparationReadyForStatus(
  targetStatus: ActivityStatus,
  progress: PrepProgress
): void {
  const guardedStatuses: ActivityStatus[] = [
    ActivityStatus.READY,
    ActivityStatus.ON_GOING,
    ActivityStatus.COMPLETED,
  ];
  if (!guardedStatuses.includes(targetStatus)) {
    return;
  }

  if (progress.isAllFulfilled) {
    return;
  }

  const preview = progress.missingTasks.slice(0, 3).join(', ');
  const suffix = progress.missingTasks.length > 3 ? `, dan ${progress.missingTasks.length - 3} lainnya` : '';
  throw new AppError(
    400,
    `Masih ada ${progress.missingTasks.length} item persiapan yang belum memiliki dokumen atau catatan (${preview}${suffix}). Lengkapi persiapan terlebih dahulu.`,
    'PREPARATION_INCOMPLETE'
  );
}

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
