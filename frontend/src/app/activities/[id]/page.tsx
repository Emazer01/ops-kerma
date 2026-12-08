'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Building2,
  FileText,
  Upload,
  Eye,
  Download,
  Trash2,
  Pencil,
  Clock,
  CheckCircle2,
  Archive,
  AlertTriangle,
  Save,
  FileWarning,
  Lock,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { PrepTodoListEditor } from '@/components/activities/PrepTodoListEditor';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardContent, CardHeader, Skeleton } from '@/components/ui/Primitives';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { FilePreviewModal } from '@/components/ui/FilePreviewModal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, downloadAuthorizedFile } from '@/lib/api';
import {
  createEmptyPrepTodo,
  evaluatePrepTodos,
  parsePrepTodos,
  PrepTodoItem,
  serializePrepTodos,
} from '@/lib/prepTodos';
import {
  ACTIVITY_STATUS_META,
  EXECUTION_FORMAT_LABELS,
  LOCATION_SCOPE_LABELS,
  ORGANIZER_ORIGIN_LABELS,
  SCOPE_LABELS,
} from '@/lib/constants';
import { Activity, ActivityStatus, FileRecord } from '@/lib/types';
import { formatDateId, formatDateTimeId, formatFileSize } from '@/lib/utils';

export default function ActivityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [reportFiles, setReportFiles] = useState<File[]>([]);
  const [uploadingReport, setUploadingReport] = useState(false);
  const [notesForm, setNotesForm] = useState({
    notes: '',
    additionalInfo: '',
  });
  const [prepTodos, setPrepTodos] = useState<PrepTodoItem[]>([]);
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<FileRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Activity }>(`/activities/${id}`);
      setActivity(res.data);
      setNotesForm({
        notes: res.data.notes || '',
        additionalInfo: res.data.additionalInfo || '',
      });
      const parsedTodos = parsePrepTodos(res.data.preparationInstructions);
      setPrepTodos(parsedTodos.length > 0 ? parsedTodos : [createEmptyPrepTodo()]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (newStatus: ActivityStatus) => {
    try {
      await apiFetch(`/activities/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      showToast({ type: 'success', title: 'Status Diperbarui', message: `Status kegiatan menjadi ${ACTIVITY_STATUS_META[newStatus].label}.` });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal mengubah status.' });
    }
  };

  const handleUploadTodoFiles = async (todoId: string, files: File[]) => {
    const targetItem = prepTodos.find((t) => t.id === todoId);
    if (!targetItem || files.length === 0) return;
    setUploadingItemId(todoId);
    try {
      const fd = new FormData();
      if (targetItem.task.trim()) fd.append('title', targetItem.task.trim());
      files.forEach((f) => fd.append('files', f));
      const res = await apiFetch<{ data: FileRecord[] }>(`/activities/${id}/documents`, {
        method: 'POST',
        body: fd,
      });
      const uploadedIds = (res.data || []).map((d) => d.id);
      const nextTodos = prepTodos.map((item) =>
        item.id === todoId
          ? { ...item, documentIds: [...item.documentIds, ...uploadedIds], completed: true }
          : item
      );
      setPrepTodos(nextTodos);
      await apiFetch(`/activities/${id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({
          preparationInstructions: serializePrepTodos(nextTodos),
        }),
      });
      showToast({
        type: 'success',
        title: 'Berhasil Diunggah',
        message: `${files.length} dokumen persiapan tersimpan.`,
      });
      await loadData();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Gagal Upload',
        message: err instanceof Error ? err.message : 'Upload gagal.',
      });
    } finally {
      setUploadingItemId(null);
    }
  };

  const handleDeleteTodoDoc = async (todoId: string, docId: string) => {
    try {
      await apiFetch(`/activities/${id}/documents/${docId}`, { method: 'DELETE' });
      const nextTodos = prepTodos.map((item) =>
        item.id === todoId
          ? { ...item, documentIds: item.documentIds.filter((d) => d !== docId) }
          : item
      );
      setPrepTodos(nextTodos);
      await apiFetch(`/activities/${id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({
          preparationInstructions: serializePrepTodos(nextTodos),
        }),
      });
      showToast({ type: 'success', title: 'Dihapus', message: 'Dokumen persiapan dihapus.' });
      await loadData();
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Gagal',
        message: err instanceof Error ? err.message : 'Gagal menghapus dokumen.',
      });
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    await apiFetch(`/activities/${id}/documents/${docId}`, { method: 'DELETE' });
    showToast({ type: 'success', title: 'Dihapus', message: 'Dokumen persiapan dihapus.' });
    loadData();
  };

  const handleSaveNotesInline = async (e: React.FormEvent) => {
    e.preventDefault();
    const nonEmptyTodos = prepTodos.filter((item) => item.task.trim().length > 0);
    if (!notesForm.notes.trim() || !notesForm.additionalInfo.trim()) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Catatan kegiatan dan informasi tambahan tidak boleh kosong.',
      });
      return;
    }
    setSavingNotes(true);
    try {
      await apiFetch(`/activities/${id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({
          notes: notesForm.notes,
          additionalInfo: notesForm.additionalInfo,
          preparationInstructions: serializePrepTodos(nonEmptyTodos),
        }),
      });
      showToast({ type: 'success', title: 'Tersimpan', message: 'Catatan & instruksi persiapan berhasil diperbarui.' });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan catatan.' });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveTodosOnly = async () => {
    const nonEmptyTodos = prepTodos.filter((item) => item.task.trim().length > 0);
    setSavingNotes(true);
    try {
      await apiFetch(`/activities/${id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({
          preparationInstructions: serializePrepTodos(nonEmptyTodos),
        }),
      });
      showToast({ type: 'success', title: 'Tersimpan', message: 'Daftar instruksi persiapan berhasil disimpan.' });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan to-do list.' });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleUploadReportDocsInline = async () => {
    if (reportFiles.length === 0) return;
    setUploadingReport(true);
    try {
      const fd = new FormData();
      fd.append('category', 'LAPORAN_PELAKSANAAN');
      reportFiles.forEach((f) => fd.append('files', f));
      await apiFetch(`/history/${id}/report-documents`, { method: 'POST', body: fd });
      showToast({ type: 'success', title: 'Berhasil Diunggah', message: `${reportFiles.length} dokumen laporan pelaksanaan tersimpan.` });
      setReportFiles([]);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal Upload', message: err instanceof Error ? err.message : 'Upload gagal.' });
    } finally {
      setUploadingReport(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppShell>
    );
  }

  if (!activity) {
    return (
      <AppShell>
        <p className="text-sm text-red-600">Kegiatan tidak ditemukan.</p>
      </AppShell>
    );
  }

  const isPreReady = ['DRAFT', 'PLANNED', 'PREPARATION'].includes(activity.status);
  const isCompleted = activity.status === 'COMPLETED';
  const prepProgress = evaluatePrepTodos(prepTodos, activity.documents);
  const linkedDocIds = new Set(prepTodos.flatMap((t) => t.documentIds));
  const unlinkedDocs = (activity.documents || []).filter((doc) => !linkedDocIds.has(doc.id));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Button variant="outline" size="sm" onClick={() => router.push('/activities')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-[#14243A]">{activity.title}</h1>
                <Badge className={ACTIVITY_STATUS_META[activity.status].badgeClass}>
                  {ACTIVITY_STATUS_META[activity.status].label}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {activity.customActivityType || activity.activityType.name} • Penyelenggara: {activity.organizerInstitution || '-'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('activity:update') && (
              <>
                <select
                  value={activity.status}
                  onChange={(e) => handleStatusChange(e.target.value as ActivityStatus)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                >
                  {Object.entries(ACTIVITY_STATUS_META).map(([k, v]) => {
                    const isLockedStatus =
                      !prepProgress.isAllFulfilled && ['READY', 'ON_GOING', 'COMPLETED'].includes(k);
                    return (
                      <option key={k} value={k} disabled={isLockedStatus}>
                        Ubah Status: {v.label}{isLockedStatus ? ' — Lengkapi Persiapan Dulu' : ''}
                      </option>
                    );
                  })}
                </select>
                <Link href={`/activities/${id}/edit`}>
                  <Button variant="outline" size="sm">
                    <Pencil className="h-3.5 w-3.5" /> Edit Rencana
                  </Button>
                </Link>
              </>
            )}
            {isCompleted && (
              <Link href={`/history/${id}`}>
                <Button variant="gold" size="sm">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Kelola Hasil & Laporan
                </Button>
              </Link>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* Highlight 1: Catatan & Instruksi Persiapan (jika status belum READY) */}
            {isPreReady && (
              <Card className="border-2 border-amber-400 bg-amber-50/40 shadow-sm">
                <CardHeader className="bg-amber-100/70 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                    <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                    Catatan & Instruksi Persiapan (Status Belum Ready)
                  </h2>
                  <Badge className="bg-[#D97706] text-white border-[#D97706]">
                    {ACTIVITY_STATUS_META[activity.status].label}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveNotesInline} className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-800 mb-1">Catatan Kegiatan *</label>
                        <textarea
                          rows={3}
                          disabled={!hasPermission('activity:update')}
                          value={notesForm.notes}
                          onChange={(e) => setNotesForm({ ...notesForm, notes: e.target.value })}
                          placeholder="Isi catatan kegiatan..."
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-800 mb-1">Informasi Tambahan *</label>
                        <textarea
                          rows={3}
                          disabled={!hasPermission('activity:update')}
                          value={notesForm.additionalInfo}
                          onChange={(e) => setNotesForm({ ...notesForm, additionalInfo: e.target.value })}
                          placeholder="Isi informasi tambahan..."
                          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="border-t border-amber-200 pt-3">
                      <label className="block font-semibold text-slate-800 mb-1">
                        Instruksi Persiapan (To-Do List) *
                      </label>
                      <p className="text-[11px] text-amber-900 mb-2">
                        Status kegiatan akan otomatis berubah menjadi <strong>Preparation</strong> saat sebagian item terisi, dan <strong>Ready</strong> saat seluruh item memiliki dokumen atau catatan.
                      </p>
                      <PrepTodoListEditor
                        items={prepTodos}
                        onChange={setPrepTodos}
                        existingDocuments={activity.documents}
                        onUploadItemFiles={handleUploadTodoFiles}
                        onDeleteDocument={handleDeleteTodoDoc}
                        onPreviewDocument={setPreviewDoc}
                        canEdit={hasPermission('activity:update')}
                        canUpload={hasPermission('document:upload')}
                        canDeleteDoc={hasPermission('document:delete')}
                        uploadingItemId={uploadingItemId}
                      />
                    </div>
                    {hasPermission('activity:update') && (
                      <div className="flex justify-end">
                        <Button type="submit" size="sm" variant="gold" disabled={savingNotes}>
                          <Save className="h-3.5 w-3.5" />
                          {savingNotes ? 'Menyimpan...' : 'Simpan Catatan & Persiapan'}
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Status Gating Notice: Dokumentasi & Laporan terkunci hingga status Terlaksana */}
            {!isCompleted && (
              <Card className="border border-slate-300 bg-slate-50/80 shadow-xs">
                <CardHeader className="bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                    <Lock className="h-4 w-4 text-slate-600" />
                    Dokumentasi & Laporan Pelaksanaan Kegiatan (Terkunci)
                  </h2>
                  <Badge className={ACTIVITY_STATUS_META[activity.status].badgeClass}>
                    {ACTIVITY_STATUS_META[activity.status].label}
                  </Badge>
                </CardHeader>
                <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 text-xs">
                  <div className="space-y-1">
                    <p className="text-slate-700">
                      Untuk mengisi dokumentasi foto dan mengunggah laporan pelaksanaan kegiatan, ubah status kegiatan menjadi <strong>Terlaksana</strong> terlebih dahulu.
                    </p>
                    {!prepProgress.isAllFulfilled && (
                      <p className="text-amber-800 font-medium">
                        Masih ada {prepProgress.missingTasks.length} item persiapan yang belum memiliki dokumen atau catatan.
                      </p>
                    )}
                  </div>
                  {hasPermission('activity:update') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      className="shrink-0"
                      disabled={!prepProgress.isAllFulfilled}
                      onClick={() => handleStatusChange('COMPLETED')}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Ubah Status ke Terlaksana
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Highlight 2: Terlaksana tapi belum ada dokumen laporan pelaksanaan */}
            {isCompleted && (!activity.report?.documents || activity.report.documents.length === 0) && (
              <Card className="border-2 border-red-400 bg-red-50/40 shadow-sm">
                <CardHeader className="bg-red-100/70 border-b border-red-200 flex flex-wrap items-center justify-between gap-2 py-3">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-red-950">
                    <FileWarning className="h-4 w-4 text-[#DC2626]" />
                    Perlu Dokumen Laporan Pelaksanaan Kegiatan
                  </h2>
                  <Link href={`/history/${id}`}>
                    <Button size="sm" variant="outline">Buka Modul Laporan & Dokumentasi</Button>
                  </Link>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-red-900 font-medium">
                    Kegiatan ini sudah berstatus <strong>Terlaksana</strong>, namun belum memiliki dokumen laporan pelaksanaan kegiatan. Unggah dokumen laporan langsung di bawah ini:
                  </p>
                  {hasPermission('document:upload') && (
                    <div className="space-y-3">
                      <FileUploadZone files={reportFiles} onFilesChange={setReportFiles} />
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={reportFiles.length === 0 || uploadingReport}
                          onClick={handleUploadReportDocsInline}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingReport ? 'Mengunggah...' : `Unggah Laporan Pelaksanaan (${reportFiles.length})`}
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {isCompleted && activity.report?.documents && activity.report.documents.length > 0 && (
              <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs">
                <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <p className="font-bold text-emerald-950">
                      Dokumentasi & Laporan Pelaksanaan Terbuka (Status: Terlaksana)
                    </p>
                    <p className="text-emerald-800 mt-0.5">
                      {activity.report.documents.length} dokumen laporan • {activity.documentation?.length || 0} foto dokumentasi tersimpan.
                    </p>
                  </div>
                  <Link href={`/history/${id}`} className="shrink-0">
                    <Button size="sm" variant="outline">Buka Modul Laporan & Dokumentasi</Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {/* Metadata & Klasifikasi */}
            <Card>
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Informasi & Klasifikasi Kegiatan</h2>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <p className="text-slate-700 leading-relaxed">{activity.description || 'Tidak ada deskripsi tambahan.'}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200">
                  <div>
                    <p className="text-slate-400">Lingkup</p>
                    <p className="font-semibold text-[#14243A]">{SCOPE_LABELS[activity.scope]}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Asal Penyelenggara</p>
                    <p className="font-semibold text-[#14243A]">{ORGANIZER_ORIGIN_LABELS[activity.organizerOrigin]}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Lokasi Pelaksanaan</p>
                    <p className="font-semibold text-[#14243A]">{LOCATION_SCOPE_LABELS[activity.locationScope]}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Format</p>
                    <p className="font-semibold text-[#14243A]">{EXECUTION_FORMAT_LABELS[activity.executionFormat]}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="flex items-start gap-2.5">
                    <Calendar className="h-4 w-4 text-[#1D3557] mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">Waktu Pelaksanaan</p>
                      <p className="text-slate-600">
                        {formatDateId(activity.startDate)}
                        {activity.dateMode === 'DATE_RANGE' ? ` s.d. ${formatDateId(activity.endDate)}` : ''}
                      </p>
                      <p className="text-slate-500">
                        {activity.startTime || '-'} – {activity.endTime || '-'} ({activity.timezone})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="h-4 w-4 text-[#1D3557] mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">Tempat & Alamat</p>
                      <p className="text-slate-600">
                        {[activity.venueName, activity.locationAddress].filter(Boolean).join(' — ') || '-'}
                      </p>
                      <p className="text-slate-500">
                        {[activity.locationCity, activity.locationProvince, activity.locationCountry?.name].filter(Boolean).join(', ') || '-'}
                      </p>
                    </div>
                  </div>
                </div>

                {(activity.notes || activity.additionalInfo) && (
                  <div className="border-t border-slate-100 pt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <p className="font-semibold text-slate-700">Catatan Kegiatan</p>
                      <p className="text-slate-600 mt-0.5 whitespace-pre-line">{activity.notes || '-'}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-700">Informasi Tambahan</p>
                      <p className="text-slate-600 mt-0.5 whitespace-pre-line">{activity.additionalInfo || '-'}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Counterparts & Personnel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                    <Building2 className="h-4 w-4 text-[#C5A45B]" /> Counterpart Terlibat
                  </h2>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {activity.counterparts.length === 0 ? (
                    <p className="text-slate-500">Belum ada counterpart dipilih.</p>
                  ) : (
                    activity.counterparts.map((c) => (
                      <div key={c.counterpartId} className="rounded-lg border border-slate-200 p-2.5">
                        <p className="font-semibold text-[#14243A]">
                          {c.counterpart.name}
                          {c.isPrimary && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">Utama</span>}
                        </p>
                        <p className="text-slate-500">{c.counterpart.country.name} • {c.counterpart.institution || '-'}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                    <Users className="h-4 w-4 text-[#C5A45B]" /> Personel & PIC
                  </h2>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {activity.personnel.length === 0 ? (
                    <p className="text-slate-500">Belum ada personel ditugaskan.</p>
                  ) : (
                    activity.personnel.map((p, idx) => (
                      <div key={p.id || idx} className="rounded-lg border border-slate-200 p-2.5 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-[#14243A]">
                            {p.isExternal
                              ? p.externalName
                              : `${p.personnel?.rank || ''} ${p.personnel?.fullName || ''}`.trim()}
                          </p>
                          <p className="text-slate-500">
                            {p.roleInActivity || (p.isExternal ? p.externalInstitution : p.personnel?.unit) || '-'}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          {p.isPic && <Badge className="bg-[#14243A] text-[#C5A45B] border-[#14243A]">PIC</Badge>}
                          {p.isExternal && <Badge className="bg-amber-50 text-amber-800 border-amber-200">Eksternal</Badge>}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Instruksi Persiapan & Dokumen (To-Do List) untuk status selain DRAFT/PLANNED/PREPARATION */}
            {!isPreReady && (
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                    <FileText className="h-4 w-4 text-[#1D3557]" /> Instruksi Persiapan & Dokumen (To-Do List)
                  </h2>
                  {hasPermission('activity:update') && (
                    <Button type="button" size="sm" variant="outline" disabled={savingNotes} onClick={handleSaveTodosOnly}>
                      <Save className="h-3.5 w-3.5" />
                      {savingNotes ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <PrepTodoListEditor
                    items={prepTodos}
                    onChange={setPrepTodos}
                    existingDocuments={activity.documents}
                    onUploadItemFiles={handleUploadTodoFiles}
                    onDeleteDocument={handleDeleteTodoDoc}
                    onPreviewDocument={setPreviewDoc}
                    canEdit={hasPermission('activity:update')}
                    canUpload={hasPermission('document:upload')}
                    canDeleteDoc={hasPermission('document:delete')}
                    uploadingItemId={uploadingItemId}
                  />
                </CardContent>
              </Card>
            )}

            {/* Dokumen Persiapan Lainnya (untuk berkas lama yang tidak terkait ke item to-do tertentu) */}
            {unlinkedDocs.length > 0 && (
              <Card>
                <CardHeader>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                    <FileText className="h-4 w-4 text-[#1D3557]" /> Dokumen Persiapan Lainnya
                  </h2>
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {unlinkedDocs.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between px-4 py-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14243A] truncate">{doc.originalName}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatFileSize(doc.fileSize)} • {doc.uploadedBy?.fullName} • {formatDateTimeId(doc.createdAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="ghost" size="sm" onClick={() => setPreviewDoc(doc)} title="Preview">
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => downloadAuthorizedFile(`/files/activity-doc/${doc.id}/download`, doc.originalName)}
                            title="Unduh"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                          {hasPermission('document:delete') && (
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteDoc(doc.id)} title="Hapus">
                              <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column: Linked Archives & Timeline */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                  <Archive className="h-4 w-4 text-[#C5A45B]" /> Arsip Counterpart Terkait
                </h2>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {!activity.archiveRelations || activity.archiveRelations.length === 0 ? (
                  <p className="text-slate-500">Belum ada arsip counterpart terhubung.</p>
                ) : (
                  activity.archiveRelations.map((rel) => (
                    <Link
                      key={rel.id}
                      href={`/archives/${rel.archive.id}`}
                      className="block rounded-lg border border-slate-200 p-2.5 hover:border-[#C5A45B]"
                    >
                      <p className="font-semibold text-[#14243A]">{rel.archive.title}</p>
                      <p className="text-slate-500">{rel.archive.counterpartName} • {formatDateId(rel.archive.reportDate)}</p>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                  <Clock className="h-4 w-4 text-[#1D3557]" /> Timeline Aktivitas
                </h2>
              </CardHeader>
              <CardContent>
                <ol className="relative border-l border-slate-200 ml-2 space-y-4">
                  {activity.timeline?.map((ev) => (
                    <li key={ev.id} className="ml-4 text-xs">
                      <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 border-white bg-[#1D3557]" />
                      <p className="font-semibold text-[#14243A]">{ev.title}</p>
                      {ev.description && <p className="text-slate-600 mt-0.5">{ev.description}</p>}
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatDateTimeId(ev.createdAt)} {ev.actor ? `• ${ev.actor.fullName}` : ''}
                      </p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <FilePreviewModal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        bucket="activity-doc"
        fileId={previewDoc?.id || null}
        fileName={previewDoc?.originalName || ''}
        mimeType={previewDoc?.mimeType || ''}
      />
    </AppShell>
  );
}
