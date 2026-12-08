'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Plus, Trash2, UserPlus, Building2, Save, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { apiFetch, ApiError } from '@/lib/api';
import {
  ACTIVITY_STATUS_META,
  EXECUTION_FORMAT_LABELS,
  LOCATION_SCOPE_LABELS,
  ORGANIZER_ORIGIN_LABELS,
  SCOPE_LABELS,
  TIMEZONES,
} from '@/lib/constants';
import {
  Activity,
  ActivityPersonnelItem,
  ActivityType,
  ConflictDetail,
  Counterpart,
  Country,
  FileRecord,
  Personnel,
} from '@/lib/types';
import {
  createEmptyPrepTodo,
  evaluatePrepTodos,
  parsePrepTodos,
  PrepTodoItem,
  serializePrepTodos,
} from '@/lib/prepTodos';
import { PrepTodoListEditor } from './PrepTodoListEditor';
import { formatDateId, toInputDate } from '@/lib/utils';

const reqStr = (label: string) =>
  z.string({ required_error: `${label} wajib diisi.` }).trim().min(1, `${label} tidak boleh kosong.`);

const schema = z
  .object({
    title: z.string().trim().min(3, 'Nama kegiatan wajib diisi (min. 3 karakter).'),
    activityTypeId: z.string().uuid('Jenis kegiatan wajib dipilih.'),
    customActivityType: z.string().optional().nullable(),
    description: reqStr('Deskripsi kegiatan'),
    organizerInstitution: reqStr('Instansi penyelenggara'),
    scope: z.enum(['DALAM_NEGERI', 'LUAR_NEGERI']),
    organizerOrigin: z.enum(['DALAM_NEGERI', 'LUAR_NEGERI', 'ORGANISASI_INTERNASIONAL', 'LAINNYA']),
    locationScope: z.enum(['INDONESIA', 'LUAR_INDONESIA']),
    executionFormat: z.enum(['OFFLINE', 'ONLINE', 'HYBRID']),
    locationCountryId: reqStr('Negara lokasi kegiatan'),
    locationId: z.string().optional().nullable(),
    venueId: z.string().optional().nullable(),
    locationProvince: reqStr('Provinsi / wilayah'),
    locationCity: reqStr('Kota'),
    locationAddress: z.string().optional().nullable(),
    venueName: reqStr('Tempat & alamat kegiatan'),
    dateMode: z.enum(['SINGLE_DATE', 'DATE_RANGE']),
    startDate: reqStr('Tanggal mulai'),
    endDate: z.string().optional().nullable(),
    startTime: reqStr('Waktu mulai'),
    endTime: reqStr('Waktu selesai'),
    timezone: reqStr('Timezone'),
    notes: reqStr('Catatan kegiatan'),
    additionalInfo: reqStr('Informasi tambahan'),
    status: z.enum(['DRAFT', 'PLANNED', 'PREPARATION', 'READY', 'ON_GOING', 'COMPLETED', 'POSTPONED', 'CANCELLED']),
  })
  .superRefine((val, ctx) => {
    if (val.dateMode === 'DATE_RANGE' && (!val.endDate || !val.endDate.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'Tanggal selesai wajib diisi.',
      });
    }
  });

type FormValues = z.infer<typeof schema>;

