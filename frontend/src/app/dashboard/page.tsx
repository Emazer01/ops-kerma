'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity as ActivityIcon,
  CalendarClock,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileWarning,
  XCircle,
  ArrowRight,
  MapPin,
  Users,
  Globe,
  ChevronRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, CardContent, CardHeader, Skeleton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { ACTIVITY_STATUS_META } from '@/lib/constants';
import { Activity } from '@/lib/types';
import { formatDateId } from '@/lib/utils';

interface DashboardData {
  kpis: {
    totalPlanned: number;
    thisMonth: number;
    upcoming: number;
    ongoing: number;
    completed: number;
    postponedOrCancelled: number;
    incompleteReports: number;
  };
  charts: {
    byMonth: Array<{ month: string; jumlah: number }>;
    byType: Array<{ name: string; color: string; count: number }>;
    byLocationScope: Array<{ name: string; value: number }>;
    byScope: Array<{ name: string; value: number }>;
    byStatus: Array<{ status: string; value: number }>;
    byCountry: Array<{ country: string; count: number }>;
  };
  upcomingActivities: Activity[];
  recentActivities: Activity[];
  attentionRequired: {
    missingPrepDocs: Array<{ id: string; title: string; startDate: string; status: string }>;
    approachingSoon: Array<{ id: string; title: string; startDate: string; status: string }>;
    missingReport: Array<{ id: string; title: string; endDate: string; reportStatus: string }>;
    missingDocumentation: Array<{ id: string; title: string; endDate: string }>;
    needsFollowUp: Array<{ id: string; title: string; reportStatus?: string; followUp?: string }>;
  };
}

