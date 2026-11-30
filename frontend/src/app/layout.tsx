import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/ToastProvider';

export const metadata: Metadata = {
  title: 'OPERASIONAL KERMA — Sistem Informasi Manajemen Kegiatan Kerja Sama',
  description: 'Aplikasi Manajemen Operasional Kegiatan Kerja Sama Dalam & Luar Negeri',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="antialiased">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
