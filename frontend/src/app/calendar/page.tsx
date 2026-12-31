'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin, { EventDragStartArg } from '@fullcalendar/interaction';
import { EventDropArg, EventClickArg, DateSelectArg } from '@fullcalendar/core';
import { Plus, AlertTriangle } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Primitives';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiError } from '@/lib/api';
import { fetchCachedMaster } from '@/lib/masterCache';
import { ACTIVITY_STATUS_META } from '@/lib/constants';
import { ActivityType, ConflictDetail, Country, Personnel } from '@/lib/types';
import { formatDateId } from '@/lib/utils';

interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  backgroundColor: string;
  borderColor: string;
  extendedProps: {
    status: string;
    activityType: string;
    locationCity?: string;
    locationCountry?: string;
    venueName?: string;
  };
}

export default function CalendarPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);

  const [activityTypeId, setActivityTypeId] = useState('');
  const [countryId, setCountryId] = useState('');
  const [status, setStatus] = useState('');
  const [personnelId, setPersonnelId] = useState('');
  const [locationFilter, setLocationFilter] = useState('');

  const [conflictModal, setConflictModal] = useState<{
    open: boolean;
    conflicts: ConflictDetail[];
    pendingDrop?: { id: string; startDate: string; endDate: string; revert: () => void };
  }>({ open: false, conflicts: [] });

  useEffect(() => {
    Promise.all([
      fetchCachedMaster<{ data: ActivityType[] }>('/master/activity-types'),
      fetchCachedMaster<{ data: Country[] }>('/master/countries'),
      fetchCachedMaster<{ data: Personnel[] }>('/master/personnel'),
    ]).then(([tRes, cRes, pRes]) => {
      setTypes(tRes.data);
      setCountries(cRes.data);
      setPersonnel(pRes.data);
    });
  }, []);

  const loadEvents = useCallback(async () => {
    const params = new URLSearchParams({
      ...(activityTypeId ? { activityTypeId } : {}),
      ...(countryId ? { countryId } : {}),
      ...(status ? { status } : {}),
      ...(personnelId ? { personnelId } : {}),
      ...(locationFilter ? { locationScope: locationFilter } : {}),
    });
    const res = await apiFetch<{ data: CalendarEvent[] }>(`/activities/calendar?${params.toString()}`);
    setEvents(res.data);
  }, [activityTypeId, countryId, status, personnelId, locationFilter]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleEventClick = (info: EventClickArg) => {
    router.push(`/activities/${info.event.id}`);
  };

  const handleDateSelect = (info: DateSelectArg) => {
    if (!hasPermission('activity:create')) return;
    router.push(`/activities/new?date=${info.startStr.split('T')[0]}`);
  };

  const applyReschedule = async (id: string, startDate: string, endDate: string, overrideConflicts: boolean) => {
    await apiFetch(`/activities/${id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ startDate, endDate, overrideConflicts }),
    });
    showToast({ type: 'success', title: 'Jadwal Diperbarui', message: 'Perubahan jadwal kalender tersimpan.' });
    loadEvents();
  };

  const handleEventDrop = async (info: EventDropArg) => {
    if (!hasPermission('activity:reschedule')) {
      info.revert();
      showToast({ type: 'error', title: 'Akses Ditolak', message: 'Anda tidak memiliki izin mengubah jadwal.' });
      return;
    }

    const startStr = info.event.startStr.split('T')[0];
    let endStr = startStr;
    if (info.event.end) {
      const endObj = new Date(info.event.end);
      if (info.event.allDay) {
        endObj.setDate(endObj.getDate() - 1);
      }
      endStr = endObj.toISOString().split('T')[0];
      if (endStr < startStr) endStr = startStr;
    }

    try {
      await applyReschedule(info.event.id, startStr, endStr, false);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409 && err.code === 'SCHEDULE_CONFLICT') {
        const d = err.data as { conflicts?: ConflictDetail[] };
        setConflictModal({
          open: true,
          conflicts: d.conflicts || [],
          pendingDrop: { id: info.event.id, startDate: startStr, endDate: endStr, revert: info.revert },
        });
      } else {
        info.revert();
        showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal mengubah jadwal.' });
      }
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Kalender & Rencana Jadwal Kegiatan</h1>
            <p className="text-xs text-slate-500">
              Visualisasi jadwal multi-tampilan (Bulan, Minggu, Hari, List, Agenda). Seret kegiatan untuk ubah jadwal.
            </p>
          </div>
          {hasPermission('activity:create') && (
            <Link href="/activities/new">
              <Button size="sm"><Plus className="h-4 w-4" /> Tambah Kegiatan</Button>
            </Link>
          )}
        </div>

        {/* Filter Bar */}
        <Card className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <SearchableSelect
            value={activityTypeId}
            onChange={setActivityTypeId}
            placeholder="Semua Jenis Kegiatan"
            searchPlaceholder="Cari jenis kegiatan..."
            options={[
              { value: '', label: 'Semua Jenis Kegiatan' },
              ...types.map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
          <SearchableSelect
            value={countryId}
            onChange={setCountryId}
            placeholder="Semua Negara"
            searchPlaceholder="Cari negara..."
            options={[
              { value: '', label: 'Semua Negara' },
              ...countries.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <SearchableSelect
            value={locationFilter}
            onChange={setLocationFilter}
            placeholder="Semua Lokasi (RI / Luar RI)"
            searchPlaceholder="Cari lokasi..."
            options={[
              { value: '', label: 'Semua Lokasi (RI / Luar RI)' },
              { value: 'INDONESIA', label: 'Indonesia' },
              { value: 'LUAR_INDONESIA', label: 'Luar Indonesia' },
            ]}
          />
          <SearchableSelect
            value={status}
            onChange={setStatus}
            placeholder="Semua Status"
            searchPlaceholder="Cari status..."
            options={[
              { value: '', label: 'Semua Status' },
              ...Object.entries(ACTIVITY_STATUS_META).map(([k, v]) => ({ value: k, label: v.label })),
            ]}
          />
          <SearchableSelect
            value={personnelId}
            onChange={setPersonnelId}
            placeholder="Semua Personel"
            searchPlaceholder="Cari personel..."
            options={[
              { value: '', label: 'Semua Personel' },
              ...personnel.map((p) => ({ value: p.id, label: p.fullName })),
            ]}
          />
        </Card>

        {/* Legend (by Activity Status) */}
        <div className="flex flex-wrap gap-3 text-xs">
          {Object.entries(ACTIVITY_STATUS_META).map(([key, meta]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: meta.calendarColor }} />
              <span className="text-slate-600">{meta.label}</span>
            </div>
          ))}
        </div>

        <Card>
          <CardContent className="p-4">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              locale="id"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay,listMonth,listYear',
              }}
              buttonText={{
                today: 'Hari Ini',
                month: 'Bulan',
                week: 'Minggu',
                day: 'Hari',
                listMonth: 'List',
                listYear: 'Agenda',
              }}
              events={events}
              editable={hasPermission('activity:reschedule')}
              selectable={hasPermission('activity:create')}
              select={handleDateSelect}
              eventClick={handleEventClick}
              eventDrop={handleEventDrop}
              height="auto"
            />
          </CardContent>
        </Card>
      </div>

      <Modal
        open={conflictModal.open}
        onClose={() => {
          conflictModal.pendingDrop?.revert();
          setConflictModal({ open: false, conflicts: [] });
        }}
        title="Konflik Jadwal Terdeteksi"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
            <div>
              <p className="font-semibold">Perubahan tanggal menyebabkan bentrok jadwal:</p>
              <ul className="mt-2 list-disc pl-4 space-y-1">
                {conflictModal.conflicts.map((c, idx) => (
                  <li key={idx}>
                    <strong>{c.personnelName || c.venueName}</strong> — {c.activityTitle} ({formatDateId(c.startDate)})
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                conflictModal.pendingDrop?.revert();
                setConflictModal({ open: false, conflicts: [] });
              }}
            >
              Batalkan Perubahan
            </Button>
            <Button
              variant="gold"
              onClick={async () => {
                const pd = conflictModal.pendingDrop;
                setConflictModal({ open: false, conflicts: [] });
                if (pd) {
                  await applyReschedule(pd.id, pd.startDate, pd.endDate, true);
                }
              }}
            >
              Tetap Pindahkan (Override)
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