const CHART_COLORS = ['#1D3557', '#C5A45B', '#16A34A', '#D97706', '#64748B', '#DC2626', '#0284C7'];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ success: boolean; data: DashboardData }>('/dashboard')
      .then((res) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const kpiCards = data
    ? [
        { label: 'Total Rencana Kegiatan', value: data.kpis.totalPlanned, icon: ActivityIcon, color: 'border-l-[#1D3557] text-[#1D3557]', href: '/activities' },
        { label: 'Kegiatan Bulan Ini', value: data.kpis.thisMonth, icon: CalendarClock, color: 'border-l-[#C5A45B] text-[#A3843E]', href: '/calendar' },
        { label: 'Kegiatan Mendatang', value: data.kpis.upcoming, icon: Clock, color: 'border-l-blue-600 text-blue-700', href: '/activities?status=PLANNED' },
        { label: 'Sedang Berlangsung', value: data.kpis.ongoing, icon: ActivityIcon, color: 'border-l-[#D97706] text-[#D97706]', href: '/activities?status=ON_GOING' },
        { label: 'Telah Terlaksana', value: data.kpis.completed, icon: CheckCircle2, color: 'border-l-[#16A34A] text-[#16A34A]', href: '/activities?status=COMPLETED' },
        { label: 'Ditunda / Dibatalkan', value: data.kpis.postponedOrCancelled, icon: XCircle, color: 'border-l-[#DC2626] text-[#DC2626]', href: '/activities?status=POSTPONED' },
        { label: 'Laporan Belum Lengkap', value: data.kpis.incompleteReports, icon: FileWarning, color: 'border-l-amber-600 text-amber-700', href: '/history' },
      ]
    : [];

  const totalAttentionCount = data
    ? data.attentionRequired.approachingSoon.length +
      data.attentionRequired.missingPrepDocs.length +
      data.attentionRequired.missingReport.length +
      data.attentionRequired.missingDocumentation.length +
      data.attentionRequired.needsFollowUp.length
    : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Page Header Banner */}
        <div className="rounded-xl bg-kerma-hero px-5 py-4 text-white shadow-sm border border-[#1D3557] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/icon-dark.png"
              alt="Logo Operasional Kerma"
              className="hidden sm:block h-12 w-12 rounded-xl border border-[#C5A45B]/50 shadow"
            />
            <div className="kerma-accent-bar">
              <h1 className="text-lg sm:text-xl font-bold tracking-wide text-white">
                DASHBOARD <span className="text-kerma-gold">OPERASIONAL KERMA</span>
              </h1>
              <p className="text-xs text-slate-300">
                Pusat pemantauan rencana, pelaksanaan, pelaporan, dan tindak lanjut kegiatan kerja sama.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/calendar"
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 transition"
            >
              Lihat Kalender
            </Link>
            <Link
              href="/activities/new"
              className="rounded-lg bg-[#C5A45B] px-3.5 py-2 text-xs font-bold text-[#14243A] hover:bg-[#b89549] transition shadow-sm"
            >
              + Rencana Kegiatan Baru
            </Link>
          </div>
        </div>

        {/* A.1 KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            {kpiCards.map((k) => {
              const Icon = k.icon;
              return (
                <Link key={k.label} href={k.href} className="block group">
                  <Card className={`border-l-4 ${k.color.split(' ')[0]} transition group-hover:shadow-md group-hover:border-slate-300`}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-500 leading-tight">{k.label}</span>
                        <Icon className={`h-4 w-4 shrink-0 ${k.color.split(' ')[1]}`} />
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[#14243A]">{k.value}</p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}

        {/* A.5 Attention Required Highlight (Top Priority) */}
        {data && (
          <Card className="border-2 border-amber-300 bg-amber-50/30 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between bg-amber-100/70 border-b border-amber-200 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                Perlu Perhatian (Attention Required)
              </h2>
              <Badge className="bg-[#D97706] text-white border-[#D97706]">
                {totalAttentionCount} Item Perlu Tindakan
              </Badge>
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 text-xs">
                {/* 1. Mendekati Tanggal Pelaksanaan */}
                <div className="rounded-lg border border-blue-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-blue-950">Mendekati Pelaksanaan</span>
                    <Badge className="bg-blue-100 text-blue-800 border-blue-200">
                      {data.attentionRequired.approachingSoon.length}
                    </Badge>
                  </div>
                  {data.attentionRequired.approachingSoon.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.attentionRequired.approachingSoon.slice(0, 3).map((a) => (
                        <Link
                          key={a.id}
                          href={`/activities/${a.id}`}
                          className="group flex items-start justify-between gap-1.5 rounded bg-blue-50 px-2.5 py-1.5 text-blue-900 hover:bg-blue-100 transition"
                        >
                          <div className="min-w-0">
                            <p className="font-medium line-clamp-2 group-hover:underline">{a.title}</p>
                            <p className="text-[10px] text-blue-700 mt-0.5">{formatDateId(a.startDate)}</p>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-blue-600 opacity-70 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Belum Lengkap Dokumen Persiapan */}
                <div className="rounded-lg border border-amber-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-950">Persiapan Belum Lengkap</span>
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                      {data.attentionRequired.missingPrepDocs.length}
                    </Badge>
                  </div>
                  {data.attentionRequired.missingPrepDocs.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.attentionRequired.missingPrepDocs.slice(0, 3).map((a) => (
                        <Link
                          key={a.id}
                          href={`/activities/${a.id}`}
                          className="group flex items-start justify-between gap-1.5 rounded bg-amber-50 px-2.5 py-1.5 text-amber-900 hover:bg-amber-100 transition"
                        >
                          <div className="min-w-0">
                            <p className="font-medium line-clamp-2 group-hover:underline">{a.title}</p>
                            <p className="text-[10px] text-amber-700 mt-0.5">
                              {ACTIVITY_STATUS_META[a.status as keyof typeof ACTIVITY_STATUS_META]?.label || a.status}
                            </p>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700 opacity-70 group-hover:opacity-100" />
                        </Link>
                      ))}
                      {data.attentionRequired.missingPrepDocs.length > 3 && (
                        <Link
                          href="/activities"
                          className="block text-center text-[10px] font-semibold text-amber-800 hover:underline pt-0.5"
                        >
                          +{data.attentionRequired.missingPrepDocs.length - 3} kegiatan lainnya
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Belum Memiliki Laporan Hasil */}
                <div className="rounded-lg border border-red-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-red-950">Belum Ada Laporan</span>
                    <Badge className="bg-red-100 text-red-800 border-red-200">
                      {data.attentionRequired.missingReport.length}
                    </Badge>
                  </div>
                  {data.attentionRequired.missingReport.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.attentionRequired.missingReport.slice(0, 3).map((a) => (
                        <Link
                          key={a.id}
                          href={`/activities/${a.id}`}
                          className="group flex items-start justify-between gap-1.5 rounded bg-red-50 px-2.5 py-1.5 text-red-900 hover:bg-red-100 transition"
                        >
                          <p className="font-medium line-clamp-2 group-hover:underline">{a.title}</p>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-700 opacity-70 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Belum Memiliki Dokumentasi Foto */}
                <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Tanpa Dokumentasi Foto</span>
                    <Badge className="bg-slate-100 text-slate-700 border-slate-300">
                      {data.attentionRequired.missingDocumentation.length}
                    </Badge>
                  </div>
                  {data.attentionRequired.missingDocumentation.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.attentionRequired.missingDocumentation.slice(0, 3).map((a) => (
                        <Link
                          key={a.id}
                          href={`/activities/${a.id}`}
                          className="group flex items-start justify-between gap-1.5 rounded bg-slate-100 px-2.5 py-1.5 text-slate-800 hover:bg-slate-200 transition"
                        >
                          <p className="font-medium line-clamp-2 group-hover:underline">{a.title}</p>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-600 opacity-70 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                {/* 5. Perlu Tindak Lanjut / Review */}
                <div className="rounded-lg border border-[#C5A45B]/60 bg-white p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#14243A]">Tindak Lanjut / Review</span>
                    <Badge className="bg-[#C5A45B]/20 text-[#14243A] border-[#C5A45B]/50">
                      {data.attentionRequired.needsFollowUp.length}
                    </Badge>
                  </div>
                  {data.attentionRequired.needsFollowUp.length === 0 ? (
                    <p className="text-[11px] text-slate-400">Tidak ada</p>
                  ) : (
                    <div className="space-y-1.5">
                      {data.attentionRequired.needsFollowUp.slice(0, 3).map((a) => (
                        <Link
                          key={a.id}
                          href={`/activities/${a.id}`}
                          className="group flex items-start justify-between gap-1.5 rounded bg-amber-50 px-2.5 py-1.5 text-amber-900 hover:bg-amber-100 transition"
                        >
                          <div className="min-w-0">
                            <p className="font-medium line-clamp-2 group-hover:underline">{a.title}</p>
                            <p className="text-[10px] text-amber-700 mt-0.5">{a.reportStatus}</p>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700 opacity-70 group-hover:opacity-100" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* A.2 Activity Overview Charts (12-col balanced grid) */}
        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Kegiatan Per Bulan (Tahun Berjalan)</h2>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.byMonth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="jumlah" name="Jumlah Kegiatan" fill="#1D3557" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Berdasarkan Jenis Kegiatan</h2>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.charts.byType} dataKey="count" nameKey="name" cx="50%" cy="45%" outerRadius={68} label>
                      {data.charts.byType.map((entry, i) => (
                        <Cell key={entry.name} fill={entry.color || CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Berdasarkan Lokasi (RI vs Luar RI)</h2>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.charts.byLocationScope} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={35} outerRadius={60}>
                      {data.charts.byLocationScope.map((entry, i) => (
                        <Cell key={entry.name} fill={i === 0 ? '#1D3557' : '#C5A45B'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Berdasarkan Lingkup Kegiatan</h2>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.charts.byScope} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={35} outerRadius={60}>
                      {data.charts.byScope.map((entry, i) => (
                        <Cell key={entry.name} fill={i === 0 ? '#16A34A' : '#1D3557'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Berdasarkan Status Kegiatan</h2>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.byStatus} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="status" width={95} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="value" name="Jumlah" fill="#C5A45B" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-12">
              <CardHeader>
                <h2 className="text-sm font-bold text-[#14243A]">Distribusi Kegiatan Berdasarkan Negara</h2>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.byCountry}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="country" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Kegiatan" fill="#14243A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        )}

        {/* A.3 Upcoming & A.4 Recent Activities */}
        {data && (
          <div className="space-y-4">
            {/* A.3 Upcoming Activities (Full Width) */}
            <Card className="w-full">
              <CardHeader className="flex flex-row items-center justify-between">
                <h2 className="text-sm font-bold text-[#14243A]">Kegiatan Mendatang & Sedang Berjalan</h2>
                <Link href="/activities" className="text-xs font-medium text-[#1D3557] hover:underline flex items-center gap-1">
                  Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Kegiatan & Jenis</th>
                      <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                      <th className="px-4 py-2.5 font-semibold">Lokasi</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.upcomingActivities.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          Tidak ada kegiatan mendatang.
                        </td>
                      </tr>
                    ) : (
                      data.upcomingActivities.map((act) => (
                        <tr key={act.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <Link href={`/activities/${act.id}`} className="font-semibold text-[#14243A] hover:underline">
                              {act.title}
                            </Link>
                            <p className="text-[11px] text-slate-500">{act.activityType.name}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                              <Users className="h-3 w-3" /> {act.personnel?.length ?? 0} personel
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            {formatDateId(act.startDate)}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {[act.locationCity, act.locationCountry?.name].filter(Boolean).join(', ') || '-'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <Badge className={ACTIVITY_STATUS_META[act.status].badgeClass}>
                              {ACTIVITY_STATUS_META[act.status].label}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* A.4 Recent Completed Activities */}
            <Card className="w-full">
              <CardHeader className="flex flex-row items-center justify-between">
                <h2 className="text-sm font-bold text-[#14243A]">Kegiatan Baru Saja Terlaksana</h2>
                <Link href="/history" className="text-xs font-medium text-[#1D3557] hover:underline flex items-center gap-1">
                  Buka History Kegiatan <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  {data.recentActivities.map((act) => (
                    <Link
                      key={act.id}
                      href={`/history/${act.id}`}
                      className="rounded-lg border border-slate-200 p-3 hover:border-[#C5A45B] hover:shadow-xs transition"
                    >
                      <p className="text-xs font-bold text-[#14243A] line-clamp-2">{act.title}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{formatDateId(act.endDate)}</p>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600 truncate">
                        <Globe className="h-3 w-3 shrink-0" />
                        {act.locationCountry?.name || '-'}
                      </p>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
