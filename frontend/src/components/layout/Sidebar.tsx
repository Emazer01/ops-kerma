'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  History,
  Archive,
  Database,
  Users,
  ShieldAlert,
  Settings,
  FileBarChart2,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, hasPermission } = useAuth();
  const [planningOpen, setPlanningOpen] = useState(true);
  const [masterOpen, setMasterOpen] = useState(pathname.startsWith('/master'));

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === '/dashboard'
      : pathname === href || pathname.startsWith(`${href}/`);

  const linkClass = (active: boolean) =>
    cn(
      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
      active
        ? 'bg-[#1D3557] text-[#C5A45B] border-l-4 border-[#C5A45B]'
        : 'text-slate-300 hover:bg-white/5 hover:text-white'
    );

  const subLinkClass = (active: boolean) =>
    cn(
      'flex items-center gap-2.5 rounded-lg pl-9 pr-3 py-2 text-xs font-medium transition-colors',
      active
        ? 'bg-[#1D3557]/80 text-[#C5A45B]'
        : 'text-slate-400 hover:bg-white/5 hover:text-white'
    );

  const navContent = (
    <div className="flex h-full flex-col bg-kerma-hero text-white">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-3.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0" onClick={onClose}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/icon-dark.png"
            alt="Logo Operasional Kerma"
            className="h-10 w-10 shrink-0 rounded-lg border border-[#C5A45B]/40 object-cover shadow-md"
          />
          <div className="min-w-0 border-l-2 border-[#C5A45B] pl-2.5">
            <p className="font-heading text-xs font-extrabold tracking-wider leading-none truncate">
              <span className="text-white">OPERASIONAL </span>
              <span className="text-kerma-gold">KERMA</span>
            </p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.14em] text-slate-300 truncate">
              Operasional Kerja Sama
            </p>
          </div>
        </Link>
        <button onClick={onClose} className="lg:hidden text-slate-300 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {hasPermission('dashboard:read') && (
          <Link href="/dashboard" className={linkClass(isActive('/dashboard'))} onClick={onClose}>
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Dashboard</span>
          </Link>
        )}

        {hasPermission('activity:read') && (
          <div>
            <button
              type="button"
              onClick={() => setPlanningOpen(!planningOpen)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              <span className="flex items-center gap-3">
                <CalendarDays className="h-4 w-4 shrink-0" />
                <span>Penjadwalan Kegiatan</span>
              </span>
              {planningOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {planningOpen && (
              <div className="mt-1 space-y-0.5">
                <Link href="/calendar" className={subLinkClass(isActive('/calendar'))} onClick={onClose}>
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Kalender Kegiatan</span>
                </Link>
                <Link href="/activities" className={subLinkClass(isActive('/activities'))} onClick={onClose}>
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span>Daftar Rencana</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {hasPermission('history:read') && (
          <Link href="/history" className={linkClass(isActive('/history'))} onClick={onClose}>
            <History className="h-4 w-4 shrink-0" />
            <span>History / Hasil Kegiatan</span>
          </Link>
        )}

        {hasPermission('archive:read') && (
          <Link href="/archives" className={linkClass(isActive('/archives'))} onClick={onClose}>
            <Archive className="h-4 w-4 shrink-0" />
            <span>Arsip Counterpart</span>
          </Link>
        )}

        {hasPermission('report:export') && (
          <Link href="/reports" className={linkClass(isActive('/reports'))} onClick={onClose}>
            <FileBarChart2 className="h-4 w-4 shrink-0" />
            <span>Laporan & Rekapitulasi</span>
          </Link>
        )}

        {hasPermission('master:read') && (
          <div>
            <button
              type="button"
              onClick={() => setMasterOpen(!masterOpen)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
            >
              <span className="flex items-center gap-3">
                <Database className="h-4 w-4 shrink-0" />
                <span>Master Data</span>
              </span>
              {masterOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {masterOpen && (
              <div className="mt-1 space-y-0.5">
                <Link href="/master/personnel" className={subLinkClass(isActive('/master/personnel'))} onClick={onClose}>
                  <span>Data Personel</span>
                </Link>
                <Link href="/master/counterparts" className={subLinkClass(isActive('/master/counterparts'))} onClick={onClose}>
                  <span>Data Counterpart</span>
                </Link>
                <Link href="/master/activity-types" className={subLinkClass(isActive('/master/activity-types'))} onClick={onClose}>
                  <span>Jenis Kegiatan</span>
                </Link>
                <Link href="/master/locations" className={subLinkClass(isActive('/master/locations'))} onClick={onClose}>
                  <span>Negara & Lokasi</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {user?.roleCode === 'ADMIN' && (
          <div className="pt-3 mt-3 border-t border-white/10 space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Administrasi Sistem
            </p>
            <Link href="/users" className={linkClass(isActive('/users'))} onClick={onClose}>
              <Users className="h-4 w-4 shrink-0" />
              <span>Manajemen User</span>
            </Link>
            <Link href="/audit-logs" className={linkClass(isActive('/audit-logs'))} onClick={onClose}>
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Audit Log</span>
            </Link>
            <Link href="/settings" className={linkClass(isActive('/settings'))} onClick={onClose}>
              <Settings className="h-4 w-4 shrink-0" />
              <span>Pengaturan</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Footer Info */}
      <div className="border-t border-white/10 px-4 py-3 text-[11px] text-slate-400">
        <p className="font-medium text-slate-200 truncate">{user?.fullName}</p>
        <p className="truncate">{user?.roleName}</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onClose} />
          <div className="relative z-10 w-64">{navContent}</div>
        </div>
      )}
    </>
  );
}
