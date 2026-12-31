'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, LogOut, Menu, Search, ChevronRight, CheckCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/constants';
import { formatDateTimeId } from '@/lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard Monitoring',
  calendar: 'Kalender Kegiatan',
  activities: 'Daftar Rencana Kegiatan',
  new: 'Tambah Kegiatan',
  edit: 'Edit Kegiatan',
  history: 'History / Hasil Kegiatan',
  reports: 'Laporan & Rekapitulasi',
  master: 'Master Data',
  personnel: 'Data Personel',
  'activity-types': 'Jenis Kegiatan',
  locations: 'Negara & Lokasi',
  users: 'Manajemen User & RBAC',
  'audit-logs': 'Audit Log Sistem',
  settings: 'Pengaturan Sistem',
};

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastFetchedAtRef = useRef<number>(0);

  const loadNotifications = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastFetchedAtRef.current < 60_000) {
      return;
    }
    lastFetchedAtRef.current = now;
    try {
      const res = await apiFetch<{
        success: boolean;
        data: { items: NotificationItem[]; unreadCount: number };
      }>('/notifications');
      setNotifications(res.data.items);
      setUnreadCount(res.data.unreadCount);
    } catch {
      // ignore background error
    }
  }, []);

  useEffect(() => {
    if (user) loadNotifications(false);
  }, [user, loadNotifications]);

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PATCH' });
    loadNotifications(true);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/activities?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const segments = pathname.split('/').filter(Boolean);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6 shadow-xs">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 truncate">
          <Link href="/dashboard" className="font-medium text-slate-600 hover:text-[#1D3557]">
            Beranda
          </Link>
          {segments.map((seg, idx) => {
            const label = ROUTE_TITLES[seg] || (seg.length > 20 ? 'Detail' : seg);
            const href = '/' + segments.slice(0, idx + 1).join('/');
            const isLast = idx === segments.length - 1;
            return (
              <React.Fragment key={href}>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                {isLast ? (
                  <span className="font-semibold text-[#14243A] truncate">{label}</span>
                ) : (
                  <Link href={href} className="hover:text-[#1D3557] truncate">
                    {label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        {/* Global Search */}
        <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
          <Search className="absolute left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kegiatan..."
            className="w-56 lg:w-64 rounded-lg border border-slate-200 bg-[#F4F6F9] py-1.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1D3557] focus:bg-white focus:outline-none"
          />
        </form>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) loadNotifications(true);
            }}
            className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            aria-label="Notifikasi"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 w-auto sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-40">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-xs font-bold text-[#14243A]">Notifikasi Operasional</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D3557] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-slate-500">Belum ada notifikasi.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={async () => {
                        if (!n.isRead) {
                          await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' });
                        }
                        setNotifOpen(false);
                        if (n.link) router.push(n.link);
                      }}
                      className={`cursor-pointer px-4 py-3 hover:bg-slate-50 ${
                        !n.isRead ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{formatDateTimeId(n.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Badge & Logout */}
        {user && (
          <div className="flex items-center gap-2.5 border-l border-slate-200 pl-3">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-[#14243A] leading-tight">{user.fullName}</p>
              <span className="inline-block rounded bg-[#14243A] px-1.5 py-0.5 text-[10px] font-semibold text-[#C5A45B]">
                {ROLE_LABELS[user.roleCode]}
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Keluar dari sistem"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-red-50 hover:text-[#DC2626] hover:border-red-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
