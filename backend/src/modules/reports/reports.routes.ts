import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { ActivityStatus, ReportStatus } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

function buildFilters(query: Request['query']) {
  const dateFrom = query.dateFrom as string | undefined;
  const dateTo = query.dateTo as string | undefined;
  const year = query.year as string | undefined;
  const activityTypeId = query.activityTypeId as string | undefined;
  const countryId = query.countryId as string | undefined;
  const counterpartId = query.counterpartId as string | undefined;
  const status = query.status as ActivityStatus | undefined;

  const where: Record<string, unknown> = { deletedAt: null };
  if (activityTypeId) where.activityTypeId = activityTypeId;
  if (status) where.status = status;
  if (countryId) {
    where.OR = [
      { locationCountryId: countryId },
      { counterparts: { some: { counterpart: { countryId } } } },
    ];
  }
  if (counterpartId) {
    where.counterparts = { some: { counterpartId } };
  }

  if (year) {
    const y = Number(year);
    if (!Number.isNaN(y)) {
      where.startDate = { gte: new Date(`${y}-01-01`), lte: new Date(`${y}-12-31`) };
    }
  } else if (dateFrom || dateTo) {
    where.AND = [
      ...(dateFrom ? [{ endDate: { gte: new Date(dateFrom) } }] : []),
      ...(dateTo ? [{ startDate: { lte: new Date(dateTo) } }] : []),
    ];
  }

  return where;
}

