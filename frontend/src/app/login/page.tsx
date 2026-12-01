'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/ToastProvider';
import { Button } from '@/components/ui/Button';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email, password);
      showToast({ type: 'success', title: 'Login Berhasil', message: 'Selamat datang di OPERASIONAL KERMA.' });
      router.replace('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-kerma-hero px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#C5A45B]/30 bg-white shadow-2xl overflow-hidden">
        <div className="bg-[#0F1D32] px-6 pt-6 pb-5 text-center text-white border-b-4 border-[#C5A45B]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo-vertical-dark.png"
            alt="Operasional Kerma — Aplikasi Operasional Kerja Sama"
            className="mx-auto h-44 w-auto object-contain"
          />
          <p className="mt-2 text-[11px] font-medium tracking-wide text-slate-300">
            Sistem Informasi Manajemen Kegiatan Kerja Sama
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Dinas</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@kerma.go.id"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#1D3557] focus:outline-none focus:ring-2 focus:ring-[#1D3557]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#1D3557] focus:outline-none focus:ring-2 focus:ring-[#1D3557]/20"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" className="w-full py-2.5" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Memverifikasi...
              </>
            ) : (
              'Masuk ke Sistem'
            )}
          </Button>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-700 mb-2">Akun Pengujian Lokal (Seed Data):</p>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => quickFill('admin@kerma.go.id', 'Admin123!')}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#14243A] hover:border-[#C5A45B]"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => quickFill('staf@kerma.go.id', 'Staf123!')}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#14243A] hover:border-[#C5A45B]"
              >
                Staf
              </button>
              <button
                type="button"
                onClick={() => quickFill('kabid@kerma.go.id', 'Kabid123!')}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-[#14243A] hover:border-[#C5A45B]"
              >
                Kabid
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
