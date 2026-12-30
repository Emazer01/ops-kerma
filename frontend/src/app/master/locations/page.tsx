'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, MapPin, Globe, Building } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Card } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Country, LocationItem, VenueItem } from '@/lib/types';

export default function MasterLocationsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canWrite = hasPermission('master:write');

  const [tab, setTab] = useState<'locations' | 'venues' | 'countries'>('locations');
  const [countries, setCountries] = useState<Country[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [locForm, setLocForm] = useState({ countryId: '', province: '', city: '' });
  const [venueForm, setVenueForm] = useState({ locationId: '', name: '', address: '' });
  const [countryForm, setCountryForm] = useState({ iso2: '', iso3: '', name: '', region: '' });

  const loadData = useCallback(async () => {
    const [cRes, lRes, vRes] = await Promise.all([
      apiFetch<{ success: boolean; data: Country[] }>('/master/countries'),
      apiFetch<{ success: boolean; data: LocationItem[] }>('/master/locations'),
      apiFetch<{ success: boolean; data: VenueItem[] }>('/master/venues'),
    ]);
    setCountries(cRes.data);
    setLocations(lRes.data);
    setVenues(vRes.data);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'locations' && (!locForm.countryId || !locForm.province.trim() || !locForm.city.trim())) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Negara, provinsi, dan kota wajib diisi.' });
      return;
    }
    if (tab === 'venues' && (!venueForm.locationId || !venueForm.name.trim() || !venueForm.address.trim())) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Lokasi, nama venue, dan alamat wajib diisi.' });
      return;
    }
    if (
      tab === 'countries' &&
      (!countryForm.iso2.trim() || !countryForm.iso3.trim() || !countryForm.name.trim() || !countryForm.region.trim())
    ) {
      showToast({ type: 'error', title: 'Validasi Form', message: 'Kode ISO2, ISO3, nama negara, dan kawasan wajib diisi.' });
      return;
    }
    try {
      if (tab === 'locations') {
        await apiFetch('/master/locations', { method: 'POST', body: JSON.stringify(locForm) });
      } else if (tab === 'venues') {
        await apiFetch('/master/venues', { method: 'POST', body: JSON.stringify(venueForm) });
      } else {
        await apiFetch('/master/countries', { method: 'POST', body: JSON.stringify(countryForm) });
      }
      showToast({ type: 'success', title: 'Berhasil', message: 'Data berhasil ditambahkan.' });
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      showToast({ type: 'error', title: 'Gagal', message: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    }
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#14243A]">Master Negara, Lokasi & Venue</h1>
            <p className="text-xs text-slate-500">Pengelolaan data kota, provinsi, negara standar internasional, dan venue kegiatan.</p>
          </div>
          {canWrite && (
            <Button
              onClick={() => {
                setLocForm({ countryId: countries[0]?.id || '', province: '', city: '' });
                setVenueForm({ locationId: locations[0]?.id || '', name: '', address: '' });
                setCountryForm({ iso2: '', iso3: '', name: '', region: '' });
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {tab === 'locations' ? 'Tambah Lokasi' : tab === 'venues' ? 'Tambah Venue' : 'Tambah Negara'}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-2 border-b border-slate-200">
          <button
            onClick={() => setTab('locations')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${
              tab === 'locations' ? 'border-[#1D3557] text-[#14243A]' : 'border-transparent text-slate-500'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" /> Lokasi Kota / Provinsi ({locations.length})
          </button>
          <button
            onClick={() => setTab('venues')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${
              tab === 'venues' ? 'border-[#1D3557] text-[#14243A]' : 'border-transparent text-slate-500'
            }`}
          >
            <Building className="h-3.5 w-3.5" /> Venue Kegiatan ({venues.length})
          </button>
          <button
            onClick={() => setTab('countries')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${
              tab === 'countries' ? 'border-[#1D3557] text-[#14243A]' : 'border-transparent text-slate-500'
            }`}
          >
            <Globe className="h-3.5 w-3.5" /> Master Negara ({countries.length})
          </button>
        </div>

        <Card>
          <div className="overflow-x-auto">
            {tab === 'locations' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Negara</th>
                    <th className="px-4 py-3 font-semibold">Provinsi / Wilayah</th>
                    <th className="px-4 py-3 font-semibold">Kota</th>
                    {canWrite && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {locations.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{l.country.name}</td>
                      <td className="px-4 py-3 text-slate-600">{l.province || '-'}</td>
                      <td className="px-4 py-3 text-slate-700">{l.city}</td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await apiFetch(`/master/locations/${l.id}`, { method: 'DELETE' });
                              loadData();
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'venues' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Nama Venue</th>
                    <th className="px-4 py-3 font-semibold">Kota / Negara</th>
                    <th className="px-4 py-3 font-semibold">Alamat</th>
                    {canWrite && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {venues.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{v.name}</td>
                      <td className="px-4 py-3 text-slate-700">{v.location ? `${v.location.city}, ${v.location.country.name}` : '-'}</td>
                      <td className="px-4 py-3 text-slate-600">{v.address || '-'}</td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await apiFetch(`/master/venues/${v.id}`, { method: 'DELETE' });
                              loadData();
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'countries' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ISO2 / ISO3</th>
                    <th className="px-4 py-3 font-semibold">Nama Negara</th>
                    <th className="px-4 py-3 font-semibold">Kawasan / Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {countries.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-slate-700">{c.iso2} / {c.iso3 || '-'}</td>
                      <td className="px-4 py-3 font-semibold text-[#14243A]">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.region || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tab === 'locations' ? 'Tambah Lokasi' : tab === 'venues' ? 'Tambah Venue' : 'Tambah Negara'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {tab === 'locations' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Negara *</label>
                <SearchableSelect
                  size="sm"
                  value={locForm.countryId}
                  onChange={(v) => setLocForm({ ...locForm, countryId: v })}
                  placeholder="-- Pilih Negara --"
                  searchPlaceholder="Cari negara..."
                  options={countries.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Provinsi / Wilayah *</label>
                <input required value={locForm.province} onChange={(e) => setLocForm({ ...locForm, province: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kota *</label>
                <input required value={locForm.city} onChange={(e) => setLocForm({ ...locForm, city: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          {tab === 'venues' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kota / Lokasi *</label>
                <SearchableSelect
                  size="sm"
                  value={venueForm.locationId}
                  onChange={(v) => setVenueForm({ ...venueForm, locationId: v })}
                  placeholder="-- Pilih Kota / Lokasi --"
                  searchPlaceholder="Cari kota atau negara..."
                  options={locations.map((l) => ({ value: l.id, label: `${l.city} (${l.country.name})` }))}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Venue *</label>
                <input required value={venueForm.name} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap *</label>
                <textarea required rows={2} value={venueForm.address} onChange={(e) => setVenueForm({ ...venueForm, address: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          {tab === 'countries' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kode ISO2 (2 huruf) *</label>
                  <input required maxLength={2} value={countryForm.iso2} onChange={(e) => setCountryForm({ ...countryForm, iso2: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kode ISO3 *</label>
                  <input required maxLength={3} value={countryForm.iso3} onChange={(e) => setCountryForm({ ...countryForm, iso3: e.target.value.toUpperCase() })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Negara *</label>
                <input required value={countryForm.name} onChange={(e) => setCountryForm({ ...countryForm, name: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kawasan / Region *</label>
                <input required value={countryForm.region} onChange={(e) => setCountryForm({ ...countryForm, region: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
