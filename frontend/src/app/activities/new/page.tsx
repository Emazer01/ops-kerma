'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { ActivityForm } from '@/components/activities/ActivityForm';

function NewActivityContent() {
  const searchParams = useSearchParams();
  const dateParam = searchParams.get('date') || undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-[#14243A]">Buat Rencana Kegiatan Baru</h1>
        <p className="text-xs text-slate-500">Lengkapi identitas, klasifikasi 4 dimensi, lokasi, waktu, personel, dan counterpart.</p>
      </div>
      <ActivityForm defaultStartDate={dateParam} />
    </div>
  );
}

export default function NewActivityPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-xs text-slate-500">Memuat formulir...</p>}>
        <NewActivityContent />
      </Suspense>
    </AppShell>
  );
}