async function generateReportDataset(reportType: string, query: Request['query']) {
  const where = buildFilters(query);

  if (reportType === 'archives') {
    const dateFrom = query.dateFrom as string | undefined;
    const dateTo = query.dateTo as string | undefined;
    const year = query.year as string | undefined;
    const countryId = query.countryId as string | undefined;
    const counterpartId = query.counterpartId as string | undefined;

    const archiveWhere: Record<string, unknown> = { deletedAt: null };
    if (countryId) archiveWhere.countryId = countryId;
    if (counterpartId) archiveWhere.counterpartId = counterpartId;
    if (year) {
      archiveWhere.reportDate = { gte: new Date(`${year}-01-01`), lte: new Date(`${year}-12-31`) };
    } else if (dateFrom || dateTo) {
      archiveWhere.reportDate = {
        ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
        ...(dateTo ? { lte: new Date(dateTo) } : {}),
      };
    }

    const archives = await prisma.counterpartArchive.findMany({
      where: archiveWhere,
      include: { country: true, _count: { select: { documents: true, activityRelations: true } } },
      orderBy: { reportDate: 'desc' },
    });

    return {
      title: 'Rekapitulasi Arsip Laporan Counterpart',
      columns: ['Judul Laporan', 'Counterpart', 'Negara', 'Kategori', 'Tanggal Laporan', 'Dokumen', 'Kegiatan Terkait'],
      rows: archives.map((a) => ({
        judul: a.title,
        counterpart: a.counterpartName,
        negara: a.country.name,
        kategori: a.category,
        tanggal: a.reportDate.toISOString().split('T')[0],
        dokumen: a._count.documents,
        kegiatanTerkait: a._count.activityRelations,
      })),
    };
  }

  const activities = await prisma.activity.findMany({
    where,
    include: {
      activityType: true,
      locationCountry: true,
      personnel: { include: { personnel: true } },
      counterparts: { include: { counterpart: { include: { country: true } } } },
      report: true,
    },
    orderBy: { startDate: 'desc' },
  });

  if (reportType === 'by-type') {
    const map = new Map<string, { jenis: string; total: number; selesai: number; berlangsung: number; rencana: number }>();
    for (const a of activities) {
      const key = a.activityType.name;
      const cur = map.get(key) || { jenis: key, total: 0, selesai: 0, berlangsung: 0, rencana: 0 };
      cur.total += 1;
      if (a.status === 'COMPLETED') cur.selesai += 1;
      else if (a.status === 'ON_GOING') cur.berlangsung += 1;
      else cur.rencana += 1;
      map.set(key, cur);
    }
    return {
      title: 'Rekap Kegiatan Berdasarkan Jenis',
      columns: ['Jenis Kegiatan', 'Total', 'Selesai', 'Berlangsung', 'Rencana/Lainnya'],
      rows: Array.from(map.values()),
    };
  }

  if (reportType === 'by-country') {
    const map = new Map<string, { negara: string; jumlahKegiatan: number }>();
    for (const a of activities) {
      const seen = new Set<string>();
      for (const c of a.counterparts) {
        const name = c.counterpart.country.name;
        if (!seen.has(name)) {
          seen.add(name);
          const cur = map.get(name) || { negara: name, jumlahKegiatan: 0 };
          cur.jumlahKegiatan += 1;
          map.set(name, cur);
        }
      }
    }
    return {
      title: 'Rekap Kegiatan Berdasarkan Negara Counterpart',
      columns: ['Negara Counterpart', 'Jumlah Kegiatan'],
      rows: Array.from(map.values()).sort((a, b) => b.jumlahKegiatan - a.jumlahKegiatan),
    };
  }

  if (reportType === 'by-counterpart') {
    const map = new Map<string, { counterpart: string; negara: string; instansi: string; jumlahKegiatan: number }>();
    for (const a of activities) {
      for (const c of a.counterparts) {
        const cur = map.get(c.counterpart.id) || {
          counterpart: c.counterpart.name,
          negara: c.counterpart.country.name,
          instansi: c.counterpart.institution || '-',
          jumlahKegiatan: 0,
        };
        cur.jumlahKegiatan += 1;
        map.set(c.counterpart.id, cur);
      }
    }
    return {
      title: 'Rekap Kegiatan Berdasarkan Counterpart',
      columns: ['Counterpart', 'Negara', 'Instansi', 'Jumlah Kegiatan'],
      rows: Array.from(map.values()).sort((a, b) => b.jumlahKegiatan - a.jumlahKegiatan),
    };
  }

  if (reportType === 'by-month') {
    const map = new Map<string, { periode: string; total: number; selesai: number }>();
    for (const a of activities) {
      const d = new Date(a.startDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const cur = map.get(key) || { periode: key, total: 0, selesai: 0 };
      cur.total += 1;
      if (a.status === 'COMPLETED') cur.selesai += 1;
      map.set(key, cur);
    }
    return {
      title: 'Rekap Kegiatan Per Bulan dan Tahun',
      columns: ['Periode (YYYY-MM)', 'Total Kegiatan', 'Telah Terlaksana'],
      rows: Array.from(map.values()).sort((a, b) => b.periode.localeCompare(a.periode)),
    };
  }

  if (reportType === 'by-personnel') {
    const map = new Map<string, { nama: string; pangkatJabatan: string; satuan: string; totalKegiatan: number; sebagaiPic: number }>();
    for (const a of activities) {
      for (const p of a.personnel) {
        const key = p.personnelId || `ext:${p.externalName}`;
        const cur = map.get(key) || {
          nama: p.isExternal ? `${p.externalName || '-'} (Eksternal)` : p.personnel?.fullName || '-',
          pangkatJabatan: p.isExternal ? p.externalPosition || '-' : `${p.personnel?.rank || ''} ${p.personnel?.position || ''}`.trim() || '-',
          satuan: p.isExternal ? p.externalInstitution || '-' : p.personnel?.unit || '-',
          totalKegiatan: 0,
          sebagaiPic: 0,
        };
        cur.totalKegiatan += 1;
        if (p.isPic) cur.sebagaiPic += 1;
        map.set(key, cur);
      }
    }
    return {
      title: 'Rekap Personel yang Terlibat',
      columns: ['Nama Personel', 'Pangkat / Jabatan', 'Satuan / Instansi', 'Total Keterlibatan', 'Sebagai PIC'],
      rows: Array.from(map.values()).sort((a, b) => b.totalKegiatan - a.totalKegiatan),
    };
  }

  let filtered = activities;
  let title = 'Rekap Seluruh Kegiatan Kerja Sama';

  if (reportType === 'completed') {
    filtered = activities.filter((a) => a.status === ActivityStatus.COMPLETED);
    title = 'Rekap Kegiatan yang Telah Terlaksana';
  } else if (reportType === 'missing-report') {
    filtered = activities.filter(
      (a) =>
        a.status === ActivityStatus.COMPLETED &&
        (!a.report || a.report.reportStatus !== ReportStatus.LAPORAN_LENGKAP)
    );
    title = 'Rekap Kegiatan yang Belum Memiliki Laporan Lengkap';
  }

  return {
    title,
    columns: ['Nama Kegiatan', 'Jenis', 'Tanggal', 'Lokasi', 'Counterpart', 'Status Kegiatan', 'Status Laporan'],
    rows: filtered.map((a) => ({
      nama: a.title,
      jenis: a.customActivityType || a.activityType.name,
      tanggal: `${a.startDate.toISOString().split('T')[0]}${a.startDate.getTime() !== a.endDate.getTime() ? ` s.d. ${a.endDate.toISOString().split('T')[0]}` : ''}`,
      lokasi: [a.locationCity, a.locationCountry?.name].filter(Boolean).join(', ') || '-',
      counterpart: a.counterparts.map((c) => c.counterpart.name).join('; ') || '-',
      status: a.status,
      statusLaporan: a.report?.reportStatus || 'BELUM_DILAPORKAN',
    })),
  };
}

router.get('/:reportType', requirePermission('report:export'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dataset = await generateReportDataset(String(req.params.reportType), req.query);
    res.json({ success: true, data: dataset });
  } catch (err) {
    next(err);
  }
});

