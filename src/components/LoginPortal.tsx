'use client';

import React, { useRef, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  LogIn,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import SessionExpiredModal from '@/components/SessionExpiredModal';

interface LoginPortalProps {
  agendaCount: number;
  initialDeniedEmail?: string | null;
  initialExpired?: boolean;
  initialError?: string | null;
}

type PortalView = 'login' | 'verifying' | 'denied';

function CompactBrandHeader() {
  return (
    <header className="flex items-center justify-center sm:justify-start gap-sm">
      <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
        <CalendarDays className="w-4 h-4" />
      </div>
      <div className="flex flex-col">
        <span className="font-headline text-title-sm text-on-surface">
          RISET — Activity Calendar
        </span>
        <span className="text-label-md text-muted-text">PT Pupuk Kujang</span>
      </div>
    </header>
  );
}

function MiniatureCalendarPreview({ agendaCount }: { agendaCount: number }) {
  return (
    <div className="bg-surface text-on-surface rounded-xl border border-primary-deep-border p-lg shadow-xl flex flex-col gap-md">
      {/* Mini App Header */}
      <div className="flex items-center justify-between gap-md pb-md border-b border-border flex-wrap">
        <div className="flex items-center gap-sm">
          <span className="text-title-sm text-on-surface">Desember 2026</span>
          <span className="px-sm py-0.5 rounded bg-soft-green text-on-soft-green text-label-sm">
            {agendaCount > 0 ? `${agendaCount} Agenda` : '24 Agenda'}
          </span>
        </div>
        <span className="text-label-md text-muted-text">Departemen Riset</span>
      </div>

      {/* Mini Calendar Grid */}
      <div className="grid grid-cols-7 border border-border rounded-lg overflow-hidden bg-surface">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum'].map((d) => (
          <div
            key={d}
            className="py-xs px-sm bg-surface-subtle border-b border-r border-border text-center text-label-md text-muted-text"
          >
            {d}
          </div>
        ))}
        <div className="py-xs px-sm bg-weekend-bg border-b border-r border-border text-center text-label-md text-muted-text">
          Sab
        </div>
        <div className="py-xs px-sm bg-weekend-bg border-b border-border text-center text-label-md text-muted-text">
          Min
        </div>

        {/* Week 1 (Dec 7 - Dec 13) */}
        <div className="min-h-20 p-xs border-b border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">7</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-green border border-soft-green-border text-on-soft-green text-label-md truncate">
            Rekapitulasi Data
          </div>
        </div>
        <div className="min-h-20 p-xs border-b border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">8</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-green border border-soft-green-border text-on-soft-green text-label-md truncate">
            Rekapitulasi Data
          </div>
          <div className="px-1.5 py-0.5 rounded bg-soft-blue border border-soft-blue-border text-on-soft-blue text-label-md truncate">
            Uji Pupuk Organik
          </div>
        </div>
        <div className="min-h-20 p-xs border-b border-r border-border bg-surface-hover flex flex-col gap-1">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-on-primary font-mono text-mono-sm">
            9
          </span>
          <div className="px-1.5 py-0.5 rounded bg-soft-green border border-soft-green-border text-on-soft-green text-label-md truncate">
            Rekapitulasi Data
          </div>
          <div className="px-1.5 py-0.5 rounded bg-soft-blue border border-soft-blue-border text-on-soft-blue text-label-md truncate">
            Uji Pupuk Organik
          </div>
        </div>
        <div className="min-h-20 p-xs border-b border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">10</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-green border border-soft-green-border text-on-soft-green text-label-md truncate">
            Rekapitulasi Data
          </div>
        </div>
        <div className="min-h-20 p-xs border-b border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">11</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-amber border border-soft-amber-border text-on-soft-amber text-label-md truncate">
            Sampling Lahan B
          </div>
        </div>
        <div className="min-h-20 p-xs border-b border-r border-border bg-weekend-bg flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">12</span>
        </div>
        <div className="min-h-20 p-xs border-b border-border bg-weekend-bg flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">13</span>
        </div>

        {/* Week 2 (Dec 14 - Dec 20) */}
        <div className="min-h-[76px] p-xs border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">14</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-lavender border border-soft-lavender-border text-on-soft-lavender text-label-md truncate">
            Audit Anggaran
          </div>
        </div>
        <div className="min-h-[76px] p-xs border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">15</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-lavender border border-soft-lavender-border text-on-soft-lavender text-label-md truncate">
            Audit Anggaran
          </div>
        </div>
        <div className="min-h-[76px] p-xs border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">16</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-blue border border-soft-blue-border text-on-soft-blue text-label-md truncate">
            Analisis Kadar N
          </div>
        </div>
        <div className="min-h-[76px] p-xs border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">17</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-amber border border-soft-amber-border text-on-soft-amber text-label-md truncate">
            Kalibrasi Alat
          </div>
        </div>
        <div className="min-h-[76px] p-xs border-r border-border flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">18</span>
          <div className="px-1.5 py-0.5 rounded bg-soft-green border border-soft-green-border text-on-soft-green text-label-md truncate">
            Laporan Bulanan
          </div>
        </div>
        <div className="min-h-[76px] p-xs border-r border-border bg-weekend-bg flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">19</span>
        </div>
        <div className="min-h-[76px] p-xs bg-weekend-bg flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-muted-text">20</span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPortal({
  agendaCount,
  initialDeniedEmail = null,
  initialExpired = false,
  initialError = null,
}: LoginPortalProps) {
  const [view, setView] = useState<PortalView>(initialDeniedEmail ? 'denied' : 'login');
  const [expiredDialogOpen, setExpiredDialogOpen] = useState(Boolean(initialExpired));
  const [loginEmail, setLoginEmail] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState('');
  const [deniedEmail, setDeniedEmail] = useState(
    initialDeniedEmail || 'rahmat.eksternal@gmail.com'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialError ? 'Autentikasi gagal diselesaikan. Silakan coba kembali.' : null
  );
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const authenticateWithEmail = async (email: string) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setErrorMsg('Masukkan alamat email pegawai Anda.');
      return;
    }

    setErrorMsg(null);
    setVerifyingEmail(trimmed);
    setView('verifying');

    try {
      const [res] = await Promise.all([
        fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: trimmed }),
        }),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);

      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        email?: string;
        error?: string;
      };

      if (res.ok && data.ok) {
        window.location.assign('/');
        return;
      }

      if (res.status === 403 && data.code === 'ACCESS_DENIED') {
        setDeniedEmail(data.email || trimmed);
        setView('denied');
        return;
      }

      setErrorMsg(data.error || 'Gagal memverifikasi akun.');
      setView('login');
    } catch {
      setErrorMsg('Terjadi gangguan koneksi saat memverifikasi akun.');
      setView('login');
    }
  };

  if (view === 'verifying') {
    return (
      <div className="min-h-screen flex flex-col justify-between p-2xl bg-background text-on-surface">
        <CompactBrandHeader />

        <main className="w-full max-w-md mx-auto my-auto py-2xl">
          <div className="bg-surface border border-border rounded-xl p-3xl flex flex-col items-center text-center gap-lg shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-soft-green border border-soft-green-border text-primary flex items-center justify-center">
              <CalendarCheck2 className="w-6 h-6" />
            </div>

            <div className="flex items-center justify-center" aria-label="Memverifikasi akun">
              <svg className="w-7 h-7 animate-spin text-primary" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-20"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="2.5"
                />
                <path
                  className="opacity-90"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v2.5A5.5 5.5 0 006.5 12H4z"
                />
              </svg>
            </div>

            <div className="flex flex-col gap-xs">
              <h1 className="font-headline text-headline-md text-on-surface">
                Memverifikasi akun Anda...
              </h1>
              <p className="text-body-sm text-muted-text text-balance">
                Mohon tunggu, sistem sedang memeriksa hak akses akun Anda.
              </p>
            </div>

            <div className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-subtle border border-border max-w-full">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              <span className="text-label-md text-on-surface truncate">{verifyingEmail}</span>
            </div>
          </div>
        </main>

        <footer className="text-center text-label-md text-muted-text">
          Departemen Riset · PT Pupuk Kujang
        </footer>
      </div>
    );
  }

  if (view === 'denied') {
    return (
      <div className="min-h-screen flex flex-col justify-between p-2xl bg-background text-on-surface">
        <CompactBrandHeader />

        <main className="w-full max-w-md mx-auto my-auto py-2xl">
          <div className="bg-surface border border-border rounded-xl p-3xl flex flex-col items-center text-center gap-lg shadow-sm">
            <div className="w-12 h-12 rounded-full bg-surface-subtle border border-border text-muted-text flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>

            <div className="flex flex-col gap-xs">
              <h1 className="font-headline text-headline-md text-on-surface">
                Akses belum tersedia.
              </h1>
              <p className="text-body-sm text-muted-text">
                Akun Anda belum terdaftar atau tidak memiliki akses ke sistem monitoring kegiatan
                pegawai.
              </p>
            </div>

            <div className="w-full flex items-center justify-center gap-sm px-md py-sm rounded-lg bg-surface-subtle border border-border">
              <Mail className="w-4 h-4 text-muted-text shrink-0" />
              <span className="text-label-lg text-on-surface truncate">{deniedEmail}</span>
            </div>

            <div className="w-full flex flex-col gap-sm">
              <button
                type="button"
                onClick={() => {
                  setLoginEmail('');
                  setView('login');
                  setTimeout(() => emailInputRef.current?.focus(), 0);
                }}
                className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change"
              >
                <span className="text-label-lg">Gunakan Akun Lain</span>
              </button>
              <button
                type="button"
                onClick={() => setView('login')}
                className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-surface border border-border text-on-surface hover:bg-surface-subtle transition-colors duration-state-change"
              >
                <span className="text-label-lg">Kembali ke Halaman Login</span>
              </button>
            </div>

            <div className="w-full pt-lg border-t border-border">
              <p className="text-label-md text-muted-text">
                Hubungi administrator Departemen Riset untuk mendapatkan bantuan akses.
              </p>
            </div>
          </div>
        </main>

        <footer className="text-center text-label-md text-muted-text">
          Departemen Riset · PT Pupuk Kujang
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface">
      {/* Left Section (~55% Desktop): Deep Forest Green Brand & Miniature Calendar Preview */}
      <section
        aria-label="Pratinjau Aplikasi RISET"
        className="hidden lg:flex lg:w-[55%] bg-primary-deep text-on-primary p-3xl flex-col justify-between gap-2xl"
      >
        <header className="flex items-center gap-md">
          <div className="w-10 h-10 rounded-lg bg-primary-deep-surface border border-primary-deep-border flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5 text-on-primary" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-on-primary">
              RISET — Activity Calendar
            </span>
            <span className="text-label-md text-soft-green">PT Pupuk Kujang</span>
          </div>
        </header>

        <div className="flex flex-col gap-2xl max-w-2xl my-auto">
          <div className="flex flex-col gap-md">
            <h1 className="font-headline text-headline-lg text-on-primary">
              Satu kalender. Seluruh kegiatan.
            </h1>
            <p className="text-body-md text-soft-green max-w-xl">
              Monitoring dan koordinasi agenda pekerjaan Departemen Riset dalam satu ruang kerja.
            </p>
          </div>

          <MiniatureCalendarPreview agendaCount={agendaCount} />
        </div>

        <footer className="flex items-center justify-between text-label-md text-soft-green">
          <span>Departemen Riset · PT Pupuk Kujang</span>
          <span className="font-mono text-mono-sm">v2.4 Internal</span>
        </footer>
      </section>

      {/* Right Section (~45% Desktop): Clean White Authentication Area */}
      <main className="w-full lg:w-[45%] bg-surface flex-1 flex flex-col justify-between p-2xl lg:p-3xl">
        {/* Mobile Compact Branding */}
        <div className="flex lg:hidden items-center gap-sm pb-lg border-b border-border">
          <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-title-sm text-on-surface">
              RISET — Activity Calendar
            </span>
            <span className="text-label-md text-muted-text">
              Departemen Riset · PT Pupuk Kujang
            </span>
          </div>
        </div>

        {/* Centered Login Container */}
        <div className="w-full max-w-sm mx-auto my-auto py-2xl flex flex-col gap-2xl">
          <div className="flex flex-col gap-sm">
            <span className="text-label-sm uppercase tracking-wider text-primary">
              PORTAL INTERNAL PEGAWAI
            </span>
            <h2 className="font-headline text-headline-lg text-on-surface">
              Selamat datang kembali.
            </h2>
            <p className="text-body-md text-muted-text">
              Masuk menggunakan akun pegawai yang telah terdaftar untuk mengakses kalender kegiatan.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-md rounded-lg bg-error/10 border border-error/25 text-body-sm text-error"
            >
              {errorMsg}
            </div>
          )}

          {/* Employee Account Login Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              authenticateWithEmail(loginEmail);
            }}
            className="flex flex-col gap-md"
          >
            <div className="flex flex-col gap-xs">
              <label htmlFor="portal-login-email" className="text-label-lg text-on-surface">
                Email Pegawai
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted-text absolute left-md top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={emailInputRef}
                  id="portal-login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@pupuk-kujang.co.id"
                  className="w-full pl-10 pr-md py-md rounded-lg border border-border bg-surface text-body-md text-on-surface placeholder:text-muted-text focus:border-primary focus:ring-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-sm px-xl py-md rounded-lg bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change shadow-sm"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span className="text-title-sm">Masuk ke Portal</span>
            </button>
          </form>

          <div className="border-t border-border" />

          {/* Security Info */}
          <div className="flex flex-col gap-md">
            <div className="flex items-start gap-md p-md rounded-lg bg-surface-subtle border border-border">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-xs">
                <p className="text-body-sm text-on-surface">
                  Hanya akun pegawai yang terdaftar dapat mengakses sistem.
                </p>
                <p className="text-label-md text-muted-text">
                  Mengalami kendala akses? Hubungi administrator.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Copyright Footer */}
        <footer className="pt-lg border-t border-border lg:border-t-0 flex flex-col sm:flex-row items-center justify-between gap-sm text-label-md text-muted-text">
          <span>© 2026 PT Pupuk Kujang · Departemen Riset</span>
          <span>Hak cipta dilindungi</span>
        </footer>
      </main>

      <SessionExpiredModal
        open={expiredDialogOpen}
        onConfirmLogin={() => {
          setExpiredDialogOpen(false);
          setTimeout(() => emailInputRef.current?.focus(), 0);
        }}
      />
    </div>
  );
}
