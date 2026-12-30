'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card } from '@/components/ui/Primitives';
import { Pagination } from '@/components/ui/Pagination';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { apiFetch } from '@/lib/api';
import { PaginationMeta } from '@/lib/types';
import { formatDateTimeId } from '@/lib/utils';

interface AuditRow {
  id: string;
  userEmail?: string | null;
  userRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  createdAt: string;
  user?: { fullName: string } | null;
}

export default function AuditLogsPage() {
  const [items, setItems] = useState<AuditRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: '25',
      ...(search ? { search } : {}),
      ...(action ? { action } : {}),
    });
    const res = await apiFetch<{ success: boolean; data: AuditRow[]; meta: PaginationMeta }>(
      `/audit-logs?${params.toString()}`
    );
    setItems(res.data);
    setMeta(res.meta);
  }, [page, search, action]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppShell>
      <div className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-[#14243A]">
            <ShieldAlert className="h-5 w-5 text-[#C5A45B]" /> Audit Log Sistem
          </h1>
          <p className="text-xs text-slate-500">Rekam jejak seluruh aktivitas create, update, delete, download, review, dan autentikasi.</p>
        </div>

        <Card className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari email, entitas, atau ID..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <SearchableSelect
            value={action}
            onChange={(v) => { setAction(v); setPage(1); }}
            placeholder="Semua Aksi"
            searchPlaceholder="Cari aksi..."
            className="sm:w-48"
            options={[
              { value: '', label: 'Semua Aksi' },
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'CREATE', label: 'CREATE' },
              { value: 'UPDATE', label: 'UPDATE' },
              { value: 'DELETE', label: 'DELETE' },
              { value: 'DOWNLOAD', label: 'DOWNLOAD' },
              { value: 'PREVIEW', label: 'PREVIEW' },
              { value: 'REVIEW', label: 'REVIEW' },
              { value: 'EXPORT', label: 'EXPORT' },
            ]}
          />
        </Card>

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Waktu</th>
                  <th className="px-4 py-3 font-semibold">Pengguna</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                  <th className="px-4 py-3 font-semibold">Entitas</th>
                  <th className="px-4 py-3 font-semibold">Detail</th>
                  <th className="px-4 py-3 font-semibold">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDateTimeId(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#14243A]">{row.user?.fullName || row.userEmail || 'Sistem'}</p>
                      <p className="text-[10px] text-slate-500">{row.userRole || '-'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className="bg-slate-100 text-slate-800 border-slate-300">{row.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.entity}</td>
                    <td className="px-4 py-3 text-[11px] text-slate-600 max-w-md truncate">
                      {row.details ? JSON.stringify(row.details) : row.entityId || '-'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{row.ipAddress || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
        </Card>
      </div>
    </AppShell>
  );
}