router.get('/:reportType/export/excel', requirePermission('report:export'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reportType = String(req.params.reportType);
    const dataset = await generateReportDataset(reportType, req.query);

    await recordAudit({ action: 'EXPORT', entity: 'ReportExcel', details: { reportType }, req });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Rekapitulasi');

    sheet.addRow([dataset.title]).font = { bold: true, size: 14 };
    sheet.addRow([`Dicetak: ${new Date().toLocaleString('id-ID')}`]);
    sheet.addRow([]);

    const headerRow = sheet.addRow(dataset.columns);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14243A' } };

    for (const row of dataset.rows) {
      sheet.addRow(Object.values(row));
    }

    sheet.columns.forEach((col) => {
      col.width = 24;
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Rekap_${reportType}.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

router.get('/:reportType/export/pdf', requirePermission('report:export'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reportType = String(req.params.reportType);
    const dataset = await generateReportDataset(reportType, req.query);

    await recordAudit({ action: 'EXPORT', entity: 'ReportPDF', details: { reportType }, req });

    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Rekap_${reportType}.pdf"`);
    doc.pipe(res);

    doc.rect(0, 0, doc.page.width, 65).fill('#14243A');
    const logoPath = path.resolve(__dirname, '../../../assets/icon-dark.png');
    const textX = fs.existsSync(logoPath) ? 88 : 40;
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 38, 12, { width: 40, height: 40 });
    }
    doc.fillColor('#C5A45B').fontSize(9).text('OPERASIONAL KERMA — SISTEM INFORMASI MANAJEMEN KEGIATAN KERJA SAMA', textX, 16);
    doc.fillColor('#FFFFFF').fontSize(15).text(dataset.title.toUpperCase(), textX, 30);
    doc.fillColor('#0F172A').moveDown(2);

    doc.fontSize(9).text(`Total Data: ${dataset.rows.length} | Tanggal Cetak: ${new Date().toLocaleString('id-ID')}`);
    doc.moveDown(0.8);

    if (dataset.rows.length === 0) {
      doc.fontSize(11).text('Tidak ada data yang sesuai dengan filter.');
    } else {
      dataset.rows.forEach((row, idx) => {
        const values = Object.values(row);
        const line = dataset.columns.map((col, i) => `${col}: ${values[i] ?? '-'}`).join('  |  ');
        doc.fontSize(9).fillColor('#1D3557').text(`${idx + 1}. ${values[0]}`, { continued: false });
        doc.fontSize(8).fillColor('#475569').text(`   ${line}`);
        doc.moveDown(0.35);
      });
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

export default router;
