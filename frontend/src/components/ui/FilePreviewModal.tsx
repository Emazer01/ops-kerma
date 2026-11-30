'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { downloadAuthorizedFile, fetchAuthorizedBlob } from '@/lib/api';

export function FilePreviewModal({
  open,
  onClose,
  bucket,
  fileId,
  fileName,
  mimeType,
}: {
  open: boolean;
  onClose: () => void;
  bucket: 'activity-doc' | 'report-doc' | 'documentation' | 'archive-doc';
  fileId: string | null;
  fileName: string;
  mimeType: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !fileId) return;
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);

    fetchAuthorizedBlob(`/files/${bucket}/${fileId}/preview`)
      .then(({ blob }) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Gagal memuat preview dokumen.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      setBlobUrl(null);
    };
  }, [open, bucket, fileId]);

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={fileName}
      subtitle="Preview Dokumen Terproteksi"
      maxWidth="max-w-4xl"
    >
      {loading && (
        <div className="flex flex-col items-center justify-center py-16 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin text-[#1D3557]" />
          <p className="mt-2 text-sm">Memuat dokumen terenkripsi...</p>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && blobUrl && (
        <div className="space-y-4">
          {isImage ? (
            <div className="flex justify-center rounded-lg bg-slate-900 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={blobUrl} alt={fileName} className="max-h-[65vh] w-auto rounded object-contain" />
            </div>
          ) : isPdf ? (
            <iframe
              src={blobUrl}
              title={fileName}
              className="h-[68vh] w-full rounded-lg border border-slate-200"
            />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 py-14 text-center">
              <FileText className="h-12 w-12 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800">
                Preview langsung di browser tersedia untuk PDF dan Gambar.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Silakan unduh dokumen ini untuk membukanya dengan aplikasi Office lokal.
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={() => fileId && downloadAuthorizedFile(`/files/${bucket}/${fileId}/download`, fileName)}
            >
              <Download className="h-4 w-4" />
              Unduh Dokumen
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
