import { Router, Request, Response, NextFunction } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { uploadExcel } from '../../middleware/upload';
import { AppError } from '../../middleware/errorHandler';
import { recordAudit } from '../../services/audit.service';

const router = Router();
router.use(authenticate);

// ==================== ACTIVITY TYPES ====================
const activityTypeSchema = z.object({
  code: z.string().min(2).optional(),
  name: z.string().min(2, 'Nama jenis kegiatan wajib diisi.'),
  description: z.string().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Format warna hex tidak valid.').default('#1D3557'),
  isOther: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional().default(10),
});

router.get('/activity-types', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.activityType.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      include: { _count: { select: { activities: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/activity-types',
  requirePermission('master:write'),
  validateBody(activityTypeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const code =
        data.code ||
        data.name
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '_')
          .replace(/^_|_$/g, '') +
          '_' +
          Date.now().toString().slice(-4);

      const created = await prisma.activityType.create({
        data: {
          code,
          name: data.name,
          description: data.description || null,
          color: data.color || '#1D3557',
          isOther: Boolean(data.isOther),
          isActive: data.isActive ?? true,
          sortOrder: data.sortOrder ?? 10,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'ActivityType', entityId: created.id, details: { name: created.name }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/activity-types/:id',
  requirePermission('master:write'),
  validateBody(activityTypeSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.activityType.update({
        where: { id },
        data: req.body,
      });
      await recordAudit({ action: 'UPDATE', entity: 'ActivityType', entityId: id, details: req.body, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/activity-types/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const usageCount = await prisma.activity.count({ where: { activityTypeId: id, deletedAt: null } });
    if (usageCount > 0) {
      throw new AppError(
        400,
        `Jenis kegiatan tidak dapat dihapus karena sedang digunakan oleh ${usageCount} kegiatan. Nonaktifkan saja kategori ini.`,
        'IN_USE'
      );
    }
    await prisma.activityType.delete({ where: { id } });
    await recordAudit({ action: 'DELETE', entity: 'ActivityType', entityId: id, req });
    res.json({ success: true, message: 'Jenis kegiatan berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== PERSONNEL ====================
const personnelSchema = z.object({
  fullName: z.string().min(2, 'Nama lengkap wajib diisi.'),
  nip: z.string().optional().nullable(),
  rank: z.string().optional().nullable(),
  position: z.string().optional().nullable(),
  bidang: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/personnel', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.personnel.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { nip: { contains: search, mode: 'insensitive' } },
                { rank: { contains: search, mode: 'insensitive' } },
                { bidang: { contains: search, mode: 'insensitive' } },
                { unit: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { fullName: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val).trim();
  if (val instanceof Date) return val.toISOString().split('T')[0];
  if (typeof val === 'object') {
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join('').trim();
    }
    if ('text' in val && typeof val.text === 'string') return val.text.trim();
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
  }
  return String(val).trim();
}

function normalizeHeader(raw: string): string {
  return raw.toLowerCase().replace(/\*/g, '').replace(/\s+/g, ' ').trim();
}

function parseActiveStatus(raw: string): boolean {
  const v = raw.trim().toLowerCase();
  if (!v) return true;
  if (['nonaktif', 'tidak aktif', 'tidak', 'no', 'false', '0'].includes(v)) return false;
  return true;
}

router.get(
  '/personnel/template',
  requirePermission('master:read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'OPERASIONAL KERMA';
      wb.created = new Date();

      const sheet = wb.addWorksheet('Data Personel');
      sheet.columns = [
        { header: 'Nama Lengkap *', key: 'fullName', width: 32 },
        { header: 'NIP / NRP *', key: 'nip', width: 24 },
        { header: 'Pangkat *', key: 'rank', width: 20 },
        { header: 'Jabatan *', key: 'position', width: 28 },
        { header: 'Bidang *', key: 'bidang', width: 28 },
        { header: 'Satuan / Pus *', key: 'unit', width: 26 },
        { header: 'Status Aktif', key: 'isActive', width: 16 },
      ];

      // Style header row
      const headerRow = sheet.getRow(1);
      headerRow.height = 24;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14243A' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFC5A45B' } },
          bottom: { style: 'medium', color: { argb: 'FFC5A45B' } },
        };
      });

      // Format NIP column as text so 18-digit NIPs are not converted to scientific notation
      sheet.getColumn('nip').numFmt = '@';

      // Example row (user should overwrite/delete before uploading real data)
      const sampleRow = sheet.addRow({
        fullName: 'Contoh: Mayor Laut (P) Budi Santoso',
        nip: '198607152010121004',
        rank: 'Mayor',
        position: 'Perwira Staf Operasional',
        bidang: 'Bidang Kerja Sama Luar Negeri',
        unit: 'Puskerma',
        isActive: 'Aktif',
      });
      sampleRow.eachCell((cell) => {
        cell.font = { italic: true, color: { argb: 'FF64748B' } };
      });

      // Sheet 2: Panduan Pengisian
      const guide = wb.addWorksheet('Panduan Pengisian');
      guide.columns = [
        { header: 'Kolom / Aturan', key: 'item', width: 28 },
        { header: 'Keterangan', key: 'desc', width: 72 },
      ];
      const guideHeader = guide.getRow(1);
      guideHeader.height = 22;
      guideHeader.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D3557' } };
        cell.alignment = { vertical: 'middle' };
      });

      const guideRows = [
        { item: 'Sheet yang Dibaca', desc: 'Sistem membaca data dari sheet pertama ("Data Personel") mulai dari baris ke-2.' },
        { item: 'Baris Contoh', desc: 'Hapus atau timpa baris ke-2 ("Contoh: ...") sebelum mengunggah data personel asli.' },
        { item: 'Nama Lengkap *', desc: 'Wajib diisi (minimal 2 karakter). Sertakan gelar/pangkat jika biasa ditulis pada nama lengkap.' },
        { item: 'NIP / NRP *', desc: 'Wajib diisi dan harus unik. Gunakan format Teks agar angka panjang tidak berubah menjadi format eksponensial (E+17).' },
        { item: 'Pangkat *', desc: 'Wajib diisi (contoh: Kolonel, Letnan Kolonel, Mayor, Kapten, Pembina).' },
        { item: 'Jabatan *', desc: 'Wajib diisi (contoh: Kepala Bidang Kerma, Perwira Staf Operasional).' },
        { item: 'Bidang *', desc: 'Wajib diisi (contoh: Bidang Kerja Sama Luar Negeri).' },
        { item: 'Satuan / Pus *', desc: 'Wajib diisi (contoh: Puskerma, Satintel).' },
        { item: 'Status Aktif (Opsional)', desc: 'Isi "Aktif" atau "Nonaktif". Jika dikosongkan, otomatis bernilai "Aktif".' },
        { item: 'Penanganan Duplikat', desc: 'Baris dengan NIP/NRP yang sudah terdaftar di sistem atau duplikat di dalam file akan dilewati dan dilaporkan pada ringkasan hasil import.' },
      ];
      guideRows.forEach((r) => guide.addRow(r));
      guide.eachRow((row, idx) => {
        if (idx > 1) {
          row.getCell(1).font = { bold: true };
          row.alignment = { vertical: 'top', wrapText: true };
        }
      });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="Template_Import_Personel.xlsx"');
      await wb.xlsx.write(res);
      res.end();
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/personnel/bulk-import',
  requirePermission('master:write'),
  uploadExcel.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const file = req.file;
      if (!file) {
        throw new AppError(400, 'Pilih file Excel (.xlsx) untuk diimpor.', 'NO_FILE');
      }

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(file.buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);
      const sheet = wb.getWorksheet('Data Personel') || wb.worksheets[0];
      if (!sheet) {
        throw new AppError(400, 'File Excel tidak memiliki worksheet yang valid.', 'INVALID_WORKBOOK');
      }

      // Map headers from row 1
      const headerRow = sheet.getRow(1);
      const colIndex: Record<string, number> = {};
      headerRow.eachCell((cell, colNum) => {
        const key = normalizeHeader(cellToString(cell.value));
        if (['nama lengkap', 'nama', 'full name', 'fullname'].includes(key)) colIndex.fullName = colNum;
        else if (['nip', 'nrp', 'nip / nrp', 'nip/nrp', 'nip / identitas internal', 'identitas internal'].includes(key)) colIndex.nip = colNum;
        else if (['pangkat', 'rank'].includes(key)) colIndex.rank = colNum;
        else if (['jabatan', 'position'].includes(key)) colIndex.position = colNum;
        else if (['bidang'].includes(key)) colIndex.bidang = colNum;
        else if (['satuan / pus', 'satuan/pus', 'satuan', 'pus', 'unit'].includes(key)) colIndex.unit = colNum;
        else if (['status aktif', 'status', 'is active'].includes(key)) colIndex.isActive = colNum;
      });

      const requiredHeaders = ['fullName', 'nip', 'rank', 'position', 'bidang', 'unit'];
      const missingHeaders = requiredHeaders.filter((h) => !colIndex[h]);
      if (missingHeaders.length > 0) {
        throw new AppError(
          400,
          'Format kolom header tidak sesuai template. Pastikan menggunakan template resmi (Nama Lengkap, NIP / NRP, Pangkat, Jabatan, Bidang, Satuan / Pus).',
          'INVALID_HEADERS'
        );
      }

      interface ParsedRow {
        rowNumber: number;
        fullName: string;
        nip: string;
        rank: string;
        position: string;
        bidang: string;
        unit: string;
        isActive: boolean;
      }

      const parsedRows: ParsedRow[] = [];
      const errors: Array<{ row: number; fullName: string; nip: string; reason: string }> = [];
      const seenNips = new Set<string>();
      let totalRows = 0;

      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const fullName = cellToString(row.getCell(colIndex.fullName).value);
        const nip = cellToString(row.getCell(colIndex.nip).value);
        const rank = cellToString(row.getCell(colIndex.rank).value);
        const position = cellToString(row.getCell(colIndex.position).value);
        const bidang = cellToString(row.getCell(colIndex.bidang).value);
        const unit = cellToString(row.getCell(colIndex.unit).value);
        const isActiveRaw = colIndex.isActive ? cellToString(row.getCell(colIndex.isActive).value) : '';

        // Skip completely empty rows
        if (!fullName && !nip && !rank && !position && !bidang && !unit) return;

        totalRows += 1;
        const missingFields: string[] = [];
        if (fullName.length < 2) missingFields.push('Nama Lengkap');
        if (!nip) missingFields.push('NIP / NRP');
        if (!rank) missingFields.push('Pangkat');
        if (!position) missingFields.push('Jabatan');
        if (!bidang) missingFields.push('Bidang');
        if (!unit) missingFields.push('Satuan / Pus');

        if (missingFields.length > 0) {
          errors.push({
            row: rowNumber,
            fullName: fullName || '-',
            nip: nip || '-',
            reason: `Kolom wajib belum lengkap: ${missingFields.join(', ')}.`,
          });
          return;
        }

        const nipKey = nip.toLowerCase();
        if (seenNips.has(nipKey)) {
          errors.push({
            row: rowNumber,
            fullName,
            nip,
            reason: 'Duplikat NIP / NRP di dalam file Excel.',
          });
          return;
        }
        seenNips.add(nipKey);

        parsedRows.push({
          rowNumber,
          fullName,
          nip,
          rank,
          position,
          bidang,
          unit,
          isActive: parseActiveStatus(isActiveRaw),
        });
      });

      if (totalRows === 0) {
        throw new AppError(400, 'Tidak ditemukan baris data personel di file Excel.', 'EMPTY_FILE');
      }

      // Check existing NIPs in database
      const candidateNips = parsedRows.map((r) => r.nip);
      const existingRecords = candidateNips.length
        ? await prisma.personnel.findMany({
            where: { nip: { in: candidateNips } },
            select: { id: true, nip: true, deletedAt: true },
          })
        : [];

      const existingByNip = new Map(existingRecords.map((e) => [(e.nip || '').toLowerCase(), e]));
      const toCreate: Array<{
        fullName: string;
        nip: string;
        rank: string;
        position: string;
        bidang: string;
        unit: string;
        isActive: boolean;
      }> = [];
      const toRestore: Array<{ id: string; data: ParsedRow }> = [];

      for (const item of parsedRows) {
        const existing = existingByNip.get(item.nip.toLowerCase());
        if (existing) {
          if (existing.deletedAt) {
            toRestore.push({ id: existing.id, data: item });
          } else {
            errors.push({
              row: item.rowNumber,
              fullName: item.fullName,
              nip: item.nip,
              reason: 'NIP / NRP sudah terdaftar di database.',
            });
          }
        } else {
          toCreate.push({
            fullName: item.fullName,
            nip: item.nip,
            rank: item.rank,
            position: item.position,
            bidang: item.bidang,
            unit: item.unit,
            isActive: item.isActive,
          });
        }
      }

      let inserted = 0;
      if (toCreate.length > 0) {
        const createdRes = await prisma.personnel.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        inserted += createdRes.count;
      }

      for (const r of toRestore) {
        await prisma.personnel.update({
          where: { id: r.id },
          data: {
            fullName: r.data.fullName,
            rank: r.data.rank,
            position: r.data.position,
            bidang: r.data.bidang,
            unit: r.data.unit,
            isActive: r.data.isActive,
            deletedAt: null,
          },
        });
        inserted += 1;
      }

      await recordAudit({
        action: 'CREATE',
        entity: 'PersonnelBulkImport',
        details: { totalRows, inserted, skipped: errors.length, fileName: file.originalname },
        req,
      });

      res.status(201).json({
        success: true,
        data: {
          totalRows,
          inserted,
          skipped: errors.length,
          errors,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/personnel',
  requirePermission('master:write'),
  validateBody(personnelSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const created = await prisma.personnel.create({
        data: {
          fullName: data.fullName,
          nip: data.nip || null,
          rank: data.rank || null,
          position: data.position || null,
          bidang: data.bidang || null,
          unit: data.unit || null,
          email: data.email || null,
          phone: data.phone || null,
          isActive: data.isActive ?? true,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'Personnel', entityId: created.id, details: { fullName: created.fullName }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/personnel/:id',
  requirePermission('master:write'),
  validateBody(personnelSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const data = req.body;
      const updated = await prisma.personnel.update({
        where: { id },
        data: {
          ...data,
          email: data.email === '' ? null : data.email,
          nip: data.nip === '' ? null : data.nip,
        },
      });
      await recordAudit({ action: 'UPDATE', entity: 'Personnel', entityId: id, details: { fullName: updated.fullName }, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/personnel/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.personnel.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await recordAudit({ action: 'DELETE', entity: 'Personnel', entityId: id, req });
    res.json({ success: true, message: 'Data personel berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== COUNTERPARTS ====================
const counterpartSchema = z.object({
  name: z.string().min(2, 'Nama counterpart wajib diisi.'),
  countryId: z.string().uuid('Negara wajib dipilih.'),
  institution: z.string().optional().nullable(),
  organization: z.string().optional().nullable(),
  counterpartType: z.string().optional().nullable(),
  contactPerson: z.string().optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal('')),
  contactPhone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/counterparts', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const countryId = req.query.countryId as string | undefined;
    const activeOnly = req.query.activeOnly === 'true';
    const items = await prisma.counterpart.findMany({
      where: {
        deletedAt: null,
        ...(activeOnly ? { isActive: true } : {}),
        ...(countryId ? { countryId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { institution: { contains: search, mode: 'insensitive' } },
                { organization: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { country: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/counterparts',
  requirePermission('master:write'),
  validateBody(counterpartSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = req.body;
      const created = await prisma.counterpart.create({
        data: {
          name: data.name,
          countryId: data.countryId,
          institution: data.institution || null,
          organization: data.organization || null,
          counterpartType: data.counterpartType || null,
          contactPerson: data.contactPerson || null,
          contactEmail: data.contactEmail || null,
          contactPhone: data.contactPhone || null,
          notes: data.notes || null,
          isActive: data.isActive ?? true,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'CREATE', entity: 'Counterpart', entityId: created.id, details: { name: created.name }, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/counterparts/:id',
  requirePermission('master:write'),
  validateBody(counterpartSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const data = req.body;
      const updated = await prisma.counterpart.update({
        where: { id },
        data: {
          ...data,
          contactEmail: data.contactEmail === '' ? null : data.contactEmail,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'UPDATE', entity: 'Counterpart', entityId: id, details: { name: updated.name }, req });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/counterparts/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.counterpart.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await recordAudit({ action: 'DELETE', entity: 'Counterpart', entityId: id, req });
    res.json({ success: true, message: 'Data counterpart berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

// ==================== COUNTRIES, LOCATIONS, VENUES ====================
const countrySchema = z.object({
  iso2: z.string().length(2),
  iso3: z.string().max(3).optional().nullable(),
  name: z.string().min(2),
  region: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/countries', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = (req.query.search as string) || '';
    const items = await prisma.country.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { iso2: { contains: search, mode: 'insensitive' } },
              { region: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/countries',
  requirePermission('master:write'),
  validateBody(countrySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.country.create({
        data: {
          iso2: req.body.iso2.toUpperCase(),
          iso3: req.body.iso3 ? req.body.iso3.toUpperCase() : null,
          name: req.body.name,
          region: req.body.region || null,
          isActive: req.body.isActive ?? true,
        },
      });
      await recordAudit({ action: 'CREATE', entity: 'Country', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

const locationSchema = z.object({
  countryId: z.string().uuid(),
  province: z.string().optional().nullable(),
  city: z.string().min(2),
  isActive: z.boolean().optional().default(true),
});

router.get('/locations', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const countryId = req.query.countryId as string | undefined;
    const items = await prisma.location.findMany({
      where: countryId ? { countryId } : undefined,
      include: { country: true, venues: true },
      orderBy: [{ country: { name: 'asc' } }, { city: 'asc' }],
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/locations',
  requirePermission('master:write'),
  validateBody(locationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.location.create({
        data: {
          countryId: req.body.countryId,
          province: req.body.province || null,
          city: req.body.city,
          isActive: req.body.isActive ?? true,
        },
        include: { country: true },
      });
      await recordAudit({ action: 'CREATE', entity: 'Location', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/locations/:id',
  requirePermission('master:write'),
  validateBody(locationSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.location.update({
        where: { id },
        data: req.body,
        include: { country: true },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/locations/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.location.delete({ where: { id } });
    res.json({ success: true, message: 'Lokasi berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

const venueSchema = z.object({
  locationId: z.string().uuid(),
  name: z.string().min(2),
  address: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

router.get('/venues', requirePermission('master:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const locationId = req.query.locationId as string | undefined;
    const items = await prisma.venue.findMany({
      where: locationId ? { locationId } : undefined,
      include: { location: { include: { country: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/venues',
  requirePermission('master:write'),
  validateBody(venueSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.venue.create({
        data: {
          locationId: req.body.locationId,
          name: req.body.name,
          address: req.body.address || null,
          isActive: req.body.isActive ?? true,
        },
        include: { location: { include: { country: true } } },
      });
      await recordAudit({ action: 'CREATE', entity: 'Venue', entityId: created.id, req });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/venues/:id',
  requirePermission('master:write'),
  validateBody(venueSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.venue.update({
        where: { id },
        data: req.body,
        include: { location: { include: { country: true } } },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/venues/:id', requirePermission('master:write'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    await prisma.venue.delete({ where: { id } });
    res.json({ success: true, message: 'Venue berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
