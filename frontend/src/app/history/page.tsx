'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Eye, History as HistoryIcon } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Badge, Card, EmptyState } from '@/components/ui/Primitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Pagination } from '@/components/ui/Pagination';
import { SortHeader } from '@/components/ui/SortHeader';
import { apiFetch } from '@/lib/api';
import { fetchCachedMaster } from '@/lib/masterCache';
import { ACTIVITY_STATUS_META, REPORT_STATUS_META } from '@/lib/constants';
import { Activity, ActivityType, Country, PaginationMeta, ReportStatus } from '@/lib/types';
import { formatDateId } from '@/lib/utils';

export default function HistoryListPage() {
  const [items, setItems] = useState<Activity[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);

  const [search, setSearch] = useState('');
  const [reportStatus, setReportStatus] = useState('');
  const [activityTypeId, setActivityTypeId] = useState('');
  const [countryId, setCountryId] = useState('');
  const [sortBy, setSortBy] = useState('endDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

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
        ...(search ? { search } : {}),
        ...(reportStatus ? { reportStatus } : {}),
        ...(activityTypeId ? { activityTypeId } : {}),
        ...(countryId ? { countryId } : {}),
      });
      const res = await apiFetch<{ data: Activity[]; meta: PaginationMeta }>(`/history?${params.toString()}`);
      setItems(res.data);
      setMeta(res.meta);
    } finally {
      setLoading(false);
    }
  }, [page, search, reportStatus, activityTypeId, countryId, sortBy, sortOrder]);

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

  return (
    <AppShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-bold text-[#14243A]">History & Hasil Pelaksanaan Kegiatan</h1>
          <p className="text-xs text-slate-500">
            Pengelolaan hasil kegiatan On Going & Completed, laporan pelaksanaan, dokumentasi foto, serta review Kabid.
          </p>
        </div>

        <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari kegiatan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <SearchableSelect
            value={reportStatus}
            onChange={(v) => { setReportStatus(v); setPage(1); }}
            placeholder="Semua Status Laporan"
            searchPlaceholder="Cari status laporan..."
            options={[
              { value: '', label: 'Semua Status Laporan' },
              ...Object.entries(REPORT_STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
            ]}
          />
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
                  <th className="px-4 py-3"><SortHeader label="Nama & Jenis Kegiatan" field="title" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                  <th className="px-4 py-3"><SortHeader label="Tanggal" field="startDate" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                  <th className="px-4 py-3 font-semibold">Tempat / Negara</th>
                  <th className="px-4 py-3"><SortHeader label="Status Kegiatan" field="status" activeField={sortBy} sortOrder={sortOrder} onSort={handleSort} /></th>
                  <th className="px-4 py-3 font-semibold">Status Pelaporan</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">Memuat history...</td></tr>
                ) : items.length === 0 ? (
                  <tr><td colSpan={6} className="p-6"><EmptyState icon={<HistoryIcon className="h-8 w-8" />} title="Belum ada kegiatan yang berlangsung atau selesai" /></td></tr>
                ) : (
                  items.map((act) => {
                    const repStatus: ReportStatus = act.report?.reportStatus || 'BELUM_DILAPORKAN';
                    return (
                      <tr key={act.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link href={`/history/${act.id}`} className="font-semibold text-[#14243A] hover:underline">
                            {act.title}
                          </Link>
                          <p className="text-[11px] text-slate-500">{act.customActivityType || act.activityType.name}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">{formatDateId(act.startDate)}</td>
                        <td className="px-4 py-3 text-slate-600">{[act.locationCity, act.locationCountry?.name].filter(Boolean).join(', ') || '-'}</td>
                        <td className="px-4 py-3">
                          <Badge className={ACTIVITY_STATUS_META[act.status].badgeClass}>{ACTIVITY_STATUS_META[act.status].label}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={REPORT_STATUS_META[repStatus].badgeClass}>{REPORT_STATUS_META[repStatus].label}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/history/${act.id}`}>
                            <Button variant="outline" size="sm">
                              <Eye className="h-3.5 w-3.5" /> Detail & Laporan
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </Card>
      </div>
    </AppShell>
  );
}
