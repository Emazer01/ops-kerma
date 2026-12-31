'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Save,
  Send,
  FileDown,
  Upload,
  Eye,
  Download,
  Trash2,
  Camera,
  CheckCircle,
  RotateCcw,
  MessageSquare,
  FileWarning,
  Lock,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Badge, Card, CardContent, CardHeader, Skeleton } from '@/components/ui/Primitives';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, downloadAuthorizedFile, uploadFilesDirect } from '@/lib/api';
import {
  ACTIVITY_STATUS_META,
  PHOTO_CATEGORIES,
  REPORT_DOC_CATEGORIES,
  REPORT_STATUS_META,
} from '@/lib/constants';
import { Activity, FileRecord, ReportStatus } from '@/lib/types';
import { evaluatePrepTodos, parsePrepTodos } from '@/lib/prepTodos';
import { formatDateId, formatDateTimeId, formatFileSize } from '@/lib/utils';

export default function HistoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);

  const [reportForm, setReportForm] = useState({
    executionSummary: '',
    results: '',
    conclusions: '',
    followUp: '',
    requiresFollowUp: false,
    reportStatus: 'DRAFT_LAPORAN' as ReportStatus,
  });

  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [docCategory, setDocCategory] = useState('LAPORAN_PELAKSANAAN');

  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoCategory, setPhotoCategory] = useState('FOTO_KEGIATAN');
  const [photoCaption, setPhotoCaption] = useState('');

  const [reviewNotes, setReviewNotes] = useState('');
  const [savingReport, setSavingReport] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewingDecision, setReviewingDecision] = useState<'APPROVED' | 'REVISION_REQUIRED' | 'COMMENT' | null>(null);
  const [uploadingDocs, setUploadingDocs] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [markingCompleted, setMarkingCompleted] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'docx' | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    bucket: 'report-doc' | 'documentation';
    file: FileRecord;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Activity }>(`/activities/${id}`);
      setActivity(res.data);
      if (res.data.report) {
        setReportForm({
          executionSummary: res.data.report.executionSummary || '',
          results: res.data.report.results || '',
          conclusions: res.data.report.conclusions || '',
          followUp: res.data.report.followUp || '',
          requiresFollowUp: res.data.report.requiresFollowUp || false,
          reportStatus: res.data.report.reportStatus,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !reportForm.executionSummary.trim() ||
      !reportForm.results.trim() ||
      !reportForm.conclusions.trim() ||
      !reportForm.followUp.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Uraian pelaksanaan, hasil kegiatan, kesimpulan, dan rencana tindak lanjut wajib diisi.',
      });
      return;
    }
    setSavingReport(true);
    try {
      await apiFetch(`/history/${id}/report`, {
        method: 'PUT',
        body: JSON.stringify(reportForm),
      });
      showToast({ type: 'success', title: 'Tersimpan', message: 'Laporan hasil pelaksanaan disimpan.' });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan laporan.' });
    } finally {
      setSavingReport(false);
    }
  };

  const handleSubmitReview = async () => {
    if (
      !reportForm.executionSummary.trim() ||
      !reportForm.results.trim() ||
      !reportForm.conclusions.trim() ||
      !reportForm.followUp.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Lengkapi seluruh isian laporan hasil sebelum mengajukan review.',
      });
      return;
    }
    setSubmittingReview(true);
    try {
      await apiFetch(`/history/${id}/report`, { method: 'PUT', body: JSON.stringify(reportForm) });
      await apiFetch(`/history/${id}/report/submit`, { method: 'POST' });
      showToast({ type: 'success', title: 'Diajukan', message: 'Laporan diajukan untuk review Kepala Bidang.' });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal mengajukan review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReviewAction = async (decision: 'APPROVED' | 'REVISION_REQUIRED' | 'COMMENT') => {
    setReviewingDecision(decision);
    try {
      await apiFetch(`/history/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes: reviewNotes }),
      });
      showToast({ type: 'success', title: 'Review Disimpan', message: 'Hasil review berhasil dicatat.' });
      setReviewNotes('');
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal mengirim review.' });
    } finally {
      setReviewingDecision(null);
    }
  };

  const handleUploadReportDocs = async () => {
    if (docFiles.length === 0) return;
    setUploadingDocs(true);
    try {
      await uploadFilesDirect({
        folder: 'report-docs',
        files: docFiles,
        commitEndpoint: `/history/${id}/report-documents/commit`,
        fallbackEndpoint: `/history/${id}/report-documents`,
        metadata: { category: docCategory },
      });
      showToast({ type: 'success', title: 'Berhasil', message: `${docFiles.length} dokumen laporan diunggah.` });
      setDocFiles([]);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal Upload', message: err instanceof Error ? err.message : 'Gagal mengunggah dokumen laporan.' });
    } finally {
      setUploadingDocs(false);
    }
  };

  const handleUploadPhotos = async () => {
    if (photoFiles.length === 0) return;
    setUploadingPhotos(true);
    try {
      await uploadFilesDirect({
        folder: 'documentation',
        files: photoFiles,
        commitEndpoint: `/history/${id}/documentation/commit`,
        fallbackEndpoint: `/history/${id}/documentation`,
        metadata: {
          category: photoCategory,
          ...(photoCaption ? { caption: photoCaption } : {}),
        },
      });
      showToast({ type: 'success', title: 'Berhasil', message: `${photoFiles.length} foto dokumentasi diunggah.` });
      setPhotoFiles([]);
      setPhotoCaption('');
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal Upload', message: err instanceof Error ? err.message : 'Gagal mengunggah foto dokumentasi.' });
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleMarkCompleted = async () => {
    setMarkingCompleted(true);
    try {
      await apiFetch(`/activities/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      showToast({
        type: 'success',
        title: 'Status Diperbarui',
        message: 'Status kegiatan diubah menjadi Terlaksana. Dokumentasi dan laporan kini terbuka.',
      });
      loadData();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Gagal',
        message: err instanceof Error ? err.message : 'Gagal mengubah status kegiatan.',
      });
    } finally {
      setMarkingCompleted(false);
    }
  };

  const handleExport = async (type: 'pdf' | 'docx') => {
    if (!activity) return;
    setExportingType(type);
    try {
      await downloadAuthorizedFile(
        `/history/${id}/export/${type}`,
        `Laporan_${activity.title}.${type}`
      );
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal Export', message: err instanceof Error ? err.message : 'Gagal mengunduh laporan.' });
    } finally {
      setExportingType(null);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <Skeleton className="h-96 w-full" />
      </AppShell>
    );
  }

  if (!activity) {
    return <AppShell><p className="text-sm text-red-600">Data kegiatan tidak ditemukan.</p></AppShell>;
  }

  const repStatus: ReportStatus = activity.report?.reportStatus || 'BELUM_DILAPORKAN';
  const isCompleted = activity.status === 'COMPLETED';
  const prepProgress = evaluatePrepTodos(
    parsePrepTodos(activity.preparationInstructions),
    activity.documents
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Button variant="outline" size="sm" onClick={() => router.push('/history')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-[#14243A]">{activity.title}</h1>
                <Badge className={ACTIVITY_STATUS_META[activity.status].badgeClass}>
                  {ACTIVITY_STATUS_META[activity.status].label}
                </Badge>
                <Badge className={REPORT_STATUS_META[repStatus].badgeClass}>
                  {REPORT_STATUS_META[repStatus].label}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatDateId(activity.startDate)} • {[activity.venueName, activity.locationCity, activity.locationCountry?.name].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              loading={exportingType === 'pdf'}
              loadingText="Mengunduh PDF..."
              onClick={() => handleExport('pdf')}
            >
              <FileDown className="h-3.5 w-3.5 text-red-700" /> Generate Laporan PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={exportingType === 'docx'}
              loadingText="Mengunduh DOCX..."
              onClick={() => handleExport('docx')}
            >
              <FileDown className="h-3.5 w-3.5 text-blue-700" /> Generate Laporan DOCX
            </Button>
          </div>
        </div>

        {!isCompleted && (
          <Card className="border-2 border-amber-400 bg-amber-50/60 shadow-sm">
            <CardHeader className="bg-amber-100/70 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <Lock className="h-4 w-4 text-[#D97706]" />
                Dokumentasi & Laporan Terkunci (Kegiatan Belum Terlaksana)
              </h2>
              <Badge className={ACTIVITY_STATUS_META[activity.status].badgeClass}>
                {ACTIVITY_STATUS_META[activity.status].label}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 text-xs text-amber-950">
              <div className="space-y-1">
                <p>
                  Pengisian laporan hasil, unggah dokumen laporan, dan unggah foto dokumentasi hanya dibuka setelah status kegiatan diganti menjadi <strong>Terlaksana</strong>.
                </p>
                {!prepProgress.isAllFulfilled && (
                  <p className="font-semibold text-red-700">
                    Masih ada {prepProgress.missingTasks.length} item persiapan yang belum memiliki dokumen atau catatan. Lengkapi instruksi persiapan terlebih dahulu sebelum mengubah status ke Terlaksana.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!prepProgress.isAllFulfilled && (
                  <Link href={`/activities/${id}`}>
                    <Button type="button" size="sm" variant="outline">
                      Lengkapi Persiapan di Detail Kegiatan
                    </Button>
                  </Link>
                )}
                {hasPermission('activity:update') && (
                  <Button
                    type="button"
                    size="sm"
                    variant="gold"
                    disabled={!prepProgress.isAllFulfilled}
                    loading={markingCompleted}
                    loadingText="Memperbarui..."
                    onClick={handleMarkCompleted}
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Ubah Status ke Terlaksana
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {isCompleted && (!activity.report?.documents || activity.report.documents.length === 0) && (
          <Card className="border-2 border-red-400 bg-red-50/40 shadow-sm">
            <CardHeader className="bg-red-100/70 border-b border-red-200 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-red-950">
                <FileWarning className="h-4 w-4 text-[#DC2626]" />
                Perlu Dokumen Laporan Pelaksanaan Kegiatan
              </h2>
            </CardHeader>
            <CardContent className="py-3 text-xs text-red-900">
              Kegiatan ini berstatus <strong>Terlaksana</strong> tetapi belum memiliki dokumen laporan pelaksanaan. Silakan unggah dokumen pada bagian <strong>Dokumen Laporan Pelaksanaan & Notulensi</strong> di bawah.
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* C.2 Execution Report Form */}
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Detail Hasil Pelaksanaan Kegiatan</h2>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveReport} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Uraian Pelaksanaan Kegiatan</label>
                    <textarea
                      rows={4}
                      disabled={!isCompleted || !hasPermission('report:write')}
                      value={reportForm.executionSummary}
                      onChange={(e) => setReportForm({ ...reportForm, executionSummary: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
                      placeholder="Ringkasan jalannya kegiatan..."
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Hasil Kegiatan / Kesepakatan</label>
                    <textarea
                      rows={4}
                      disabled={!isCompleted || !hasPermission('report:write')}
                      value={reportForm.results}
                      onChange={(e) => setReportForm({ ...reportForm, results: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
                      placeholder="Poin-poin hasil utama dan capaian..."
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Kesimpulan</label>
                      <textarea
                        rows={3}
                        disabled={!isCompleted || !hasPermission('report:write')}
                        value={reportForm.conclusions}
                        onChange={(e) => setReportForm({ ...reportForm, conclusions: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Rencana Tindak Lanjut</label>
                      <textarea
                        rows={3}
                        disabled={!isCompleted || !hasPermission('report:write')}
                        value={reportForm.followUp}
                        onChange={(e) => setReportForm({ ...reportForm, followUp: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 p-3 text-sm disabled:bg-slate-50"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!isCompleted || !hasPermission('report:write')}
                      checked={reportForm.requiresFollowUp}
                      onChange={(e) => setReportForm({ ...reportForm, requiresFollowUp: e.target.checked })}
                    />
                    Kegiatan ini memerlukan tindak lanjut lebih lanjut
                  </label>

                  {isCompleted && hasPermission('report:write') && (
                    <div className="flex flex-wrap justify-end gap-2 pt-2">
                      <Button type="submit" variant="secondary" loading={savingReport} loadingText="Menyimpan...">
                        <Save className="h-3.5 w-3.5" /> Simpan Draft Laporan
                      </Button>
                      {hasPermission('report:submit') && (
                        <Button
                          type="button"
                          variant="primary"
                          loading={submittingReview}
                          loadingText="Mengajukan..."
                          onClick={handleSubmitReview}
                        >
                          <Send className="h-3.5 w-3.5" /> Ajukan Review Kabid
                        </Button>
                      )}
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>

            {/* C.3 Dokumen Laporan */}
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Dokumen Laporan Pelaksanaan & Notulensi</h2>
              </CardHeader>
              <CardContent className="space-y-4">
                {!isCompleted ? (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <Lock className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>Upload dokumen laporan terkunci. Ubah status kegiatan menjadi <strong>Terlaksana</strong> terlebih dahulu.</span>
                  </div>
                ) : (
                  hasPermission('document:upload') && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                        <div className="w-full sm:w-64">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Dokumen Laporan</label>
                          <SearchableSelect
                            value={docCategory}
                            onChange={setDocCategory}
                            placeholder="Pilih Jenis Dokumen"
                            searchPlaceholder="Cari jenis dokumen..."
                            options={REPORT_DOC_CATEGORIES}
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={docFiles.length === 0}
                          loading={uploadingDocs}
                          loadingText="Mengunggah..."
                          onClick={handleUploadReportDocs}
                        >
                          <Upload className="h-3.5 w-3.5" /> Unggah Dokumen ({docFiles.length})
                        </Button>
                      </div>
                      <FileUploadZone files={docFiles} onFilesChange={setDocFiles} />
                    </div>
                  )
                )}

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {!activity.report?.documents || activity.report.documents.length === 0 ? (
                    <p className="p-4 text-center text-xs text-slate-500">Belum ada dokumen laporan diunggah.</p>
                  ) : (
                    activity.report.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between px-4 py-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14243A] truncate">{doc.originalName}</p>
                          <p className="text-[11px] text-slate-500">{doc.category} • {formatFileSize(doc.fileSize)}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setPreviewTarget({ bucket: 'report-doc', file: doc })}><Eye className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => downloadAuthorizedFile(`/files/report-doc/${doc.id}/download`, doc.originalName)}><Download className="h-3.5 w-3.5" /></Button>
                          {hasPermission('document:delete') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await apiFetch(`/history/${id}/report-documents/${doc.id}`, { method: 'DELETE' });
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

            {/* C.4 Dokumentasi Foto */}
            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                  <Camera className="h-4 w-4 text-[#C5A45B]" /> Galeri Dokumentasi Kegiatan
                </h2>
              </CardHeader>
              <CardContent className="space-y-4">
                {!isCompleted ? (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <Lock className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>Upload foto dokumentasi terkunci. Ubah status kegiatan menjadi <strong>Terlaksana</strong> terlebih dahulu.</span>
                  </div>
                ) : (
                  hasPermission('documentation:upload') && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori Foto</label>
                          <SearchableSelect
                            value={photoCategory}
                            onChange={setPhotoCategory}
                            placeholder="Pilih Kategori Foto"
                            searchPlaceholder="Cari kategori foto..."
                            options={PHOTO_CATEGORIES}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Caption / Keterangan</label>
                          <input value={photoCaption} onChange={(e) => setPhotoCaption(e.target.value)} placeholder="Contoh: Foto bersama delegasi" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs" />
                        </div>
                        <Button
                          size="sm"
                          disabled={photoFiles.length === 0}
                          loading={uploadingPhotos}
                          loadingText="Mengunggah..."
                          onClick={handleUploadPhotos}
                        >
                          <Upload className="h-3.5 w-3.5" /> Unggah Foto ({photoFiles.length})
                        </Button>
                      </div>
                      <FileUploadZone
                        files={photoFiles}
                        onFilesChange={setPhotoFiles}
                        accept=".jpg,.jpeg,.png"
                        label="Pilih atau seret foto dokumentasi (JPG, JPEG, PNG)"
                        hint="Mendukung upload banyak foto sekaligus."
                      />
                    </div>
                  )
                )}

                {!activity.documentation || activity.documentation.length === 0 ? (
                  <p className="text-center text-xs text-slate-500 py-4">Belum ada foto dokumentasi.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {activity.documentation.map((photo) => (
                      <div key={photo.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 text-xs">
                        <p className="font-semibold text-[#14243A] truncate">{photo.caption || photo.originalName}</p>
                        <p className="text-[11px] text-slate-500">{photo.category} • {formatFileSize(photo.fileSize)}</p>
                        <div className="flex gap-1 pt-1">
                          <Button variant="outline" size="sm" className="flex-1" onClick={() => setPreviewTarget({ bucket: 'documentation', file: photo })}>
                            <Eye className="h-3.5 w-3.5" /> Preview
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => downloadAuthorizedFile(`/files/documentation/${photo.id}/download`, photo.originalName)}>
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          {hasPermission('documentation:delete') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await apiFetch(`/history/${id}/documentation/${photo.id}`, { method: 'DELETE' });
                                loadData();
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Kabid Review & Timeline */}
          <div className="space-y-6">
            <Card className="border-[#C5A45B]/60">
              <CardHeader className="bg-[#14243A] text-white rounded-t-xl">
                <h2 className="text-sm font-bold text-[#C5A45B]">Review & Persetujuan Pimpinan (Kabid)</h2>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {hasPermission('report:review') && (
                  <div className="space-y-3 border-b border-slate-200 pb-4">
                    <textarea
                      rows={3}
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Catatan review, arahan, atau poin koreksi..."
                      className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        className="bg-[#16A34A] hover:bg-green-700"
                        loading={reviewingDecision === 'APPROVED'}
                        loadingText="Menyimpan..."
                        disabled={reviewingDecision !== null && reviewingDecision !== 'APPROVED'}
                        onClick={() => handleReviewAction('APPROVED')}
                      >
                        <CheckCircle className="h-3.5 w-3.5" /> Setujui (Laporan Lengkap)
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        loading={reviewingDecision === 'REVISION_REQUIRED'}
                        loadingText="Menyimpan..."
                        disabled={reviewingDecision !== null && reviewingDecision !== 'REVISION_REQUIRED'}
                        onClick={() => handleReviewAction('REVISION_REQUIRED')}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Kembalikan untuk Revisi
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        loading={reviewingDecision === 'COMMENT'}
                        loadingText="Menyimpan..."
                        disabled={reviewingDecision !== null && reviewingDecision !== 'COMMENT'}
                        onClick={() => handleReviewAction('COMMENT')}
                      >
                        <MessageSquare className="h-3.5 w-3.5" /> Tambah Catatan Review
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="font-semibold text-slate-700">Riwayat Review ({activity.reviews?.length || 0})</p>
                  {!activity.reviews || activity.reviews.length === 0 ? (
                    <p className="text-slate-500">Belum ada catatan review.</p>
                  ) : (
                    activity.reviews.map((rev) => (
                      <div key={rev.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#14243A]">{rev.reviewer.fullName}</span>
                          <Badge
                            className={
                              rev.decision === 'APPROVED'
                                ? 'bg-green-100 text-green-800 border-green-300'
                                : rev.decision === 'REVISION_REQUIRED'
                                ? 'bg-red-100 text-red-800 border-red-300'
                                : 'bg-slate-100 text-slate-700 border-slate-300'
                            }
                          >
                            {rev.decision}
                          </Badge>
                        </div>
                        {rev.notes && <p className="mt-1 text-slate-700">{rev.notes}</p>}
                        <p className="mt-1 text-[10px] text-slate-400">{formatDateTimeId(rev.createdAt)}</p>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <FilePreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        bucket={previewTarget?.bucket || 'report-doc'}
        fileId={previewTarget?.file.id || null}
        fileName={previewTarget?.file.originalName || ''}
        mimeType={previewTarget?.file.mimeType || ''}
      />
    </AppShell>
  );
}
