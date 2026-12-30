'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiActivityState, subscribeApiActivity } from '@/lib/api';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiActivity, setApiActivity] = useState<ApiActivityState>({
    busy: false,
    uploading: false,
    downloading: false,
    count: 0,
  });

  useEffect(() => {
    return subscribeApiActivity(setApiActivity);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-kerma-hero text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/icon-dark.png"
          alt="Operasional Kerma"
          className="h-16 w-16 rounded-2xl border border-[#C5A45B]/50 shadow-xl animate-pulse"
        />
        <p className="mt-4 font-heading text-sm font-semibold tracking-wider text-slate-200">
          MEMUAT <span className="text-[#C5A45B]">OPERASIONAL KERMA</span>...
        </p>
      </div>
    );
  }

  const activityLabel = apiActivity.uploading
    ? 'Mengunggah berkas...'
    : apiActivity.downloading
    ? 'Mengunduh berkas...'
    : 'Memproses...';

  return (
    <div className="min-h-screen bg-[#F4F6F9]">
      {apiActivity.busy && (
        <>
          <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-[#14243A]/15 overflow-hidden">
            <div className="h-full w-1/3 bg-[#C5A45B] animate-pulse rounded-r-full" style={{ width: '100%' }} />
          </div>
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-[#C5A45B]/50 bg-[#14243A] px-4 py-2 text-xs font-semibold text-white shadow-xl"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C5A45B]" />
            <span>{activityLabel}</span>
          </div>
        </>
      )}
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="lg:pl-64 flex flex-col min-h-screen min-w-0 overflow-x-clip">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 min-w-0 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