export function ActivityForm({
  initialData,
  defaultStartDate,
}: {
  initialData?: Activity;
  defaultStartDate?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [activityTypes, setActivityTypes] = useState<ActivityType[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [masterPersonnel, setMasterPersonnel] = useState<Personnel[]>([]);
  const [masterCounterparts, setMasterCounterparts] = useState<Counterpart[]>([]);

  const [selectedPersonnel, setSelectedPersonnel] = useState<ActivityPersonnelItem[]>(
    initialData?.personnel?.map((p) => ({
      personnelId: p.personnelId,
      isExternal: p.isExternal,
      externalName: p.externalName,
      externalRank: p.externalRank,
      externalPosition: p.externalPosition,
      externalInstitution: p.externalInstitution,
      isPic: p.isPic,
      roleInActivity: p.roleInActivity,
    })) || []
  );

  const [selectedCounterparts, setSelectedCounterparts] = useState<
    Array<{ counterpartId: string; isPrimary: boolean; roleNotes?: string }>
  >(
    initialData?.counterparts?.map((c) => ({
      counterpartId: c.counterpartId,
      isPrimary: c.isPrimary,
      roleNotes: c.roleNotes || '',
    })) || []
  );

  const [pickPersonnelId, setPickPersonnelId] = useState('');
  const [pickCounterpartId, setPickCounterpartId] = useState('');
  const [extForm, setExtForm] = useState({ name: '', rank: '', position: '', institution: '', role: '' });
  const [showExtModal, setShowExtModal] = useState(false);

  const [conflicts, setConflicts] = useState<ConflictDetail[]>([]);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);

  const [prepTodos, setPrepTodos] = useState<PrepTodoItem[]>(() => {
    const parsed = parsePrepTodos(initialData?.preparationInstructions);
    return parsed.length > 0 ? parsed : [createEmptyPrepTodo()];
  });
  const [pendingFilesMap, setPendingFilesMap] = useState<Record<string, File[]>>({});

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: initialData?.title || '',
      activityTypeId: initialData?.activityTypeId || '',
      customActivityType: initialData?.customActivityType || '',
      description: initialData?.description || '',
      organizerInstitution: initialData?.organizerInstitution || '',
      scope: initialData?.scope || 'LUAR_NEGERI',
      organizerOrigin: initialData?.organizerOrigin || 'LUAR_NEGERI',
      locationScope: initialData?.locationScope || 'INDONESIA',
      executionFormat: initialData?.executionFormat || 'OFFLINE',
      locationCountryId: initialData?.locationCountryId || '',
      locationId: '',
      venueId: '',
      locationProvince: initialData?.locationProvince || '',
      locationCity: initialData?.locationCity || '',
      locationAddress: '',
      venueName: [initialData?.venueName, initialData?.locationAddress].filter(Boolean).join(', '),
      dateMode: initialData?.dateMode || 'SINGLE_DATE',
      startDate: toInputDate(initialData?.startDate) || defaultStartDate || new Date().toISOString().split('T')[0],
      endDate: toInputDate(initialData?.endDate) || defaultStartDate || new Date().toISOString().split('T')[0],
      startTime: initialData?.startTime || '09:00',
      endTime: initialData?.endTime || '16:00',
      timezone: initialData?.timezone || 'Asia/Jakarta',
      notes: initialData?.notes || '',
      additionalInfo: initialData?.additionalInfo || '',
      status: initialData?.status || 'PLANNED',
    },
  });

  const watchedTypeId = watch('activityTypeId');
  const watchedDateMode = watch('dateMode');
  const watchedLocationScope = watch('locationScope');
  const selectedType = activityTypes.find((t) => t.id === watchedTypeId);
  const prepProgress = evaluatePrepTodos(prepTodos, initialData?.documents, pendingFilesMap);

  useEffect(() => {
    Promise.all([
      apiFetch<{ data: ActivityType[] }>('/master/activity-types?activeOnly=true'),
      apiFetch<{ data: Country[] }>('/master/countries'),
      apiFetch<{ data: Personnel[] }>('/master/personnel?activeOnly=true'),
      apiFetch<{ data: Counterpart[] }>('/master/counterparts?activeOnly=true'),
    ]).then(([tRes, cRes, pRes, cpRes]) => {
      setActivityTypes(tRes.data);
      setCountries(cRes.data);
      setMasterPersonnel(pRes.data);
      setMasterCounterparts(cpRes.data);

      if (!initialData && tRes.data.length > 0) {
        setValue('activityTypeId', tRes.data[0].id);
      }
      if (!initialData) {
        const indo = cRes.data.find((c) => c.iso2 === 'ID');
        if (indo) setValue('locationCountryId', indo.id);
      }
    });
  }, [initialData, setValue]);

  const addMasterPersonnel = () => {
    if (!pickPersonnelId) return;
    if (selectedPersonnel.some((p) => p.personnelId === pickPersonnelId)) return;
    const found = masterPersonnel.find((p) => p.id === pickPersonnelId);
    setSelectedPersonnel([
      ...selectedPersonnel,
      {
        personnelId: pickPersonnelId,
        personnel: found,
        isExternal: false,
        isPic: selectedPersonnel.length === 0,
        roleInActivity: 'Anggota Tim',
      },
    ]);
    setPickPersonnelId('');
  };

  const addExternalPersonnel = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !extForm.name.trim() ||
      !extForm.rank.trim() ||
      !extForm.position.trim() ||
      !extForm.institution.trim() ||
      !extForm.role.trim()
    ) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom personel eksternal wajib diisi dan tidak boleh kosong.',
      });
      return;
    }
    setSelectedPersonnel([
      ...selectedPersonnel,
      {
        isExternal: true,
        externalName: extForm.name,
        externalRank: extForm.rank,
        externalPosition: extForm.position,
        externalInstitution: extForm.institution,
        isPic: false,
        roleInActivity: extForm.role || 'Personel Eksternal',
      },
    ]);
    setExtForm({ name: '', rank: '', position: '', institution: '', role: '' });
    setShowExtModal(false);
  };

  const addCounterpart = () => {
    if (!pickCounterpartId) return;
    if (selectedCounterparts.some((c) => c.counterpartId === pickCounterpartId)) return;
    setSelectedCounterparts([
      ...selectedCounterparts,
      {
        counterpartId: pickCounterpartId,
        isPrimary: selectedCounterparts.length === 0,
        roleNotes: '',
      },
    ]);
    setPickCounterpartId('');
  };

  const submitPayload = async (payload: Record<string, unknown>, overrideConflicts = false) => {
    setSaving(true);
    try {
      const requestedStatus = String(payload.status || 'PLANNED');
      const hasPendingDocs = prepTodos.some(
        (item) => item.task.trim().length > 0 && (pendingFilesMap[item.id] || []).length > 0
      );
      const initialSaveStatus =
        hasPendingDocs && ['READY', 'ON_GOING', 'COMPLETED'].includes(requestedStatus)
          ? 'PLANNED'
          : requestedStatus;

      const body = JSON.stringify({ ...payload, status: initialSaveStatus, overrideConflicts });
      const res = initialData
        ? await apiFetch<{ data: Activity }>(`/activities/${initialData.id}`, { method: 'PUT', body })
        : await apiFetch<{ data: Activity }>('/activities', { method: 'POST', body });

      const activityId = res.data.id;

      if (hasPendingDocs) {
        try {
          const updatedTodos: PrepTodoItem[] = [];
          for (const item of prepTodos) {
            if (!item.task.trim()) continue;
            const pendingFiles = pendingFilesMap[item.id] || [];
            if (pendingFiles.length > 0) {
              const fd = new FormData();
              fd.append('title', item.task.trim());
              pendingFiles.forEach((f) => fd.append('files', f));
              const uploadRes = await apiFetch<{ data: FileRecord[] }>(`/activities/${activityId}/documents`, {
                method: 'POST',
                body: fd,
              });
              const uploadedIds = (uploadRes.data || []).map((d) => d.id);
              updatedTodos.push({
                ...item,
                documentIds: [...item.documentIds, ...uploadedIds],
                completed: true,
              });
            } else {
              updatedTodos.push(item);
            }
          }

          await apiFetch(`/activities/${activityId}/notes`, {
            method: 'PATCH',
            body: JSON.stringify({
              preparationInstructions: serializePrepTodos(updatedTodos),
            }),
          });

          if (requestedStatus === 'COMPLETED' || requestedStatus === 'ON_GOING') {
            await apiFetch(`/activities/${activityId}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status: requestedStatus }),
            });
          }
        } catch (uploadErr: unknown) {
          showToast({
            type: 'error',
            title: 'Kegiatan Tersimpan, Sebagian Dokumen Gagal',
            message:
              uploadErr instanceof Error
                ? uploadErr.message
                : 'Kegiatan berhasil disimpan, namun unggah dokumen persiapan gagal. Silakan unggah ulang di halaman detail.',
          });
          router.push(`/activities/${activityId}`);
          return;
        }
      }

      showToast({
        type: 'success',
        title: initialData ? 'Kegiatan Diperbarui' : 'Kegiatan Dibuat',
        message: 'Data rencana kegiatan berhasil disimpan.',
      });
      router.push(`/activities/${activityId}`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409 && err.code === 'SCHEDULE_CONFLICT') {
        const d = err.data as { conflicts?: ConflictDetail[] };
        setConflicts(d.conflicts || []);
        setPendingPayload(payload);
        setConflictModalOpen(true);
      } else {
        showToast({
          type: 'error',
          title: 'Gagal Menyimpan',
          message: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (selectedType?.isOther && (!values.customActivityType || !values.customActivityType.trim())) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Nama jenis kegiatan manual wajib diisi.' });
      return;
    }
    if (selectedCounterparts.length === 0) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Pilih minimal 1 counterpart yang terlibat.' });
      return;
    }
    if (selectedPersonnel.length === 0) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Tambahkan minimal 1 personel yang terlibat.' });
      return;
    }
    const nonEmptyTodos = prepTodos.filter((item) => item.task.trim().length > 0);
    if (['READY', 'ON_GOING', 'COMPLETED'].includes(values.status) && !prepProgress.isAllFulfilled) {
      showToast({
        type: 'error',
        title: 'Persiapan Belum Lengkap',
        message: 'Lengkapi seluruh item instruksi persiapan (dokumen atau catatan) terlebih dahulu sebelum memilih status Ready, On Going, atau Terlaksana.',
      });
      return;
    }
    const payload = {
      ...values,
      preparationInstructions: serializePrepTodos(nonEmptyTodos),
      locationCountryId: values.locationCountryId || null,
      locationId: values.locationId || null,
      venueId: values.venueId || null,
      endDate: values.dateMode === 'SINGLE_DATE' ? values.startDate : values.endDate || values.startDate,
      personnel: selectedPersonnel.map((p) => ({
        personnelId: p.isExternal ? null : p.personnelId,
        isExternal: p.isExternal,
        externalName: p.externalName,
        externalRank: p.externalRank,
        externalPosition: p.externalPosition,
        externalInstitution: p.externalInstitution,
        isPic: p.isPic,
        roleInActivity: p.roleInActivity,
      })),
      counterparts: selectedCounterparts,
    };

    await submitPayload(payload, false);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Button>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? 'Menyimpan...' : initialData ? 'Simpan Perubahan' : 'Simpan Rencana Kegiatan'}
        </Button>
      </div>

      {/* 1. Identitas Kegiatan */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold text-[#14243A]">1. Identitas Kegiatan</h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kegiatan *</label>
              <input {...register('title')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Contoh: Pertemuan Bilateral Keamanan Siber RI - Singapura" />
              {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Kegiatan *</label>
              <select {...register('activityTypeId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">-- Pilih Jenis Kegiatan --</option>
                {activityTypes.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              {errors.activityTypeId && <p className="mt-1 text-xs text-red-600">{errors.activityTypeId.message}</p>}
            </div>

            {selectedType?.isOther && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Jenis Kegiatan (Manual)</label>
                <input {...register('customActivityType')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Masukkan jenis kegiatan spesifik" />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instansi Penyelenggara *</label>
              <input {...register('organizerInstitution')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Contoh: CSA Singapore / BSSN / UNODA" />
              {errors.organizerInstitution && <p className="mt-1 text-xs text-red-600">{errors.organizerInstitution.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Kegiatan *</label>
              <select {...register('status')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                {Object.entries(ACTIVITY_STATUS_META).map(([k, v]) => {
                  const locked = !prepProgress.isAllFulfilled && ['READY', 'ON_GOING', 'COMPLETED'].includes(k);
                  return (
                    <option key={k} value={k} disabled={locked}>
                      {v.label}{locked ? ' (Lengkapi Persiapan)' : ''}
                    </option>
                  );
                })}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Status otomatis berubah ke <strong>Preparation</strong> saat sebagian item terisi dan <strong>Ready</strong> saat semua item terpenuhi.
              </p>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Kegiatan *</label>
              <textarea rows={3} {...register('description')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Uraian tujuan, agenda, dan konteks kegiatan..." />
              {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
            </div>
          </div>

          {/* Counterparts */}
          <div className="border-t border-slate-100 pt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-2">Counterpart / Pihak yang Terlibat</label>
            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <select value={pickCounterpartId} onChange={(e) => setPickCounterpartId(e.target.value)} className="min-w-0 w-full sm:flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="">-- Pilih Counterpart dari Master Data --</option>
                {masterCounterparts.map((cp) => (
                  <option key={cp.id} value={cp.id}>{cp.name} ({cp.country.name})</option>
                ))}
              </select>
              <Button type="button" variant="secondary" className="shrink-0 w-full sm:w-auto" onClick={addCounterpart}>
                <Building2 className="h-4 w-4" /> Tambah
              </Button>
            </div>
            {selectedCounterparts.length > 0 && (
              <div className="space-y-2">
                {selectedCounterparts.map((sc, idx) => {
                  const cp = masterCounterparts.find((c) => c.id === sc.counterpartId);
                  return (
                    <div key={sc.counterpartId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#14243A] break-words">{cp?.name || sc.counterpartId}</span>
                        <span className="ml-2 text-slate-500">({cp?.country.name})</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <label className="flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={sc.isPrimary}
                            onChange={(e) => {
                              const next = [...selectedCounterparts];
                              next[idx].isPrimary = e.target.checked;
                              setSelectedCounterparts(next);
                            }}
                          />
                          Mitra Utama
                        </label>
                        <button type="button" onClick={() => setSelectedCounterparts(selectedCounterparts.filter((_, i) => i !== idx))} className="text-red-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 2. Klasifikasi & Lokasi Kegiatan */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold text-[#14243A]">2. Klasifikasi & Lokasi Pelaksanaan (Terpisah dari Negara Counterpart)</h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">A. Lingkup Kegiatan</label>
              <select {...register('scope')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {Object.entries(SCOPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">B. Asal Penyelenggara</label>
              <select {...register('organizerOrigin')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {Object.entries(ORGANIZER_ORIGIN_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">C. Lokasi Kegiatan</label>
              <select {...register('locationScope')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {Object.entries(LOCATION_SCOPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">D. Format Pelaksanaan</label>
              <select {...register('executionFormat')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                {Object.entries(EXECUTION_FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Negara Lokasi Kegiatan *</label>
              <select {...register('locationCountryId')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
                <option value="">-- Pilih Negara Lokasi --</option>
                {countries
                  .filter((c) => (watchedLocationScope === 'INDONESIA' ? c.iso2 === 'ID' : true))
                  .map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {errors.locationCountryId && <p className="mt-1 text-xs text-red-600">{errors.locationCountryId.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Provinsi / Wilayah *</label>
              <input {...register('locationProvince')} placeholder="Contoh: DKI Jakarta" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              {errors.locationProvince && <p className="mt-1 text-xs text-red-600">{errors.locationProvince.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kota *</label>
              <input {...register('locationCity')} placeholder="Contoh: Jakarta Pusat" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              {errors.locationCity && <p className="mt-1 text-xs text-red-600">{errors.locationCity.message}</p>}
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tempat & Alamat Kegiatan *</label>
              <textarea
                rows={2}
                {...register('venueName')}
                placeholder="Isi langsung nama gedung/ruangan beserta alamat lengkap kegiatan (contoh: Gedung Utama Kerma Lt. 3, Jl. Medan Merdeka Barat No. 14, Jakarta Pusat)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              {errors.venueName && <p className="mt-1 text-xs text-red-600">{errors.venueName.message}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Waktu Kegiatan */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold text-[#14243A]">3. Waktu Kegiatan</h2>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Tanggal</label>
            <select {...register('dateMode')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
              <option value="SINGLE_DATE">Satu Hari (Single Date)</option>
              <option value="DATE_RANGE">Beberapa Hari (Date Range)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Mulai *</label>
            <input type="date" {...register('startDate')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          {watchedDateMode === 'DATE_RANGE' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Selesai *</label>
              <input type="date" {...register('endDate')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Waktu Mulai</label>
            <input type="time" {...register('startTime')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Waktu Selesai</label>
            <input type="time" {...register('endTime')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Timezone</label>
            <select {...register('timezone')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* 4. Personel yang Terlibat */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#14243A]">4. Personel & Penanggung Jawab (PIC)</h2>
          <Button type="button" variant="outline" size="sm" className="shrink-0 whitespace-nowrap" onClick={() => setShowExtModal(true)}>
            <UserPlus className="h-3.5 w-3.5" /> + Personel Eksternal
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <select value={pickPersonnelId} onChange={(e) => setPickPersonnelId(e.target.value)} className="min-w-0 w-full sm:flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs">
              <option value="">-- Pilih Personel dari Master Data --</option>
              {masterPersonnel.map((p) => (
                <option key={p.id} value={p.id}>{p.rank ? `${p.rank} ` : ''}{p.fullName} — {p.unit || '-'}</option>
              ))}
            </select>
            <Button type="button" variant="secondary" className="shrink-0 w-full sm:w-auto" onClick={addMasterPersonnel}>
              <Plus className="h-4 w-4" /> Tambah Personel
            </Button>
          </div>

          {selectedPersonnel.length > 0 && (
            <div className="space-y-2">
              {selectedPersonnel.map((sp, idx) => {
                const mp = masterPersonnel.find((m) => m.id === sp.personnelId);
                const displayName = sp.isExternal
                  ? `${sp.externalName} (${sp.externalInstitution || 'Eksternal'})`
                  : `${mp?.rank || ''} ${mp?.fullName || sp.personnel?.fullName || ''}`.trim();

                return (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <div className="sm:col-span-5 font-semibold text-[#14243A]">
                      {displayName}
                      {sp.isExternal && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">Eksternal</span>}
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        value={sp.roleInActivity || ''}
                        onChange={(e) => {
                          const next = [...selectedPersonnel];
                          next[idx].roleInActivity = e.target.value;
                          setSelectedPersonnel(next);
                        }}
                        placeholder="Jabatan / peran dalam kegiatan"
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={sp.isPic}
                        onChange={(e) => {
                          const next = [...selectedPersonnel];
                          next[idx].isPic = e.target.checked;
                          setSelectedPersonnel(next);
                        }}
                      />
                      <span>PIC</span>
                    </div>
                    <div className="sm:col-span-1 text-right">
                      <button type="button" onClick={() => setSelectedPersonnel(selectedPersonnel.filter((_, i) => i !== idx))} className="text-red-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 5. Catatan & Instruksi */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-bold text-[#14243A]">5. Catatan & Instruksi Persiapan</h2>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Kegiatan *</label>
            <textarea rows={3} {...register('notes')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            {errors.notes && <p className="mt-1 text-xs text-red-600">{errors.notes.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Informasi Tambahan *</label>
            <textarea rows={3} {...register('additionalInfo')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            {errors.additionalInfo && <p className="mt-1 text-xs text-red-600">{errors.additionalInfo.message}</p>}
          </div>
          <div className="md:col-span-2 border-t border-slate-100 pt-4">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Instruksi Persiapan (To-Do List) *
            </label>
            <PrepTodoListEditor
              items={prepTodos}
              onChange={setPrepTodos}
              existingDocuments={initialData?.documents}
              pendingFilesMap={pendingFilesMap}
              onPendingFilesChange={(todoId, files) =>
                setPendingFilesMap((prev) => ({ ...prev, [todoId]: files }))
              }
              canEdit={true}
              canUpload={true}
              canDeleteDoc={false}
            />
          </div>
        </CardContent>
      </Card>

      {/* External Personnel Modal */}
      <Modal open={showExtModal} onClose={() => setShowExtModal(false)} title="Tambah Personel Eksternal">
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
            <input value={extForm.name} onChange={(e) => setExtForm({ ...extForm, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pangkat / Gelar</label>
              <input value={extForm.rank} onChange={(e) => setExtForm({ ...extForm, rank: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jabatan</label>
              <input value={extForm.position} onChange={(e) => setExtForm({ ...extForm, position: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Instansi Asal</label>
            <input value={extForm.institution} onChange={(e) => setExtForm({ ...extForm, institution: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Peran dalam Kegiatan</label>
            <input value={extForm.role} onChange={(e) => setExtForm({ ...extForm, role: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowExtModal(false)}>Batal</Button>
            <Button type="button" onClick={addExternalPersonnel}>Tambahkan</Button>
          </div>
        </div>
      </Modal>

      {/* Conflict Warning Modal */}
      <Modal
        open={conflictModalOpen}
        onClose={() => setConflictModalOpen(false)}
        title="Peringatan Bentrok Jadwal (Schedule Conflict)"
        subtitle="Sistem mendeteksi konflik jadwal pada personel atau venue yang dipilih."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
            <div>
              <p className="font-semibold">Ditemukan {conflicts.length} konflik jadwal:</p>
              <ul className="mt-2 space-y-1.5 list-disc pl-4">
                {conflicts.map((c, i) => (
                  <li key={i}>
                    <strong>{c.type === 'PERSONNEL_CONFLICT' ? `Personel: ${c.personnelName}` : `Venue: ${c.venueName}`}</strong> — bentrok dengan kegiatan <em>&ldquo;{c.activityTitle}&rdquo;</em> ({formatDateId(c.startDate)} {c.startTime || ''})
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConflictModalOpen(false)}>
              Ubah Jadwal / Personel
            </Button>
            <Button
              type="button"
              variant="gold"
              onClick={() => {
                setConflictModalOpen(false);
                if (pendingPayload) submitPayload(pendingPayload, true);
              }}
            >
              Tetap Simpan (Override)
            </Button>
          </div>
        </div>
      </Modal>
    </form>
  );
}
