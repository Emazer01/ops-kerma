'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Personnel } from '@/lib/types';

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

  const [form, setForm] = useState({
    fullName: '',
    nip: '',
    rank: '',
    position: '',
    bidang: '',
    unit: '',
    email: '',
    phone: '',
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
    setForm({ fullName: '', nip: '', rank: '', position: '', bidang: '', unit: '', email: '', phone: '', isActive: true });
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
      email: p.email || '',
      phone: p.phone || '',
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
      !form.unit.trim() ||
      !form.email.trim() ||
      !form.phone.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom data personel wajib diisi dan tidak boleh kosong.',
      });
      return;
    }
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
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/master/personnel/${deleteTarget.id}`, { method: 'DELETE' });
      showToast({ type: 'success', title: 'Dihapus', message: 'Data personel dihapus.' });
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menghapus.' });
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
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah Personel
            </Button>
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
                    <th className="px-4 py-3 font-semibold">Kontak</th>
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
                      <td className="px-4 py-3 text-slate-600">
                        <p>{p.email || '-'}</p>
                        <p className="text-[11px] text-slate-500">{p.phone || '-'}</p>
                      </td>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Telepon *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Status Aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Personel"
        description={`Yakin ingin menghapus personel "${deleteTarget?.fullName}"?`}
        confirmText="Hapus"
      />
    </AppShell>
  );
}
