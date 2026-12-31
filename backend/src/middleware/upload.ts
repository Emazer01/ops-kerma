import multer from 'multer';
import path from 'path';
import { env } from '../config/env';
import { AppError } from './errorHandler';

export const ALLOWED_DOCUMENT_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.jpg',
  '.jpeg',
  '.png',
]);

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'application/octet-stream', // fallback when browser sends generic mime with valid extension
]);

export const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png']);
export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png']);

export function validateUploadMeta(
  file: { originalName: string; mimeType: string; fileSize: number },
  kind: 'document' | 'image'
) {
  const ext = path.extname(file.originalName).toLowerCase();
  const maxBytes = env.maxFileSizeMb * 1024 * 1024;
  if (file.fileSize <= 0 || file.fileSize > maxBytes) {
    throw new AppError(
      400,
      `Ukuran file "${file.originalName}" melebihi batas maksimum ${env.maxFileSizeMb} MB.`,
      'FILE_TOO_LARGE'
    );
  }
  const mime = file.mimeType || 'application/octet-stream';
  if (kind === 'image') {
    if (!ALLOWED_IMAGE_EXTS.has(ext) || !ALLOWED_IMAGE_MIMES.has(mime)) {
      throw new AppError(
        400,
        `File dokumentasi "${file.originalName}" harus berupa gambar JPG, JPEG, atau PNG.`,
        'INVALID_IMAGE_TYPE'
      );
    }
  } else {
    if (!ALLOWED_DOCUMENT_EXTS.has(ext) || !ALLOWED_DOCUMENT_MIMES.has(mime)) {
      throw new AppError(
        400,
        `Tipe file "${file.originalName}" tidak diizinkan. Format yang didukung: PDF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG.`,
        'INVALID_FILE_TYPE'
      );
    }
  }
}

const maxBytes = env.maxFileSizeMb * 1024 * 1024;

export const uploadDocuments = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 15,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_DOCUMENT_EXTS.has(ext) || !ALLOWED_DOCUMENT_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          `Tipe file "${file.originalname}" tidak diizinkan. Format yang didukung: PDF, DOC, DOCX, XLS, XLSX, JPG, JPEG, PNG.`,
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_IMAGE_EXTS.has(ext) || !ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          `File dokumentasi "${file.originalname}" harus berupa gambar JPG, JPEG, atau PNG.`,
          'INVALID_IMAGE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_EXCEL_EXTS = new Set(['.xlsx']);
const ALLOWED_EXCEL_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

export const uploadExcel = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXCEL_EXTS.has(ext) || !ALLOWED_EXCEL_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          `File "${file.originalname}" harus berupa file Excel (.xlsx).`,
          'INVALID_EXCEL_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});
