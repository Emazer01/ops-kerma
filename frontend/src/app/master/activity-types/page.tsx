'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Tag } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { ActivityType } from '@/lib/types';

export default function MasterActivityTypesPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('master:write');

  const [items, setItems] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityType | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    color: '#1D3557',
    isOther: false,
    isActive: true,
    sortOrder: 10,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ success: boolean; data: ActivityType[] }>('/master/activity-types');
      setItems(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', color: '#1D3557', isOther: false, isActive: true, sortOrder: items.length + 1 });
    setModalOpen(true);
  };

  const openEdit = (item: ActivityType) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description || '',
      color: item.color,
      isOther: item.isOther,
      isActive: item.isActive,
      sortOrder: item.sortOrder,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.description.trim()) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Nama kategori dan deskripsi tidak boleh kosong.',
      });
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/master/activity-types/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        showToast({ type: 'success', title: 'Berhasil', message: 'Jenis kegiatan diperbarui.' });
      } else {
        await apiFetch('/master/activity-types', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast({ type: 'success', title: 'Berhasil', message: 'Jenis kegiatan baru ditambahkan.' });
      }
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Terjadi kesalahan.' });
    }
  };

  const toggleActive = async (item: ActivityType) => {
    try {
      await apiFetch(`/master/activity-types/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal ubah status.' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/master/activity-types/${deleteTarget.id}`, { method: 'DELETE' });
      showToast({ type: 'success', title: 'Dihapus', message: 'Jenis kegiatan berhasil dihapus.' });
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Tidak Dapat Menghapus', message: err instanceof Error ? err.message : 'Kategori sedang digunakan.' });
      setDeleteTarget(null);
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Master Jenis Kegiatan</h1>
            <p className="text-xs text-slate-500">Kelola kategori kegiatan kerja sama dan warna penanda pada kalender.</p>
          </div>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah Jenis Kegiatan
            </Button>
          )}
        </div>

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Warna</th>
                  <th className="px-4 py-3 font-semibold">Nama Jenis Kegiatan</th>
                  <th className="px-4 py-3 font-semibold">Deskripsi</th>
                  <th className="px-4 py-3 font-semibold">Digunakan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {canWrite && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">Memuat data...</td></tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6">
                      <EmptyState icon={<Tag className="h-8 w-8" />} title="Belum ada jenis kegiatan" />
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className="inline-block h-5 w-8 rounded border border-slate-200" style={{ backgroundColor: item.color }} />
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#14243A]">
                        {item.name}
                        {item.isOther && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">Input Manual</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-md">{item.description || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">{item._count?.activities || 0} kegiatan</td>
                      <td className="px-4 py-3">
                        <button type="button" disabled={!canWrite} onClick={() => toggleActive(item)}>
                          <Badge className={item.isActive ? 'bg-green-100 text-green-800 border-green-300' : 'bg-slate-100 text-slate-600 border-slate-300'}>
                            {item.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        </button>
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)}>
                            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Jenis Kegiatan' : 'Tambah Jenis Kegiatan'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kategori *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi *</label>
            <textarea
              required
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Warna Kalender</label>
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="h-10 w-full rounded-lg border border-slate-300 p-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Urutan</label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={form.isOther} onChange={(e) => setForm({ ...form, isOther: e.target.checked })} />
              Izinkan Input Nama Manual (Lain-lain)
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
              Aktif
            </label>
          </div>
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
        title="Hapus Jenis Kegiatan"
        description={`Yakin ingin menghapus "${deleteTarget?.name}"? Kategori yang sudah digunakan kegiatan tidak dapat dihapus.`}
        confirmText="Hapus"
      />
    </AppShell>
  );
}
