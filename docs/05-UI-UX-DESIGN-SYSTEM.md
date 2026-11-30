# UI/UX Design System — OPERASIONAL KERMA

## Karakter Desain
**Professional Military Administrative System — Modern Enterprise Dashboard**  
Tegas, terstruktur, berwibawa, memiliki hirarki visual tinggi untuk pengambilan keputusan operasional, dengan kepadatan informasi yang nyaman dibaca.

## Palet Warna Resmi
| Token | Hex | Penggunaan |
|---|---|---|
| Deep Navy | `#14243A` | Sidebar utama, header penekanan tinggi, branding institusi |
| Dark Blue | `#1D3557` | Tombol aksi primer, elemen interaktif utama, kartu sorotan |
| Slate | `#64748B` | Teks sekunder, label metadata, ikon netral |
| White | `#FFFFFF` | Permukaan kartu, tabel, modal, form input |
| Light Background | `#F4F6F9` | Latar kanvas utama aplikasi |
| Gold Accent | `#C5A45B` | Aksen kehormatan/aktif di sidebar, garis aksen header, badge khusus |
| Green | `#16A34A` | Status selesai / disetujui / siap / laporan lengkap |
| Amber | `#D97706` | Peringatan, menunggu review, perlu revisi, persiapan |
| Red | `#DC2626` | Dibatalkan, konflik jadwal, peringatan kritis |

## Struktur Layout
- **Fixed Left Sidebar** (lebar `260px` pada desktop, drawer responsif pada mobile) berwarna Deep Navy `#14243A` dengan navigasi berbasis permission pengguna.
- **Sticky Top Navigation Bar** (`64px`) berisi Breadcrumb dinamis, Global Search, Notifikasi Operasional (Bell), dan Profil User + Role Badge.
- **Main Content Area** di atas latar `#F4F6F9` dengan padding konsisten, kartu putih berbingkai halus (`border-slate-200`), dan tipografi bersih berbahasa Indonesia.
