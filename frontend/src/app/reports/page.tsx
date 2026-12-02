'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, FileBarChart2 } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Primitives';
import { apiFetch, downloadAuthorizedFile } from '@/lib/api';
import { ACTIVITY_STATUS_META } from '@/lib/constants';
import { ActivityType, Counterpart, Country } from '@/lib/types';

const REPORT_TABS = [
  { id: 'all', label: '1. Seluruh Kegiatan' },
  { id: 'by-type', label: '2. Berdasarkan Jenis' },
  { id: 'by-country', label: '3. Berdasarkan Negara' },
  { id: 'by-counterpart', label: '4. Berdasarkan Counterpart' },
  { id: 'by-month', label: '5. Per Bulan & Tahun' },
  { id: 'completed', label: '6. Telah Terlaksana' },
  { id: 'missing-report', label: '7. Belum Ada Laporan' },
  { id: 'by-personnel', label: '8. Personel Terlibat' },
  { id: 'archives', label: '9. Arsip Counterpart' },
];

export default function ReportsPage() {
  const [reportType, setReportType] = useState('all');
  const [dataset, setDataset] = useState<{ title: string; columns: string[]; rows: Array<Record<string, unknown>> }>({
    title: '',
    columns: [],
    rows: [],
  });
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [counterparts, setCounterparts] = useState<Counterpart[]>([]);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [year, setYear] = useState('');
  const [activityTypeId, setActivityTypeId] = useState('');
  const [countryId, setCountryId] = useState('');
  const [counterpartId, setCounterpartId] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    Promise.all([
      apiFetch<{ data: ActivityType[] }>('/master/activity-types'),
      apiFetch<{ data: Country[] }>('/master/countries'),
      apiFetch<{ data: Counterpart[] }>('/master/counterparts'),
    ]).then(([tRes, cRes, cpRes]) => {
      setTypes(tRes.data);
      setCountries(cRes.data);
      setCounterparts(cpRes.data);
    });
  }, []);

  const buildQuery = useCallback(() => {
    const p = new URLSearchParams();
    if (dateFrom) p.set('dateFrom', dateFrom);
    if (dateTo) p.set('dateTo', dateTo);
    if (year) p.set('year', year);
    if (activityTypeId) p.set('activityTypeId', activityTypeId);
    if (countryId) p.set('countryId', countryId);
    if (counterpartId) p.set('counterpartId', counterpartId);
    if (status) p.set('status', status);
    return p.toString();
  }, [dateFrom, dateTo, year, activityTypeId, countryId, counterpartId, status]);

  useEffect(() => {
    const q = buildQuery();
    apiFetch<{ data: typeof dataset }>(`/reports/${reportType}${q ? `?${q}` : ''}`).then((res) => {
      setDataset(res.data);
    });
  }, [reportType, buildQuery]);

  const queryStr = buildQuery();

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-[#14243A]">
              <FileBarChart2 className="h-5 w-5 text-[#C5A45B]" /> Laporan & Rekapitulasi Operasional
            </h1>
            <p className="text-xs text-slate-500">9 jenis laporan rekapitulasi terintegrasi dengan export Excel (.xlsx) dan PDF.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadAuthorizedFile(
                  `/reports/${reportType}/export/excel${queryStr ? `?${queryStr}` : ''}`,
                  `Rekap_${reportType}.xlsx`
                )
              }
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-green-700" /> Export Excel (.xlsx)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadAuthorizedFile(
                  `/reports/${reportType}/export/pdf${queryStr ? `?${queryStr}` : ''}`,
                  `Rekap_${reportType}.pdf`
                )
              }
            >
              <FileText className="h-3.5 w-3.5 text-red-700" /> Export PDF
            </Button>
          </div>
        </div>

        {/* Report Type Selector */}
        <div className="flex flex-wrap gap-1.5">
          {REPORT_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setReportType(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                reportType === t.id
                  ? 'bg-[#14243A] text-[#C5A45B] border-[#14243A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} title="Dari Tanggal" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} title="Sampai Tanggal" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
          <input type="number" placeholder="Tahun" value={year} onChange={(e) => setYear(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
          <select value={activityTypeId} onChange={(e) => setActivityTypeId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
            <option value="">Semua Jenis</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select value={countryId} onChange={(e) => setCountryId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
            <option value="">Semua Negara</option>
            {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={counterpartId} onChange={(e) => setCounterpartId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
            <option value="">Semua Counterpart</option>
            {counterparts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs">
            <option value="">Semua Status</option>
            {Object.entries(ACTIVITY_STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-sm font-bold text-[#14243A]">{dataset.title || 'Preview Laporan'}</h2>
            <span className="text-xs text-slate-500">{dataset.rows.length} baris data</span>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  {dataset.columns.map((col) => (
                    <th key={col} className="px-4 py-3 font-semibold">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.rows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, dataset.columns.length)} className="px-4 py-8 text-center text-slate-500">
                      Tidak ada data untuk filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  dataset.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="px-4 py-3 text-slate-700">{String(val ?? '-')}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
