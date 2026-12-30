'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Badge, Card, CardContent, CardHeader } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { apiFetch } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/constants';
import { Personnel, RoleCode, UserProfile } from '@/lib/types';
import { formatDateTimeId } from '@/lib/utils';

interface RoleInfo {
  id: string;
  code: RoleCode;
  name: string;
  description: string;
  userCount: number;
  permissions: string[];
}

interface PermissionDef {
  id: string;
  code: string;
  module: string;
  description: string;
}

export default function UsersPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [personnelList, setPersonnelList] = useState<Personnel[]>([]);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [allPerms, setAllPerms] = useState<PermissionDef[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);

  const [form, setForm] = useState({
    personnelId: '',
    email: '',
    password: '',
    fullName: '',
    nip: '',
    rank: '',
    position: '',
    bidang: '',
    unit: '',
    phone: '',
    roleCode: 'STAF' as RoleCode,
    isActive: true,
  });

  const loadData = useCallback(async () => {
    const [uRes, rRes, pRes] = await Promise.all([
      apiFetch<{ success: boolean; data: UserProfile[] }>('/users'),
      apiFetch<{ success: boolean; data: { roles: RoleInfo[]; allPermissions: PermissionDef[] } }>('/users/roles/list'),
      apiFetch<{ success: boolean; data: Personnel[] }>('/master/personnel?activeOnly=true'),
    ]);
    setUsers(uRes.data);
    setRoles(rRes.data.roles);
    setAllPerms(rRes.data.allPermissions);
    setPersonnelList(pRes.data);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const usedPersonnelIds = new Set(
    users
      .filter((u) => u.id !== editing?.id && u.personnelId)
      .map((u) => u.personnelId as string)
  );

  const availablePersonnel = personnelList.filter((p) => !usedPersonnelIds.has(p.id));

  const applySelectedPersonnel = (personnelId: string) => {
    const p = personnelList.find((item) => item.id === personnelId);
    if (!p) {
      setForm((prev) => ({
        ...prev,
        personnelId: '',
        fullName: '',
        nip: '',
        rank: '',
        position: '',
        bidang: '',
        unit: '',
        phone: '',
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      personnelId: p.id,
      fullName: p.fullName,
      nip: p.nip || '',
      rank: p.rank || '',
      position: p.position || '',
      bidang: p.bidang || '',
      unit: p.unit || '',
      phone: p.phone || '',
      email: prev.email || p.email || '',
    }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      personnelId: '',
      email: '',
      password: '',
      fullName: '',
      nip: '',
      rank: '',
      position: '',
      bidang: '',
      unit: '',
      phone: '',
      roleCode: 'STAF',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setForm({
      personnelId: u.personnelId || '',
      email: u.email,
      password: '',
      fullName: u.fullName,
      nip: u.nip || '',
      rank: u.rank || '',
      position: u.position || '',
      bidang: u.bidang || '',
      unit: u.unit || '',
      phone: u.phone || '',
      roleCode: u.roleCode,
      isActive: u.isActive ?? true,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.personnelId) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'User wajib berasal dari Master Data Personel. Silakan pilih personel terlebih dahulu.',
      });
      return;
    }
    if (!form.email.trim()) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Email login tidak boleh kosong.' });
      return;
    }
    if (!editing && form.password.trim().length < 8) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Password wajib diisi minimal 8 karakter.',
      });
      return;
    }

    try {
      if (editing) {
        await apiFetch(`/users/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Akun pengguna diperbarui.' });
      } else {
        await apiFetch('/users', { method: 'POST', body: JSON.stringify(form) });
        showToast({ type: 'success', title: 'Berhasil', message: 'Pengguna baru dibuat dari data personel.' });
      }
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    }
  };

  const toggleRolePerm = async (role: RoleInfo, permCode: string) => {
    const has = role.permissions.includes(permCode);
    const updated = has ? role.permissions.filter((p) => p !== permCode) : [...role.permissions, permCode];
    try {
      await apiFetch(`/users/roles/${role.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissionCodes: updated }),
      });
      showToast({ type: 'success', title: 'Hak Akses Diperbarui', message: `Permission role ${role.code} disimpan.` });
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal memperbarui permission.' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Manajemen User & Role Permission (RBAC)</h1>
            <p className="text-xs text-slate-500">Akun pengguna berasal dari Master Personel beserta pengaturan role Admin, Staf, dan Kabid.</p>
          </div>
          {tab === 'users' && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah User
            </Button>
          )}
        </div>

        <div className="flex gap-2 border-b border-slate-200 overflow-x-auto whitespace-nowrap">
          <button
            onClick={() => setTab('users')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 ${tab === 'users' ? 'border-[#1D3557] text-[#14243A]' : 'border-transparent text-slate-500'}`}
          >
            Daftar Pengguna ({users.length})
          </button>
          <button
            onClick={() => setTab('roles')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 ${tab === 'roles' ? 'border-[#1D3557] text-[#14243A]' : 'border-transparent text-slate-500'}`}
          >
            Matriks Role & Permission
          </button>
        </div>

        {tab === 'users' ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Jabatan / Bidang / Satuan</th>
                    <th className="px-4 py-3 font-semibold">Login Terakhir</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{u.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <Badge className="bg-[#14243A] text-[#C5A45B] border-[#14243A]">{ROLE_LABELS[u.roleCode]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{u.position || '-'}</p>
                        <p className="text-[11px] text-slate-400">{[u.bidang, u.unit].filter(Boolean).join(' • ') || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDateTimeId(u.lastLoginAt)}</td>
                      <td className="px-4 py-3">
                        <Badge className={u.isActive ? 'bg-green-100 text-green-800 border-green-300' : 'bg-red-100 text-red-700 border-red-200'}>
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(u)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(u)}><Trash2 className="h-3.5 w-3.5 text-[#DC2626]" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
                <ShieldCheck className="h-4 w-4 text-[#C5A45B]" /> Pengaturan Permission per Role
              </h2>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Modul</th>
                    <th className="px-3 py-2 font-semibold">Kode Permission</th>
                    <th className="px-3 py-2 font-semibold">Deskripsi</th>
                    {roles.map((r) => (
                      <th key={r.id} className="px-3 py-2 text-center font-semibold">{r.code}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allPerms.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-medium text-slate-700">{p.module}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#1D3557]">{p.code}</td>
                      <td className="px-3 py-2 text-slate-600">{p.description}</td>
                      {roles.map((r) => (
                        <td key={r.id} className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={r.code === 'ADMIN' || r.permissions.includes(p.code)}
                            disabled={r.code === 'ADMIN'}
                            onChange={() => toggleRolePerm(r, p.code)}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Pengguna' : 'Tambah Pengguna dari Personel'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Personel (Wajib dari Master Personel) *</label>
            <SearchableSelect
              size="sm"
              value={form.personnelId}
              onChange={(v) => applySelectedPersonnel(v)}
              placeholder="-- Pilih Personel Aktif --"
              searchPlaceholder="Cari nama, pangkat, bidang..."
              options={[
                { value: '', label: '-- Pilih Personel Aktif --' },
                ...availablePersonnel.map((p) => ({
                  value: p.id,
                  label: `${p.rank ? `${p.rank} ` : ''}${p.fullName} — ${[p.bidang, p.unit].filter(Boolean).join(' / ') || 'Tanpa Satuan'}`,
                })),
              ]}
            />
          </div>

          {form.personnelId && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div><span className="text-slate-400">Nama:</span> <strong className="text-[#14243A]">{form.fullName}</strong></div>
              <div><span className="text-slate-400">NIP:</span> <strong>{form.nip || '-'}</strong></div>
              <div><span className="text-slate-400">Pangkat / Jabatan:</span> <strong>{[form.rank, form.position].filter(Boolean).join(' — ') || '-'}</strong></div>
              <div><span className="text-slate-400">Bidang / Satuan:</span> <strong>{[form.bidang, form.unit].filter(Boolean).join(' / ') || '-'}</strong></div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Login *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
              <SearchableSelect
                size="sm"
                value={form.roleCode}
                onChange={(v) => setForm({ ...form, roleCode: v as RoleCode })}
                placeholder="Pilih Role"
                searchPlaceholder="Cari role..."
                options={[
                  { value: 'ADMIN', label: 'Super Admin' },
                  { value: 'STAF', label: 'Staf Operasional' },
                  { value: 'KABID', label: 'Kepala Bidang' },
                ]}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editing ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password * (min. 8 karakter)'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing ? undefined : 8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Akun Aktif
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
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await apiFetch(`/users/${deleteTarget.id}`, { method: 'DELETE' });
            showToast({ type: 'success', title: 'Berhasil', message: 'User dinonaktifkan.' });
            setDeleteTarget(null);
            loadData();
          } catch (err: unknown) {
            showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menghapus user.' });
            setDeleteTarget(null);
          }
        }}
        title="Hapus Pengguna"
        description={`Yakin ingin menonaktifkan dan menghapus akun "${deleteTarget?.fullName}"?`}
      />
    </AppShell>
  );
}
