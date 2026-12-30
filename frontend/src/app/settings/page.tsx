'use client';

import React, { useEffect, useState } from 'react';
import { Save, Settings as SettingsIcon, DatabaseBackup } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { apiFetch } from '@/lib/api';

export default function SettingsPage() {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    organizationName: 'Direktorat Kerja Sama Strategis',
    systemTitle: 'OPERASIONAL KERMA',
    upcomingReminderDays: 7,
    maxUploadSizeMb: 25,
    archiveCategories: [] as string[],
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ success: boolean; data: typeof form }>('/settings').then((res) => {
      if (res.data) setForm(res.data);
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organizationName.trim() || !form.upcomingReminderDays || !form.maxUploadSizeMb) {
      showToast({
        type: 'error',
        title: 'Validasi Form',
        message: 'Semua kolom pengaturan tidak boleh kosong.',
      });
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/settings', { method: 'PUT', body: JSON.stringify(form) });
      showToast({ type: 'success', title: 'Tersimpan', message: 'Pengaturan sistem berhasil diperbarui.' });
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-[#14243A]">
            <SettingsIcon className="h-5 w-5 text-[#C5A45B]" /> Pengaturan Sistem
          </h1>
          <p className="text-xs text-slate-500">Konfigurasi identitas instansi, batas pengingat kegiatan, dan keamanan dokumen.</p>
        </div>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold text-[#14243A]">Konfigurasi Operasional</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Instansi / Satuan Kerja *</label>
                <input
                  required
                  value={form.organizationName}
                  onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Ambang Pengingat Mendatang (Hari) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={60}
                    value={form.upcomingReminderDays}
                    onChange={(e) => setForm({ ...form, upcomingReminderDays: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Maksimum Ukuran Upload (MB) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={100}
                    value={form.maxUploadSizeMb}
                    onChange={(e) => setForm({ ...form, maxUploadSizeMb: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={saving} loadingText="Menyimpan...">
                  <Save className="h-4 w-4" /> Simpan Pengaturan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#14243A]">
              <DatabaseBackup className="h-4 w-4 text-[#1D3557]" /> Keamanan & Strategi Backup
            </h2>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-600">
            <p>• Seluruh dokumen tersimpan di penyimpanan privat dan tidak pernah terekspos melalui URL publik.</p>
            <p>• Tidak ada integrasi AI eksternal atau pengiriman dokumen organisasi ke pihak ketiga.</p>
            <p>• Backup database PostgreSQL harian direkomendasikan menggunakan <code>pg_dump -Fc ops_kerma &gt; backup.dump</code> serta sinkronisasi folder <code>backend/uploads</code> atau bucket S3.</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
