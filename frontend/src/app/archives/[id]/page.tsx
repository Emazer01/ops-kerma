'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Upload, Eye, Download, Trash2, Link2, FileText } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardContent, CardHeader, Skeleton } from '@/components/ui/Primitives';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, downloadAuthorizedFile } from '@/lib/api';
import { ARCHIVE_CATEGORY_LABELS } from '@/lib/constants';
import { Activity, CounterpartArchive, FileRecord } from '@/lib/types';
import { formatDateId, formatDateTimeId, formatFileSize } from '@/lib/utils';

export default function ArchiveDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [archive, setArchive] = useState<CounterpartArchive | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [docGroup, setDocGroup] = useState('');
  const [previewDoc, setPreviewDoc] = useState<FileRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, actRes] = await Promise.all([
        apiFetch<{ data: CounterpartArchive }>(`/archives/${id}`),
        apiFetch<{ data: Activity[] }>('/activities?limit=100'),
      ]);
      setArchive(aRes.data);
      setActivities(actRes.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpload = async () => {
    if (files.length === 0) return;
    const fd = new FormData();
    if (docGroup.trim()) fd.append('documentGroup', docGroup.trim());
    files.forEach((f) => fd.append('files', f));
    await apiFetch(`/archives/${id}/documents`, { method: 'POST', body: fd });
    showToast({ type: 'success', title: 'Berhasil', message: `${files.length} berkas arsip diunggah.` });
    setFiles([]);
    setDocGroup('');
    loadData();
  };

  const handleLinkActivity = async () => {
    if (!selectedActivityId) return;
    await apiFetch(`/archives/${id}/activities`, {
      method: 'POST',
      body: JSON.stringify({ activityId: selectedActivityId }),
    });
    showToast({ type: 'success', title: 'Terhubung', message: 'Kegiatan terkait berhasil ditautkan.' });
    setSelectedActivityId('');
    loadData();
  };

  if (loading) return <AppShell><Skeleton className="h-96 w-full" /></AppShell>;
  if (!archive) return <AppShell><p className="text-sm text-red-600">Arsip tidak ditemukan.</p></AppShell>;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push('/archives')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[#14243A]">{archive.title}</h1>
              <Badge className="bg-blue-50 text-blue-800 border-blue-200">
                {ARCHIVE_CATEGORY_LABELS[archive.category]}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {archive.counterpartName} • {archive.country.name} • Tanggal Laporan: {formatDateId(archive.reportDate)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader><h2 className="text-sm font-bold text-[#14243A]">Metadata & Ringkasan Laporan</h2></CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div><p className="text-slate-400">Instansi / Organisasi</p><p className="font-semibold">{archive.institution || '-'}</p></div>
                  <div><p className="text-slate-400">Sumber Informasi</p><p className="font-semibold">{archive.informationSource || '-'}</p></div>
                  <div><p className="text-slate-400">Tanggal Kegiatan Terkait</p><p className="font-semibold">{formatDateId(archive.relatedActivityDate)}</p></div>
                </div>
                <div>
                  <p className="font-semibold text-slate-700 mb-1">Ringkasan / Deskripsi</p>
                  <p className="text-slate-700 leading-relaxed">{archive.summary || '-'}</p>
                </div>
                {archive.notes && (
                  <div>
                    <p className="font-semibold text-slate-700 mb-1">Catatan</p>
                    <p className="text-slate-600">{archive.notes}</p>
                  </div>
                )}
                {archive.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {archive.tags.map((t) => (
                      <span key={t} className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] text-slate-700">#{t}</span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attachment Documents + Version History */}
            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                  <FileText className="h-4 w-4 text-[#1D3557]" /> Berkas Arsip & Riwayat Versi
                </h2>
              </CardHeader>
              <CardContent className="space-y-4">
                {hasPermission('document:upload') && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                      <div className="flex-1 w-full">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Grup Dokumen (Opsional — isi sama dengan nama file sebelumnya untuk menambah Versi baru)
                        </label>
                        <input
                          value={docGroup}
                          onChange={(e) => setDocGroup(e.target.value)}
                          placeholder="Kosongkan untuk gunakan nama file asli"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <Button size="sm" disabled={files.length === 0} onClick={handleUpload}>
                        <Upload className="h-3.5 w-3.5" /> Unggah ({files.length})
                      </Button>
                    </div>
                    <FileUploadZone files={files} onFilesChange={setFiles} />
                  </div>
                )}

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {!archive.documents || archive.documents.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-500">Belum ada berkas laporan diunggah.</p>
                  ) : (
                    archive.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between px-4 py-3 text-xs">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#14243A] truncate">{doc.originalName}</span>
                            <Badge className={doc.isLatest ? 'bg-green-100 text-green-800 border-green-300' : 'bg-slate-100 text-slate-600 border-slate-300'}>
                              v{doc.version}{doc.isLatest ? ' (Terbaru)' : ''}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatFileSize(doc.fileSize)} • {formatDateTimeId(doc.createdAt)} • {doc.uploadedBy?.fullName}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setPreviewDoc(doc)}><Eye className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => downloadAuthorizedFile(`/files/archive-doc/${doc.id}/download`, doc.originalName)}><Download className="h-3.5 w-3.5" /></Button>
                          {hasPermission('document:delete') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await apiFetch(`/archives/${id}/documents/${doc.id}`, { method: 'DELETE' });
                                loadData();
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Linked Activities & Related Archives */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                  <Link2 className="h-4 w-4 text-[#C5A45B]" /> Kegiatan Terkait
                </h2>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {hasPermission('archive:update') && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select value={selectedActivityId} onChange={(e) => setSelectedActivityId(e.target.value)} className="min-w-0 w-full sm:flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                      <option value="">-- Hubungkan ke Kegiatan --</option>
                      {activities.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                    </select>
                    <Button size="sm" className="shrink-0 w-full sm:w-auto" onClick={handleLinkActivity} disabled={!selectedActivityId}>Tautkan</Button>
                  </div>
                )}
                <div className="space-y-2">
                  {!archive.activityRelations || archive.activityRelations.length === 0 ? (
                    <p className="text-slate-500">Belum ada kegiatan terkait.</p>
                  ) : (
                    archive.activityRelations.map((rel) => (
                      <div key={rel.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5">
                        <Link href={`/activities/${rel.activity.id}`} className="font-semibold text-[#1D3557] hover:underline">
                          {rel.activity.title}
                        </Link>
                        {hasPermission('archive:update') && (
                          <button
                            onClick={async () => {
                              await apiFetch(`/archives/${id}/activities/${rel.activityId}`, { method: 'DELETE' });
                              loadData();
                            }}
                            className="text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><h2 className="text-sm font-bold text-[#14243A]">Dokumen Arsip Terkait Lainnya</h2></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {!archive.relatedArchives || archive.relatedArchives.length === 0 ? (
                  <p className="text-slate-500">Tidak ada arsip terkait lainnya.</p>
                ) : (
                  archive.relatedArchives.map((ra) => (
                    <Link key={ra.id} href={`/archives/${ra.id}`} className="block rounded-lg border border-slate-200 p-2.5 hover:border-[#C5A45B]">
                      <p className="font-semibold text-[#14243A]">{ra.title}</p>
                      <p className="text-slate-500">{ra.counterpartName} • {formatDateId(ra.reportDate)}</p>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <FilePreviewModal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        bucket="archive-doc"
        fileId={previewDoc?.id || null}
        fileName={previewDoc?.originalName || ''}
        mimeType={previewDoc?.mimeType || ''}
      />
    </AppShell>
  );
}
