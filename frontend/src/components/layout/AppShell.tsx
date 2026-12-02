'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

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

  return (
    <div className="min-h-screen bg-[#F4F6F9]">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="lg:pl-64 flex flex-col min-h-screen min-w-0 overflow-x-clip">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 min-w-0 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
