'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { ActivityForm } from '@/components/activities/ActivityForm';
import { Skeleton } from '@/components/ui/Primitives';
import { apiFetch } from '@/lib/api';
import { Activity } from '@/lib/types';

export default function EditActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ data: Activity }>(`/activities/${id}`)
      .then((res) => setActivity(res.data))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppShell>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-bold text-[#14243A]">Edit Rencana Kegiatan</h1>
          <p className="text-xs text-slate-500">Perbarui jadwal, lokasi, klasifikasi, personel, atau counterpart kegiatan.</p>
        </div>
        {loading ? (
          <Skeleton className="h-96 w-full" />
        ) : activity ? (
          <ActivityForm initialData={activity} />
        ) : (
          <p className="text-sm text-red-600">Kegiatan tidak ditemukan.</p>
        )}
      </div>
    </AppShell>
  );
}
