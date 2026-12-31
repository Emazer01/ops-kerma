import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';
import { env } from '../config/env';

export interface StoredFileResult {
  storageKey: string;
  fileSize: number;
  mimeType: string;
  originalName: string;
}

class StorageService {
  private s3Client: S3Client | null = null;

  private getS3Client(): S3Client {
    if (!this.s3Client) {
      this.s3Client = new S3Client({
        region: env.s3.region,
        endpoint: env.s3.endpoint || undefined,
        forcePathStyle: env.s3.forcePathStyle,
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
          accessKeyId: env.s3.accessKeyId,
          secretAccessKey: env.s3.secretAccessKey,
        },
      });
    }
    return this.s3Client;
  }

  buildStorageKey(folder: string, originalName: string): string {
    const ext = path.extname(originalName).toLowerCase();
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
    return `${safeFolder}/${uuidv4()}${ext}`;
  }

  async createPresignedUploadUrl(
    folder: string,
    originalName: string,
    mimeType: string,
    expiresInSeconds = 600
  ): Promise<{ storageKey: string; uploadUrl: string; mimeType: string }> {
    if (env.storageDriver !== 's3') {
      throw new Error('Presigned upload URL is only available for S3-compatible storage.');
    }
    const contentType = mimeType || 'application/octet-stream';
    const storageKey = this.buildStorageKey(folder, originalName);
    const client = this.getS3Client();
    const command = new PutObjectCommand({
      Bucket: env.s3.bucket,
      Key: storageKey,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });
    return { storageKey, uploadUrl, mimeType: contentType };
  }

  async saveFile(folder: string, file: Express.Multer.File): Promise<StoredFileResult> {
    const storageKey = this.buildStorageKey(folder, file.originalname);

    if (env.storageDriver === 's3') {
      const client = this.getS3Client();
      await client.send(
        new PutObjectCommand({
          Bucket: env.s3.bucket,
          Key: storageKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );
    } else {
      const fullPath = path.resolve(env.uploadDir, storageKey);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, file.buffer);
    }

    return {
      storageKey,
      fileSize: file.size,
      mimeType: file.mimetype,
      originalName: file.originalname,
    };
  }

  async getFileStream(storageKey: string): Promise<Readable> {
    if (env.storageDriver === 's3') {
      const client = this.getS3Client();
      const response = await client.send(
        new GetObjectCommand({
          Bucket: env.s3.bucket,
          Key: storageKey,
        })
      );
      return response.Body as Readable;
    }

    const fullPath = path.resolve(env.uploadDir, storageKey);
    if (!fullPath.startsWith(env.uploadDir)) {
      throw new Error('Invalid storage path');
    }
    return fsSync.createReadStream(fullPath);
  }

  async getFileBuffer(storageKey: string): Promise<Buffer | null> {
    try {
      if (env.storageDriver === 's3') {
        const stream = await this.getFileStream(storageKey);
        const chunks: Buffer[] = [];
        for await (const chunk of stream) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        return Buffer.concat(chunks);
      }
      const fullPath = path.resolve(env.uploadDir, storageKey);
      if (!fullPath.startsWith(env.uploadDir)) return null;
      return await fs.readFile(fullPath);
    } catch {
      return null;
    }
  }

  async fileExists(storageKey: string): Promise<boolean> {
    if (env.storageDriver === 's3') {
      try {
        const client = this.getS3Client();
        await client.send(
          new HeadObjectCommand({
            Bucket: env.s3.bucket,
            Key: storageKey,
          })
        );
        return true;
      } catch {
        return false;
      }
    }
    const fullPath = path.resolve(env.uploadDir, storageKey);
    if (!fullPath.startsWith(env.uploadDir)) return false;
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    try {
      if (env.storageDriver === 's3') {
        const client = this.getS3Client();
        await client.send(
          new DeleteObjectCommand({
            Bucket: env.s3.bucket,
            Key: storageKey,
          })
        );
      } else {
        const fullPath = path.resolve(env.uploadDir, storageKey);
        if (fullPath.startsWith(env.uploadDir)) {
          await fs.unlink(fullPath).catch(() => undefined);
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const storageService = new StorageService();
