'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Users, FileSpreadsheet, Download, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { FileUploadZone } from '@/components/ui/FileUploadZone';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, downloadAuthorizedFile } from '@/lib/api';
import { Personnel } from '@/lib/types';

interface BulkImportResult {
  totalRows: number;
  inserted: number;
  skipped: number;
  errors: Array<{ row: number; fullName: string; nip: string; reason: string }>;
}

export default function MasterPersonnelPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('master:write');

  const [items, setItems] = useState<Personnel[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Personnel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Personnel | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importing, setImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkImportResult | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    nip: '',
    rank: '',
    position: '',
    bidang: '',
    unit: '',
    isActive: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ success: boolean; data: Personnel[] }>(
        `/master/personnel?search=${encodeURIComponent(search)}`
      );
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ fullName: '', nip: '', rank: '', position: '', bidang: '', unit: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (p: Personnel) => {
    setEditing(p);
    setForm({
      fullName: p.fullName,
      nip: p.nip || '',
      rank: p.rank || '',
      position: p.position || '',
      bidang: p.bidang || '',
      unit: p.unit || '',
      isActive: p.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.fullName.trim() ||
      !form.nip.trim() ||
      !form.rank.trim() ||
      !form.position.trim() ||
      !form.bidang.trim() ||
      !form.unit.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom data personel wajib diisi dan tidak boleh kosong.',
      });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/master/personnel/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Data personel diperbarui.' });
      } else {
        await apiFetch('/master/personnel', { method: 'POST', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Personel baru ditambahkan.' });
      }
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/master/personnel/${deleteTarget.id}`, { method: 'DELETE' });
      showToast({ type: 'success', title: 'Dihapus', message: 'Data personel dihapus.' });
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menghapus.' });
    } finally {
      setDeleting(false);
    }
  };

  const openBulkModal = () => {
    setBulkFiles([]);
    setBulkResult(null);
    setBulkOpen(true);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      await downloadAuthorizedFile('/master/personnel/template', 'Template_Import_Personel.xlsx');
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Gagal Mengunduh',
        message: err instanceof Error ? err.message : 'Gagal mengunduh template Excel.',
      });
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleBulkImport = async () => {
    if (bulkFiles.length === 0) return;
    setImporting(true);
    setBulkResult(null);
    try {
      const fd = new FormData();
      fd.append('file', bulkFiles[0]);
      const res = await apiFetch<{ success: boolean; data: BulkImportResult }>('/master/personnel/bulk-import', {
        method: 'POST',
        body: fd,
      });
      setBulkResult(res.data);
      setBulkFiles([]);
      showToast({
        type: res.data.inserted > 0 ? 'success' : 'error',
        title: 'Proses Import Selesai',
        message: `${res.data.inserted} personel ditambahkan, ${res.data.skipped} baris dilewati.`,
      });
      if (res.data.inserted > 0) {
        loadData();
      }
    } catch (err: unknown) {
      showToast({
        type: 'error',
        title: 'Gagal Import',
        message: err instanceof Error ? err.message : 'Gagal mengimpor file Excel.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Master Data Personel</h1>
            <p className="text-xs text-slate-500">Daftar personel internal yang dapat ditugaskan pada kegiatan kerja sama maupun akun pengguna.</p>
          </div>
          {canWrite && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={openBulkModal}>
                <FileSpreadsheet className="h-4 w-4 text-green-700" /> Import Excel (Bulk)
              </Button>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> Tambah Personel
              </Button>
            </div>
          )}
        </div>

        <Card className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIP, pangkat, bidang, satuan/pus..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </Card>

        <Card>
          {loading ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">Memuat data...</div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Users className="h-8 w-8" />} title="Belum ada data personel" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                    <th className="px-4 py-3 font-semibold">NIP / NRP</th>
                    <th className="px-4 py-3 font-semibold">Pangkat & Jabatan</th>
                    <th className="px-4 py-3 font-semibold">Bidang</th>
                    <th className="px-4 py-3 font-semibold">Satuan / Pus</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    {canWrite && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{p.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{p.nip || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <p>{p.rank || '-'}</p>
                        <p className="text-[11px] text-slate-500">{p.position || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{p.bidang || '-'}</td>
                      <td className="px-4 py-3 text-slate-600">{p.unit || '-'}</td>
                      <td className="px-4 py-3">
                        <Badge className={p.isActive ? 'bg-green-100 text-green-800 border-green-300' : 'bg-slate-100 text-slate-600 border-slate-300'}>
                          {p.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(p)}><Trash2 className="h-3.5 w-3.5 text-[#DC2626]" /></Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Personel' : 'Tambah Personel'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIP / Identitas Internal *</label>
              <input required value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pangkat *</label>
              <input required value={form.rank} onChange={(e) => setForm({ ...form, rank: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan *</label>
            <input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Bidang *</label>
              <input required value={form.bidang} onChange={(e) => setForm({ ...form, bidang: e.target.value })} placeholder="Contoh: Bidang Kerja Sama Luar Negeri" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Satuan / Pus *</label>
              <input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="Contoh: Puskerma / Satintel" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Status Aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={saving}>Batal</Button>
            <Button type="submit" loading={saving} loadingText="Menyimpan...">Simpan</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Import Data Personel (Bulk Excel)"
        subtitle="Tambahkan banyak data personel sekaligus menggunakan file Excel (.xlsx)."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          {/* Panduan Pengisian */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-[#14243A] text-xs">Panduan Import Data Personel</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={downloadingTemplate}
                loadingText="Mengunduh..."
                onClick={handleDownloadTemplate}
              >
                <Download className="h-3.5 w-3.5 text-green-700" /> Download Template Excel (.xlsx)
              </Button>
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-slate-700 leading-relaxed">
              <li>
                Unduh file template resmi menggunakan tombol <strong>Download Template Excel (.xlsx)</strong> di atas (sudah berisi sheet <code>Data Personel</code> dan <code>Panduan Pengisian</code>).
              </li>
              <li>
                Isi data pada sheet <strong>Data Personel</strong> mulai dari baris ke-2 dan <strong>hapus baris contoh</strong> terlebih dahulu.
              </li>
              <li>
                Kolom wajib diisi: <strong>Nama Lengkap</strong>, <strong>NIP / NRP</strong> (unik &amp; format teks), <strong>Pangkat</strong>, <strong>Jabatan</strong>, <strong>Bidang</strong>, dan <strong>Satuan / Pus</strong>.
              </li>
              <li>
                Kolom <strong>Status Aktif</strong> bersifat opsional (isi <code>Aktif</code> atau <code>Nonaktif</code>; kosong = otomatis <code>Aktif</code>). Baris duplikat atau belum lengkap akan dilewati otomatis tanpa menggagalkan baris valid lainnya.
              </li>
            </ol>
          </div>

          {/* Upload File Zone */}
          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700">Unggah File Excel (.xlsx)</label>
            <FileUploadZone
              files={bulkFiles}
              onFilesChange={(next) => setBulkFiles(next.slice(-1))}
              accept=".xlsx"
              label="Pilih atau seret file Excel (.xlsx) ke sini"
              hint="Hanya mendukung format .xlsx sesuai template resmi."
            />
          </div>

          {/* Result Summary */}
          {bulkResult && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center gap-2 font-bold text-[#14243A]">
                {bulkResult.skipped === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                )}
                <span>Ringkasan Hasil Import</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-slate-200 bg-white p-2">
                  <p className="text-[11px] text-slate-500">Total Baris</p>
                  <p className="text-base font-bold text-[#14243A]">{bulkResult.totalRows}</p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                  <p className="text-[11px] text-emerald-700">Berhasil</p>
                  <p className="text-base font-bold text-emerald-800">{bulkResult.inserted}</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
                  <p className="text-[11px] text-amber-700">Dilewati</p>
                  <p className="text-base font-bold text-amber-800">{bulkResult.skipped}</p>
                </div>
              </div>

              {bulkResult.errors.length > 0 && (
                <div className="max-h-44 overflow-y-auto rounded-lg border border-red-200 bg-white">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-red-50 text-red-900 border-b border-red-200">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">Baris</th>
                        <th className="px-2.5 py-1.5 font-semibold">Nama / NIP</th>
                        <th className="px-2.5 py-1.5 font-semibold">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bulkResult.errors.map((err, idx) => (
                        <tr key={`${err.row}-${idx}`}>
                          <td className="px-2.5 py-1.5 font-mono font-semibold text-slate-700">{err.row}</td>
                          <td className="px-2.5 py-1.5">
                            <p className="font-medium text-[#14243A]">{err.fullName}</p>
                            <p className="text-[10px] text-slate-500">{err.nip}</p>
                          </td>
                          <td className="px-2.5 py-1.5 text-red-700">{err.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)} disabled={importing}>
              Tutup
            </Button>
            <Button
              type="button"
              disabled={bulkFiles.length === 0}
              loading={importing}
              loadingText="Mengimpor data..."
              onClick={handleBulkImport}
            >
              <Upload className="h-3.5 w-3.5" /> Mulai Import
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Personel"
        description={`Yakin ingin menghapus personel "${deleteTarget?.fullName}"?`}
        confirmText="Hapus"
        loading={deleting}
      />
    </AppShell>
  );
}
