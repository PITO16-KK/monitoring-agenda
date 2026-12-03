import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RISET — Kalender Kegiatan | PT Pupuk Kujang',
  description: 'Sistem Monitoring Kegiatan Berbasis Bagian — Departemen Riset PT Pupuk Kujang',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Red+Hat+Mono:wght@500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-background text-on-surface font-body antialiased selection:bg-soft-green selection:text-on-soft-green">
        {children}
      </body>
    </html>
  );
}
