import { Router, Request, Response, NextFunction } from 'express';
import { ActivityStatus, ReportStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { evaluatePreparationProgress } from '../activities/activities.service';

const router = Router();
router.use(authenticate);

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

router.get('/', requirePermission('dashboard:read'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const sevenDaysLater = new Date(todayStart);
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const yearEnd = new Date(now.getFullYear(), 11, 31);

    const activeActivities = await prisma.activity.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        title: true,
        customActivityType: true,
        scope: true,
        locationScope: true,
        executionFormat: true,
        locationCity: true,
        startDate: true,
        endDate: true,
        dateMode: true,
        status: true,
        preparationInstructions: true,
        activityType: {
          select: { name: true, color: true },
        },
        locationCountry: {
          select: { name: true },
        },
        personnel: { select: { id: true } },
        documents: { select: { id: true } },
        documentation: { select: { id: true } },
        report: {
          select: {
            reportStatus: true,
            requiresFollowUp: true,
            followUp: true,
          },
        },
      },
      orderBy: { startDate: 'asc' },
    });

    // A.1 KPI Cards
    const totalPlanned = activeActivities.length;
    const thisMonth = activeActivities.filter((a) => {
      const s = new Date(a.startDate);
      const e = new Date(a.endDate);
      return s <= monthEnd && e >= monthStart;
    }).length;
    const upcoming = activeActivities.filter(
      (a) =>
        new Date(a.startDate) >= todayStart &&
        !['COMPLETED', 'CANCELLED', 'POSTPONED', 'ON_GOING'].includes(a.status)
    ).length;
    const ongoing = activeActivities.filter((a) => a.status === ActivityStatus.ON_GOING).length;
    const completed = activeActivities.filter((a) => a.status === ActivityStatus.COMPLETED).length;
    const postponedOrCancelled = activeActivities.filter(
      (a) => a.status === ActivityStatus.POSTPONED || a.status === ActivityStatus.CANCELLED
    ).length;
    const incompleteReports = activeActivities.filter(
      (a) =>
        a.status === ActivityStatus.COMPLETED &&
        (!a.report || a.report.reportStatus !== ReportStatus.LAPORAN_LENGKAP)
    ).length;

    // A.2 Charts
    const byMonth = MONTH_NAMES.map((label, idx) => {
      const count = activeActivities.filter((a) => {
        const d = new Date(a.startDate);
        return d >= yearStart && d <= yearEnd && d.getMonth() === idx;
      }).length;
      return { month: label, jumlah: count };
    });

    const typeCountMap = new Map<string, { name: string; color: string; count: number }>();
    const locationScopeMap = new Map<string, number>([
      ['Indonesia', 0],
      ['Luar Indonesia', 0],
    ]);
    const scopeMap = new Map<string, number>([
      ['Dalam Negeri', 0],
      ['Luar Negeri', 0],
    ]);
    const statusMap = new Map<string, number>();
    const countryCountMap = new Map<string, number>();

    for (const act of activeActivities) {
      // By Type
      const tName = act.activityType.name;
      const existingType = typeCountMap.get(tName) || { name: tName, color: act.activityType.color, count: 0 };
      existingType.count += 1;
      typeCountMap.set(tName, existingType);

      // By Location Scope
      const locLabel = act.locationScope === 'INDONESIA' ? 'Indonesia' : 'Luar Indonesia';
      locationScopeMap.set(locLabel, (locationScopeMap.get(locLabel) || 0) + 1);

      // By Scope
      const scopeLabel = act.scope === 'DALAM_NEGERI' ? 'Dalam Negeri' : 'Luar Negeri';
      scopeMap.set(scopeLabel, (scopeMap.get(scopeLabel) || 0) + 1);

      // By Status
      statusMap.set(act.status, (statusMap.get(act.status) || 0) + 1);

      // By Location Country
      if (act.locationCountry?.name) {
        const cName = act.locationCountry.name;
        countryCountMap.set(cName, (countryCountMap.get(cName) || 0) + 1);
      }
    }

    // A.3 Upcoming Activities
    const upcomingActivities = activeActivities
      .filter(
        (a) =>
          new Date(a.endDate) >= todayStart &&
          ['DRAFT', 'PLANNED', 'PREPARATION', 'READY', 'ON_GOING'].includes(a.status)
      )
      .slice(0, 6);

    // A.4 Recent Completed Activities
    const recentActivities = activeActivities
      .filter((a) => a.status === ActivityStatus.COMPLETED)
      .sort((a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime())
      .slice(0, 5);

    // A.5 Attention Required
    const missingPrepDocs = activeActivities.filter((a) => {
      if (['DRAFT', 'PLANNED', 'PREPARATION'].includes(a.status)) {
        return true;
      }
      if (a.status === ActivityStatus.READY) {
        const progress = evaluatePreparationProgress(
          a.preparationInstructions,
          a.documents.map((d) => d.id)
        );
        return progress.total > 0 && !progress.isAllFulfilled;
      }
      return false;
    });

    const approachingSoon = activeActivities.filter((a) => {
      const s = new Date(a.startDate);
      return (
        s >= todayStart &&
        s <= sevenDaysLater &&
        !['COMPLETED', 'CANCELLED', 'POSTPONED'].includes(a.status)
      );
    });

    const missingReport = activeActivities.filter(
      (a) =>
        a.status === ActivityStatus.COMPLETED &&
        (!a.report || a.report.reportStatus === ReportStatus.BELUM_DILAPORKAN || a.report.reportStatus === ReportStatus.DRAFT_LAPORAN)
    );

    const missingDocumentation = activeActivities.filter(
      (a) => a.status === ActivityStatus.COMPLETED && a.documentation.length === 0
    );

    const needsFollowUp = activeActivities.filter(
      (a) =>
        a.report?.requiresFollowUp ||
        a.report?.reportStatus === ReportStatus.PERLU_REVISI ||
        a.report?.reportStatus === ReportStatus.MENUNGGU_REVIEW
    );

    res.json({
      success: true,
      data: {
        kpis: {
          totalPlanned,
          thisMonth,
          upcoming,
          ongoing,
          completed,
          postponedOrCancelled,
          incompleteReports,
        },
        charts: {
          byMonth,
          byType: Array.from(typeCountMap.values()),
          byLocationScope: Array.from(locationScopeMap.entries()).map(([name, value]) => ({ name, value })),
          byScope: Array.from(scopeMap.entries()).map(([name, value]) => ({ name, value })),
          byStatus: Array.from(statusMap.entries()).map(([status, value]) => ({ status, value })),
          byCountry: Array.from(countryCountMap.entries())
            .map(([country, count]) => ({ country, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 10),
        },
        upcomingActivities,
        recentActivities,
        attentionRequired: {
          missingPrepDocs: missingPrepDocs.map((a) => ({ id: a.id, title: a.title, startDate: a.startDate, status: a.status })),
          approachingSoon: approachingSoon.map((a) => ({ id: a.id, title: a.title, startDate: a.startDate, status: a.status })),
          missingReport: missingReport.map((a) => ({ id: a.id, title: a.title, endDate: a.endDate, reportStatus: a.report?.reportStatus || 'BELUM_DILAPORKAN' })),
          missingDocumentation: missingDocumentation.map((a) => ({ id: a.id, title: a.title, endDate: a.endDate })),
          needsFollowUp: needsFollowUp.map((a) => ({
            id: a.id,
            title: a.title,
            reportStatus: a.report?.reportStatus,
            followUp: a.report?.followUp,
          })),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
