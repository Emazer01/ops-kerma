'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Building2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Counterpart, Country } from '@/lib/types';

export default function MasterCounterpartsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('master:write');

  const [items, setItems] = useState<Counterpart[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Counterpart | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Counterpart | null>(null);

  const [form, setForm] = useState({
    name: '',
    countryId: '',
    institution: '',
    organization: '',
    counterpartType: 'Lembaga Pemerintah Luar Negeri',
    contactPerson: '',
    contactEmail: '',
    contactPhone: '',
    notes: '',
    isActive: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cpRes, cRes] = await Promise.all([
        apiFetch<{ success: boolean; data: Counterpart[] }>(`/master/counterparts?search=${encodeURIComponent(search)}`),
        apiFetch<{ success: boolean; data: Country[] }>('/master/countries'),
      ]);
      setItems(cpRes.data);
      setCountries(cRes.data);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      countryId: countries[0]?.id || '',
      institution: '',
      organization: '',
      counterpartType: 'Lembaga Pemerintah Luar Negeri',
      contactPerson: '',
      contactEmail: '',
      contactPhone: '',
      notes: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cp: Counterpart) => {
    setEditing(cp);
    setForm({
      name: cp.name,
      countryId: cp.countryId,
      institution: cp.institution || '',
      organization: cp.organization || '',
      counterpartType: cp.counterpartType || '',
      contactPerson: cp.contactPerson || '',
      contactEmail: cp.contactEmail || '',
      contactPhone: cp.contactPhone || '',
      notes: cp.notes || '',
      isActive: cp.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.name.trim() ||
      !form.countryId ||
      !form.counterpartType.trim() ||
      !form.institution.trim() ||
      !form.organization.trim() ||
      !form.contactPerson.trim() ||
      !form.contactEmail.trim() ||
      !form.contactPhone.trim() ||
      !form.notes.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom data counterpart wajib diisi dan tidak boleh kosong.',
      });
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/master/counterparts/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Data counterpart diperbarui.' });
      } else {
        await apiFetch('/master/counterparts', { method: 'POST', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Counterpart baru ditambahkan.' });
      }
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/master/counterparts/${deleteTarget.id}`, { method: 'DELETE' });
    showToast({ type: 'success', title: 'Dihapus', message: 'Counterpart berhasil dihapus.' });
    setDeleteTarget(null);
    loadData();
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Master Data Counterpart</h1>
            <p className="text-xs text-slate-500">Mitra kerja sama dalam negeri, instansi asing, dan organisasi internasional.</p>
          </div>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah Counterpart
            </Button>
          )}
        </div>

        <Card className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama counterpart, instansi..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </Card>

        <Card>
          {loading ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">Memuat data...</div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<Building2 className="h-8 w-8" />} title="Belum ada counterpart" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Counterpart</th>
                    <th className="px-4 py-3 font-semibold">Negara</th>
                    <th className="px-4 py-3 font-semibold">Instansi / Organisasi</th>
                    <th className="px-4 py-3 font-semibold">Jenis</th>
                    <th className="px-4 py-3 font-semibold">Contact Person</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    {canWrite && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((cp) => (
                    <tr key={cp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{cp.name}</td>
                      <td className="px-4 py-3 text-slate-700">{cp.country.name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{cp.institution || '-'}</p>
                        <p className="text-[11px] text-slate-400">{cp.organization || ''}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{cp.counterpartType || '-'}</td>
                      <td className="px-4 py-3 text-slate-600">{cp.contactPerson || '-'}</td>
                      <td className="px-4 py-3">
                        <Badge className={cp.isActive ? 'bg-green-100 text-green-800 border-green-300' : 'bg-slate-100 text-slate-600 border-slate-300'}>
                          {cp.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right space-x-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(cp)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(cp)}><Trash2 className="h-3.5 w-3.5 text-[#DC2626]" /></Button>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Counterpart' : 'Tambah Counterpart'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Counterpart *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Negara *</label>
              <select required value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">-- Pilih Negara --</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.iso2})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Counterpart *</label>
              <input required value={form.counterpartType} onChange={(e) => setForm({ ...form, counterpartType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instansi *</label>
              <input required value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organisasi *</label>
              <input required value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person *</label>
              <input required value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input required type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon *</label>
              <input required value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan *</label>
            <textarea required rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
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
        title="Hapus Counterpart"
        description={`Yakin ingin menghapus counterpart "${deleteTarget?.name}"?`}
        confirmText="Hapus"
      />
    </AppShell>
  );
}
