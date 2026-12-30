import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const SUPER_ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@kerma.go.id';

async function main() {
  console.log('Membersihkan seluruh data simulasi menuju tahap produksi...');

  await prisma.notification.deleteMany({});
  await prisma.auditLog.deleteMany({});

  await prisma.archiveActivityRelation.deleteMany({});
  await prisma.archiveDocument.deleteMany({});
  await prisma.counterpartArchive.deleteMany({});

  await prisma.activityReview.deleteMany({});
  await prisma.activityTimeline.deleteMany({});
  await prisma.activityDocumentation.deleteMany({});
  await prisma.activityReportDocument.deleteMany({});
  await prisma.activityReport.deleteMany({});
  await prisma.activityDocument.deleteMany({});
  await prisma.activityCounterpart.deleteMany({});
  await prisma.activityPersonnel.deleteMany({});
  await prisma.activity.deleteMany({});

  await prisma.counterpart.deleteMany({});
  await prisma.venue.deleteMany({});
  await prisma.location.deleteMany({});

  // Unlink personnel from Super Admin before deleting simulation personnel
  await prisma.user.updateMany({
    where: { email: SUPER_ADMIN_EMAIL },
    data: { personnelId: null },
  });

  // Delete all non-Super-Admin users
  await prisma.user.deleteMany({
    where: { email: { not: SUPER_ADMIN_EMAIL } },
  });

  // Delete all simulation personnel
  await prisma.personnel.deleteMany({});

  console.log('Seluruh data simulasi berhasil dihapus.');
}

main()
  .catch((err) => {
    console.error('Gagal membersihkan data simulasi:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
