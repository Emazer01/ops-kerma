import fs from 'fs';
import app from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

async function bootstrap() {
  if (env.storageDriver === 'local') {
    fs.mkdirSync(env.uploadDir, { recursive: true });
  }

  try {
    await prisma.$connect();
    console.log('[DB] Koneksi PostgreSQL berhasil.');
  } catch (err) {
    console.error('[DB] Peringatan: gagal terhubung ke PostgreSQL saat startup:', err);
  }

  app.listen(env.port, () => {
    console.log(`[SERVER] OPERASIONAL KERMA API berjalan di http://localhost:${env.port}`);
  });
}

bootstrap();
