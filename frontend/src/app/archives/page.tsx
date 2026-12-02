'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Archive as ArchiveIcon, Eye, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { ConfirmDialog, Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { SortHeader } from '@/components/ui/SortHeader';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { ARCHIVE_CATEGORY_LABELS } from '@/lib/constants';
import { ArchiveCategory, Counterpart, CounterpartArchive, Country, PaginationMeta } from '@/lib/types';
import { formatDateId } from '@/lib/utils';

export default function ArchivesListPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<CounterpartArchive[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [countries, setCountries] = useState<Country[]>([]);
  const [counterparts, setCounterparts] = useState<Counterpart[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [countryId, setCountryId] = useState('');
  const [counterpartId, setCounterpartId] = useState('');
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');
  const [sortBy, setSortBy] = useState('reportDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CounterpartArchive | null>(null);
  const [form, setForm] = useState({
    title: '',
    counterpartId: '',
    counterpartName: '',
    countryId: '',
    institution: '',
    category: 'LAPORAN_INFORMASI_COUNTERPART' as ArchiveCategory,
    reportDate: new Date().toISOString().split('T')[0],
    relatedActivityDate: '',
    informationSource: '',
    summary: '',
    tagsInput: '',
    notes: '',
  });

  useEffect(() => {
    Promise.all([
      apiFetch<{ data: Country[] }>('/master/countries'),
      apiFetch<{ data: Counterpart[] }>('/master/counterparts'),
    ]).then(([cRes, cpRes]) => {
      setCountries(cRes.data);
      setCounterparts(cpRes.data);
    });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '15',
        sortBy,
        sortOrder,
        ...(search ? { search } : {}),
        ...(countryId ? { countryId } : {}),
        ...(counterpartId ? { counterpartId } : {}),
        ...(category ? { category } : {}),
        ...(year ? { year } : {}),
      });
      const res = await apiFetch<{ data: CounterpartArchive[]; meta: PaginationMeta }>(`/archives?${params.toString()}`);
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, search, countryId, counterpartId, category, year, sortBy, sortOrder]);

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectMasterCp = (cpId: string) => {
    const found = counterparts.find((c) => c.id === cpId);
    setForm((prev) => ({
      ...prev,
      counterpartId: cpId,
      counterpartName: found ? found.name : prev.counterpartName,
      countryId: found ? found.countryId : prev.countryId,
      institution: found?.institution || prev.institution,
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.title.trim() ||
      !form.counterpartName.trim() ||
      !form.countryId ||
      !form.institution.trim() ||
      !form.reportDate ||
      !form.relatedActivityDate ||
      !form.informationSource.trim() ||
      !form.summary.trim() ||
      !form.tagsInput.trim() ||
      !form.notes.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom formulir arsip wajib diisi dan tidak boleh kosong.',
      });
      return;
    }
    try {
      const tags = form.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await apiFetch('/archives', {
        method: 'POST',
        body: JSON.stringify({
          title: form.title,
          counterpartId: form.counterpartId || null,
          counterpartName: form.counterpartName,
          countryId: form.countryId,
          institution: form.institution || null,
          category: form.category,
          reportDate: form.reportDate,
          relatedActivityDate: form.relatedActivityDate || null,
          informationSource: form.informationSource || null,
          summary: form.summary || null,
          tags,
          notes: form.notes || null,
        }),
      });
      showToast({ type: 'success', title: 'Berhasil', message: 'Arsip laporan informasi counterpart ditambahkan.' });
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal membuat arsip.' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Arsip Laporan Informasi Counterpart</h1>
            <p className="text-xs text-slate-500">Repository terpusat laporan informasi counterpart yang dapat dihubungkan dengan kegiatan.</p>
          </div>
          {hasPermission('archive:create') && (
            <Button
              size="sm"
              onClick={() => {
                setForm({
                  title: '',
                  counterpartId: counterparts[0]?.id || '',
                  counterpartName: counterparts[0]?.name || '',
                  countryId: counterparts[0]?.countryId || countries[0]?.id || '',
                  institution: counterparts[0]?.institution || '',
                  category: 'LAPORAN_INFORMASI_COUNTERPART',
                  reportDate: new Date().toISOString().split('T')[0],
                  relatedActivityDate: '',
                  informationSource: '',
                  summary: '',
                  tagsInput: '',
                  notes: '',
                });
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Arsip Laporan
            </Button>
          )}
        </div>

        <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari judul, ringkasan, tag..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select value={countryId} onChange={(e) => { setCountryId(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
            <option value="">Semua Negara</option>
            {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={counterpartId} onChange={(e) => { setCounterpartId(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
            <option value="">Semua Counterpart</option>
            {counterparts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-xs">
            <option value="">Semua Kategori Arsip</option>
            {Object.entries(ARCHIVE_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input
            type="number"
            placeholder="Tahun (mis. 2026)"
            value={year}
            onChange={(e) => { setYear(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </Card>

        <Card>
          {loading ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">Memuat arsip...</div>
          ) : items.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={<ArchiveIcon className="h-8 w-8" />} title="Belum ada arsip laporan counterpart" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3"><SortHeader label="Judul Laporan" field="title" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                    <th className="px-4 py-3"><SortHeader label="Counterpart & Negara" field="counterpartName" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                    <th className="px-4 py-3"><SortHeader label="Kategori" field="category" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                    <th className="px-4 py-3"><SortHeader label="Tanggal Laporan" field="reportDate" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                    <th className="px-4 py-3 font-semibold">Lampiran / Relasi</th>
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((arch) => (
                    <tr key={arch.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link href={`/archives/${arch.id}`} className="font-semibold text-[#14243A] hover:underline">
                          {arch.title}
                        </Link>
                        {arch.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {arch.tags.slice(0, 4).map((t) => (
                              <span key={t} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">#{t}</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{arch.counterpartName}</p>
                        <p className="text-[11px] text-slate-500">{arch.country.name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className="bg-blue-50 text-blue-800 border-blue-200 whitespace-nowrap">
                          {ARCHIVE_CATEGORY_LABELS[arch.category]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDateId(arch.reportDate)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {arch._count?.documents || 0} berkas • {arch._count?.activityRelations || 0} kegiatan
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <Link href={`/archives/${arch.id}`}>
                          <Button variant="outline" size="sm"><Eye className="h-3.5 w-3.5" /> Detail</Button>
                        </Link>
                        {hasPermission('archive:delete') && (
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(arch)}>
                            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Arsip Laporan Informasi Counterpart" maxWidth="max-w-3xl">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Judul Laporan *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pilih dari Master Counterpart (Opsional)</label>
              <select value={form.counterpartId} onChange={(e) => handleSelectMasterCp(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">-- Input Manual --</option>
                {counterparts.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.country.name})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nama Counterpart *</label>
              <input required value={form.counterpartName} onChange={(e) => setForm({ ...form, counterpartName: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Negara *</label>
              <select required value={form.countryId} onChange={(e) => setForm({ ...form, countryId: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kategori Arsip *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ArchiveCategory })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {Object.entries(ARCHIVE_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Instansi / Organisasi *</label>
              <input required value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Laporan *</label>
              <input type="date" required value={form.reportDate} onChange={(e) => setForm({ ...form, reportDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Kegiatan Terkait *</label>
              <input type="date" required value={form.relatedActivityDate} onChange={(e) => setForm({ ...form, relatedActivityDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sumber Informasi *</label>
              <input required value={form.informationSource} onChange={(e) => setForm({ ...form, informationSource: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ringkasan / Deskripsi *</label>
            <textarea required rows={3} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kata Kunci / Tags (pisahkan koma) *</label>
              <input required value={form.tagsInput} onChange={(e) => setForm({ ...form, tagsInput: e.target.value })} placeholder="siber, asean, threat-intel" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Catatan *</label>
              <input required value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan & Lanjutkan Upload Berkas</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await apiFetch(`/archives/${deleteTarget.id}`, { method: 'DELETE' });
          showToast({ type: 'success', title: 'Dihapus', message: 'Arsip laporan dihapus.' });
          setDeleteTarget(null);
          loadData();
        }}
        title="Hapus Arsip Counterpart"
        description={`Yakin ingin menghapus arsip "${deleteTarget?.title}"?`}
      />
    </AppShell>
  );
}
