'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus, Search, Copy, Trash2, Eye, Pencil, FileSpreadsheet, FileText, CalendarDays } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState, Skeleton } from '@/components/ui/Primitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { ConfirmDialog } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { SortHeader } from '@/components/ui/SortHeader';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, downloadAuthorizedFile } from '@/lib/api';
import { fetchCachedMaster } from '@/lib/masterCache';
import { ACTIVITY_STATUS_META, EXECUTION_FORMAT_LABELS, SCOPE_LABELS } from '@/lib/constants';
import { Activity, ActivityType, Country, PaginationMeta } from '@/lib/types';
import { formatDateId } from '@/lib/utils';

function ActivitiesListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<Activity[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [types, setTypes] = useState<ActivityType[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [activityTypeId, setActivityTypeId] = useState('');
  const [countryId, setCountryId] = useState('');
  const [scope, setScope] = useState('');
  const [sortBy, setSortBy] = useState('startDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    Promise.all([
      fetchCachedMaster<{ data: ActivityType[] }>('/master/activity-types'),
      fetchCachedMaster<{ data: Country[] }>('/master/countries'),
    ]).then(([tRes, cRes]) => {
      setTypes(tRes.data);
      setCountries(cRes.data);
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
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(status ? { status } : {}),
        ...(activityTypeId ? { activityTypeId } : {}),
        ...(countryId ? { countryId } : {}),
        ...(scope ? { scope } : {}),
      });
      const res = await apiFetch<{ data: Activity[]; meta: PaginationMeta }>(`/activities?${params.toString()}`);
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, activityTypeId, countryId, scope, sortBy, sortOrder]);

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

  const handleDuplicate = async (id: string) => {
    try {
      const res = await apiFetch<{ data: Activity }>(`/activities/${id}/duplicate`, { method: 'POST' });
      showToast({ type: 'success', title: 'Berhasil Diduplikasi', message: 'Rencana kegiatan disalin sebagai Draft baru.' });
      router.push(`/activities/${res.data.id}`);
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menduplikasi.' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/activities/${deleteTarget.id}`, { method: 'DELETE' });
      showToast({ type: 'success', title: 'Dihapus', message: 'Kegiatan berhasil dihapus.' });
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menghapus.' });
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#14243A]">Daftar Rencana Kegiatan Kerja Sama</h1>
          <p className="text-xs text-slate-500">Pengelolaan perencanaan, jadwal, dokumen persiapan, dan personel kegiatan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadAuthorizedFile('/reports/all/export/excel', 'Rekap_Kegiatan.xlsx')}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-green-700" /> Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => downloadAuthorizedFile('/reports/all/export/pdf', 'Rekap_Kegiatan.pdf')}>
            <FileText className="h-3.5 w-3.5 text-red-700" /> Export PDF
          </Button>
          <Link href="/calendar">
            <Button variant="outline" size="sm"><CalendarDays className="h-3.5 w-3.5" /> Kalender</Button>
          </Link>
          {hasPermission('activity:create') && (
            <Link href="/activities/new">
              <Button size="sm"><Plus className="h-4 w-4" /> Tambah Kegiatan</Button>
            </Link>
          )}
        </div>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari nama, kota, venue..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <SearchableSelect
          value={activityTypeId}
          onChange={(v) => { setActivityTypeId(v); setPage(1); }}
          placeholder="Semua Jenis Kegiatan"
          searchPlaceholder="Cari jenis kegiatan..."
          options={[
            { value: '', label: 'Semua Jenis Kegiatan' },
            ...types.map((t) => ({ value: t.id, label: t.name })),
          ]}
        />
        <SearchableSelect
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          placeholder="Semua Status"
          searchPlaceholder="Cari status..."
          options={[
            { value: '', label: 'Semua Status' },
            ...Object.entries(ACTIVITY_STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
          ]}
        />
        <SearchableSelect
          value={scope}
          onChange={(v) => { setScope(v); setPage(1); }}
          placeholder="Semua Lingkup"
          searchPlaceholder="Cari lingkup..."
          options={[
            { value: '', label: 'Semua Lingkup' },
            ...Object.entries(SCOPE_LABELS).map(([k, v]) => ({ value: k, label: v })),
          ]}
        />
        <SearchableSelect
          value={countryId}
          onChange={(v) => { setCountryId(v); setPage(1); }}
          placeholder="Semua Negara"
          searchPlaceholder="Cari negara..."
          options={[
            { value: '', label: 'Semua Negara' },
            ...countries.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3"><SortHeader label="Nama Kegiatan" field="title" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                <th className="px-4 py-3"><SortHeader label="Waktu Pelaksanaan" field="startDate" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                <th className="px-4 py-3"><SortHeader label="Lokasi & Format" field="locationCity" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                <th className="px-4 py-3"><SortHeader label="Status" field="status" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                <th className="px-4 py-3 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">Memuat data kegiatan...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className="p-6"><EmptyState title="Tidak ada kegiatan ditemukan" /></td></tr>
              ) : (
                items.map((act) => (
                  <tr key={act.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link href={`/activities/${act.id}`} className="font-semibold text-[#14243A] hover:underline">
                        {act.title}
                      </Link>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: act.activityType.color }} />
                        <span className="text-[11px] text-slate-500">{act.customActivityType || act.activityType.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                      <p>{formatDateId(act.startDate)}</p>
                      {act.dateMode === 'DATE_RANGE' && <p className="text-[11px] text-slate-400">s.d. {formatDateId(act.endDate)}</p>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <p>{[act.locationCity, act.locationCountry?.name].filter(Boolean).join(', ') || '-'}</p>
                      <p className="text-[11px] text-slate-400">{EXECUTION_FORMAT_LABELS[act.executionFormat]}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={ACTIVITY_STATUS_META[act.status].badgeClass}>
                        {ACTIVITY_STATUS_META[act.status].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <Link href={`/activities/${act.id}`}>
                        <Button variant="ghost" size="sm" title="Detail"><Eye className="h-3.5 w-3.5" /></Button>
                      </Link>
                      {hasPermission('activity:update') && (
                        <Link href={`/activities/${act.id}/edit`}>
                          <Button variant="ghost" size="sm" title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                        </Link>
                      )}
                      {hasPermission('activity:duplicate') && (
                        <Button variant="ghost" size="sm" title="Duplikasi" onClick={() => handleDuplicate(act.id)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {hasPermission('activity:delete') && (
                        <Button variant="ghost" size="sm" title="Hapus" onClick={() => setDeleteTarget(act)}>
                          <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Rencana Kegiatan"
        description={`Yakin ingin menghapus kegiatan "${deleteTarget?.title}"?`}
        confirmText="Hapus"
      />
    </div>
  );
}

export default function ActivitiesListPage() {
  return (
    <AppShell>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ActivitiesListContent />
      </Suspense>
    </AppShell>
  );
}
