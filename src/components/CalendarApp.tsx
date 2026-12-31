'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  History,
  Layers,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sprout,
  UserCheck,
  X,
} from 'lucide-react';
import type { Agenda, AgendaStatus, BootstrapResponse, Employee, Section } from '@/types/agenda';
import type { DirectorySnapshot } from '@/lib/directory';
import {
  formatDateISO,
  formatNowTimestampID,
  getInitials,
  getSectionStyle,
  MONTH_NAMES_ID,
  parseDate,
  TODAY_STR,
} from '@/lib/mock-data';
import { AGENDA_SORT_OPTIONS, type AgendaSortMode, isIsoDateString } from '@/lib/agenda-sort';
import CalendarGrid, { type ViewMode } from '@/components/CalendarGrid';
import WeeklyDeadlineView from '@/components/WeeklyDeadlineView';
import ActivityModal from '@/components/ActivityModal';
import SectionsModal from '@/components/SectionsModal';
import LogoutModal from '@/components/LogoutModal';
import SessionExpiredModal from '@/components/SessionExpiredModal';

type NavMode = 'kalender' | 'agenda-saya' | 'riwayat';

const LOCAL_MOCK_KEY = 'riset_next_mock_agendas_v1';

interface CalendarAppProps {
  initialUser: Employee;
  initialIsAdmin?: boolean;
  initialSnapshot: DirectorySnapshot;
  initialTodayIso?: string;
}

export default function CalendarApp({
  initialUser,
  initialIsAdmin = false,
  initialSnapshot,
  initialTodayIso,
}: CalendarAppProps) {
  const resolvedInitialToday = isIsoDateString(initialTodayIso) ? initialTodayIso : TODAY_STR;
  const initialDateObj = parseDate(resolvedInitialToday);

  const [todayIso, setTodayIso] = useState<string>(resolvedInitialToday);
  const [sections, setSections] = useState<Section[]>(initialSnapshot.sections);
  const [employees, setEmployees] = useState<Employee[]>(initialSnapshot.employees);
  const [agendas, setAgendas] = useState<Agenda[]>(initialSnapshot.agendas);
  const [dataSource, setDataSource] = useState<'google-sheets' | 'mock'>(initialSnapshot.source);
  const [googleFormUrl, setGoogleFormUrl] = useState(initialSnapshot.googleFormUrl);

  const [currentUser, setCurrentUser] = useState<Employee>(initialUser);
  const [isAdmin, setIsAdmin] = useState<boolean>(initialIsAdmin);
  const [currentYear, setCurrentYear] = useState<number>(initialDateObj.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(initialDateObj.getMonth());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    isIsoDateString(initialTodayIso) ? initialTodayIso : '2026-12-09'
  );
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [activeNavMode, setActiveNavMode] = useState<NavMode>('kalender');

  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<AgendaSortMode>('deadline-asc');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sectionsModalOpen, setSectionsModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);
  const [activeModalAgendaId, setActiveModalAgendaId] = useState<string | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3400);
  }, []);

  const syncBootstrap = useCallback(
    async (withToast = false) => {
      setIsSyncing(true);
      try {
        const res = await fetch('/api/bootstrap', { cache: 'no-store' });
        const data = (await res.json()) as BootstrapResponse & { code?: string; error?: string };

        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (res.status === 403) {
          window.location.assign(`/login?denied=1&email=${encodeURIComponent(currentUser.email)}`);
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal mengambil data dari server.');
        }

        setDataSource(data.source);
        if (data.googleFormUrl) setGoogleFormUrl(data.googleFormUrl);
        if (Array.isArray(data.sections) && data.sections.length > 0) setSections(data.sections);
        if (Array.isArray(data.employees) && data.employees.length > 0) {
          setEmployees(data.employees);
        }
        if (data.currentUser) {
          setCurrentUser(data.currentUser);
        }
        if (typeof data.isAdmin === 'boolean') {
          setIsAdmin(data.isAdmin);
        }

        if (data.source === 'google-sheets') {
          setAgendas(data.agendas);
          if (withToast) {
            showToast(`Sinkronisasi berhasil (${data.agendas.length} agenda dari Google Sheets).`);
          }
        } else {
          // Mode mock: pertahankan perubahan lokal bila sudah ada di localStorage
          let localLoaded = false;
          try {
            const raw = localStorage.getItem(LOCAL_MOCK_KEY);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed) && parsed.length > 0) {
                setAgendas(parsed);
                localLoaded = true;
              }
            }
          } catch {
            // ignore storage errors
          }
          if (!localLoaded) setAgendas(data.agendas);
          if (data.warning) {
            showToast(data.warning);
          } else if (withToast) {
            showToast('Data diperbarui (Mode Mock Lokal — isi Service Account di .env.local untuk Google Sheets live).');
          }
        }
      } catch (err) {
        if (withToast) {
          showToast(err instanceof Error ? err.message : 'Gagal sinkronisasi data.');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [currentUser.email, showToast]
  );

  useEffect(() => {
    setTodayIso(formatNowTimestampID().isoDate);
    if (initialSnapshot.source === 'mock') {
      try {
        const raw = localStorage.getItem(LOCAL_MOCK_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setAgendas(parsed);
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    if (initialSnapshot.warning) {
      showToast(initialSnapshot.warning);
    }
  }, [initialSnapshot.source, initialSnapshot.warning, showToast]);

  // Close notification popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const getSectionById = useCallback(
    (sectionId: string): Section =>
      sections.find((s) => s.id === sectionId) || {
        id: sectionId || 'sec-unknown',
        name: 'Bagian Tidak Diketahui',
        color: '#3C4A42',
        backgroundColor: '#F0F3F1',
        isActive: false,
      },
    [sections]
  );

  const getEmployeeById = useCallback(
    (employeeId: string): Employee | null =>
      employees.find((e) => e.id === employeeId) || null,
    [employees]
  );

  const currentUserSection = useMemo(() => {
    if (!currentUser.sectionId) {
      return {
        id: 'sec-viewer',
        name: 'Departemen Riset',
        color: '#12503B',
        backgroundColor: '#E4F0E8',
        isActive: true,
      };
    }
    return getSectionById(currentUser.sectionId);
  }, [currentUser, getSectionById]);

  const isActualOwner = useCallback(
    (agenda: Agenda | null): boolean => {
      if (!agenda || !currentUser || !currentUser.isActive) return false;
      if (currentUser.id.startsWith('viewer:')) return false;
      if (agenda.employeeId !== currentUser.id) return false;
      const emp = getEmployeeById(agenda.employeeId);
      const secExists = sections.some((s) => s.id === agenda.sectionId);
      return Boolean(emp && emp.isActive && secExists);
    },
    [currentUser, getEmployeeById, sections]
  );

  const canEditAgenda = useCallback(
    (agenda: Agenda | null): boolean => {
      if (!agenda) return false;
      if (isAdmin) return sections.some((s) => s.id === agenda.sectionId);
      return isActualOwner(agenda);
    },
    [isAdmin, isActualOwner, sections]
  );

  const activeSections = useMemo(() => sections.filter((s) => s.isActive), [sections]);

  const monthOptions = useMemo(() => {
    const opts: { y: number; m: number }[] = [];
    for (let offset = -2; offset <= 12; offset++) {
      const d = new Date(2026, 9 + offset, 1);
      opts.push({ y: d.getFullYear(), m: d.getMonth() });
    }
    if (!opts.some((o) => o.y === currentYear && o.m === currentMonth)) {
      opts.push({ y: currentYear, m: currentMonth });
      opts.sort((a, b) => a.y - b.y || a.m - b.m);
    }
    return opts;
  }, [currentYear, currentMonth]);

  const periodAgendas = useMemo(() => {
    const startStr = formatDateISO(new Date(currentYear, currentMonth, 1));
    const endStr = formatDateISO(new Date(currentYear, currentMonth + 1, 0));
    return agendas.filter((a) => a.targetEndDate >= startStr && a.startDate <= endStr);
  }, [agendas, currentYear, currentMonth]);

  const filteredAgendas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agendas.filter((agenda) => {
      if (activeNavMode === 'agenda-saya' && agenda.employeeId !== currentUser?.id) return false;
      if (activeNavMode === 'riwayat' && agenda.status !== 'Selesai') return false;
      if (sectionFilter !== 'all' && agenda.sectionId !== sectionFilter) return false;
      if (statusFilter !== 'all' && agenda.status !== statusFilter) return false;
      if (q) {
        const sec = getSectionById(agenda.sectionId);
        const hit =
          agenda.title.toLowerCase().includes(q) ||
          sec.name.toLowerCase().includes(q) ||
          agenda.id.toLowerCase().includes(q) ||
          (agenda.location || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [agendas, activeNavMode, currentUser, sectionFilter, statusFilter, searchQuery, getSectionById]);

  const myActiveCount = useMemo(
    () => agendas.filter((a) => a.employeeId === currentUser?.id && a.status !== 'Selesai').length,
    [agendas, currentUser]
  );

  const activeModalAgenda = useMemo(
    () => agendas.find((a) => a.id === activeModalAgendaId) || null,
    [agendas, activeModalAgendaId]
  );

  const handleSelectNav = (mode: NavMode) => {
    setActiveNavMode(mode);
    setSectionFilter('all');
    setStatusFilter(mode === 'riwayat' ? 'Selesai' : 'all');
    setSidebarOpen(false);
  };

  const handleNavigateMonth = (delta: number) => {
    let m = currentMonth + delta;
    let y = currentYear;
    if (m < 0) {
      m = 11;
      y--;
    } else if (m > 11) {
      m = 0;
      y++;
    }
    setCurrentMonth(m);
    setCurrentYear(y);
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDateStr(iso);
    const d = parseDate(iso);
    if (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth) {
      setCurrentYear(d.getFullYear());
      setCurrentMonth(d.getMonth());
    }
  };

  const handleOpenDateDayView = (iso: string) => {
    handleSelectDate(iso);
    setViewMode('day');
  };

  const handleShiftSelectedDay = (delta: number) => {
    const d = parseDate(selectedDateStr);
    d.setDate(d.getDate() + delta);
    const iso = formatDateISO(d);
    setSelectedDateStr(iso);
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth());
  };

  const handleGoToToday = () => {
    const d = parseDate(todayIso);
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth());
    setSelectedDateStr(todayIso);
  };

  const handleSaveAgendaStatus = async (
    agendaId: string,
    newStatus: AgendaStatus,
    docUrl: string | null
  ) => {
    const target = agendas.find((a) => a.id === agendaId);
    if (!target || !canEditAgenda(target)) {
      showToast('Anda tidak memiliki izin untuk mengubah agenda ini.');
      return;
    }

    setIsSaving(true);
    try {
      if (dataSource === 'google-sheets') {
        const res = await fetch(`/api/agendas/${encodeURIComponent(agendaId)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: newStatus,
            documentationUrl: docUrl,
          }),
        });
        const data = await res.json();
        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal menyimpan ke Google Sheets.');
        }
        setAgendas((prev) => prev.map((a) => (a.id === agendaId ? data.agenda : a)));
      } else {
        // Fallback Mode Mock Lokal
        const ts = formatNowTimestampID();
        const updatedList = agendas.map((a) => {
          if (a.id !== agendaId) return a;
          return {
            ...a,
            status: newStatus,
            actualEndDate: newStatus === 'Selesai' ? a.actualEndDate || ts.isoDate : null,
            documentationUrl: newStatus === 'Selesai' ? docUrl : null,
            updatedAt: ts.full,
          };
        });
        setAgendas(updatedList);
        try {
          localStorage.setItem(LOCAL_MOCK_KEY, JSON.stringify(updatedList));
        } catch {
          // ignore
        }
      }

      // Pastikan agenda Selesai tetap tampil di kalender dengan ikon centang
      if (newStatus === 'Selesai' && statusFilter !== 'all' && statusFilter !== 'Selesai') {
        setStatusFilter('all');
      }

      setActiveModalAgendaId(null);
      if (newStatus === 'Selesai' && docUrl) {
        showToast(
          dataSource === 'google-sheets'
            ? 'Status Selesai & link dokumentasi tersimpan di Google Sheets.'
            : 'Status Selesai & link dokumentasi berhasil disimpan.'
        );
      } else if (newStatus === 'Selesai') {
        showToast('Agenda ditandai Selesai dan tetap ditampilkan di kalender.');
      } else {
        showToast('Status agenda berhasil diperbarui.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-on-surface/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-surface border-r border-border flex flex-col justify-between transform transition-transform duration-surface-enter lg:static lg:translate-x-0 lg:min-h-screen shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col">
          {/* Brand */}
          <div className="px-xl py-lg border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-md">
              <div className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
                <Sprout className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-on-surface leading-tight">
                  RISET
                </span>
                <span className="text-label-md text-muted-text leading-tight">
                  Activity Calendar
                </span>
              </div>
            </div>
            <button
              type="button"
              className="lg:hidden p-xs rounded text-muted-text hover:bg-surface-subtle"
              aria-label="Tutup menu"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary CTA: Tambah Agenda */}
          <div className="px-lg pt-lg pb-md">
            <a
              href={googleFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => showToast('Membuka Google Form pengajuan agenda baru...')}
              className="w-full inline-flex items-center justify-center gap-sm px-lg py-md rounded bg-primary text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 transition-colors duration-state-change"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="text-label-lg">Tambah Agenda</span>
            </a>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Navigasi utama" className="px-md py-sm flex flex-col gap-xs">
            <button
              type="button"
              onClick={() => handleSelectNav('kalender')}
              className={`w-full flex items-center gap-md px-md py-sm rounded transition-colors duration-state-change text-left ${
                activeNavMode === 'kalender'
                  ? 'bg-soft-green text-on-soft-green'
                  : 'text-muted-text hover:bg-surface-subtle hover:text-on-surface'
              }`}
            >
              <CalendarDays className="w-4 h-4 shrink-0" />
              <span className={activeNavMode === 'kalender' ? 'text-label-lg' : 'text-body-sm'}>
                Kalender Kegiatan
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('agenda-saya')}
              className={`w-full flex items-center justify-between gap-md px-md py-sm rounded transition-colors duration-state-change text-left ${
                activeNavMode === 'agenda-saya'
                  ? 'bg-soft-green text-on-soft-green'
                  : 'text-muted-text hover:bg-surface-subtle hover:text-on-surface'
              }`}
            >
              <span className="flex items-center gap-md">
                <UserCheck className="w-4 h-4 shrink-0" />
                <span className={activeNavMode === 'agenda-saya' ? 'text-label-lg' : 'text-body-sm'}>
                  Agenda Saya
                </span>
              </span>
              <span className="text-label-sm px-xs py-0.5 rounded-full bg-surface-subtle text-muted-text tabular-nums">
                {myActiveCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectNav('riwayat')}
              className={`w-full flex items-center gap-md px-md py-sm rounded transition-colors duration-state-change text-left ${
                activeNavMode === 'riwayat'
                  ? 'bg-soft-green text-on-soft-green'
                  : 'text-muted-text hover:bg-surface-subtle hover:text-on-surface'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              <span className={activeNavMode === 'riwayat' ? 'text-label-lg' : 'text-body-sm'}>
                Riwayat Kegiatan
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSectionsModalOpen(true);
                setSidebarOpen(false);
              }}
              className="w-full flex items-center gap-md px-md py-sm rounded text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change text-left"
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span className="text-body-sm">Daftar Bagian</span>
            </button>

            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setSidebarOpen(false)}
                className="mt-sm pt-sm border-t border-border w-full flex items-center justify-between gap-md px-md py-sm rounded text-primary hover:bg-soft-green/70 transition-colors duration-state-change"
              >
                <span className="flex items-center gap-md">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span className="text-label-lg">Panel Admin</span>
                </span>
                <span className="text-label-sm px-xs py-0.5 rounded-full bg-soft-green text-on-soft-green">
                  Admin
                </span>
              </Link>
            )}
          </nav>
        </div>

        {/* Bottom Authenticated User & Logout */}
        <div className="p-lg border-t border-border flex items-center justify-between gap-sm">
          <div className="flex items-center gap-md min-w-0 flex-1">
            <div
              className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0"
              style={getSectionStyle(currentUserSection)}
            >
              <span className="text-label-sm">{getInitials(currentUser.name || 'U')}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-title-sm text-on-surface truncate">
                {currentUser.name}
              </span>
              <span className="text-label-md text-muted-text truncate">
                {currentUserSection.name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title="Keluar dari akun"
            aria-label="Keluar dari akun"
            className="p-sm rounded text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface border-b border-border px-lg lg:px-2xl py-md flex items-center justify-between gap-lg">
          <div className="flex items-center gap-md min-w-0">
            <button
              type="button"
              className="lg:hidden p-sm rounded border border-border text-muted-text hover:bg-surface-subtle"
              aria-label="Buka menu navigasi"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-headline-md text-on-surface truncate">
                Kalender Kegiatan
              </h1>
              <p className="text-body-sm text-muted-text truncate">
                Pantau seluruh agenda pekerjaan antar bagian Departemen Riset dalam satu kalender.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-md shrink-0">
            {/* Sync Button */}
            <button
              type="button"
              onClick={() => syncBootstrap(true)}
              disabled={isSyncing}
              title="Sinkronkan data dari Google Sheets"
              aria-label="Sinkronkan data"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change"
              >
                <Bell className="w-4 h-4" />
                <span
                  role="status"
                  aria-label="Notifikasi baru"
                  className="w-2 h-2 rounded-full bg-primary absolute top-1.5 right-1.5"
                />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-sm w-80 bg-surface border border-border rounded-lg p-lg shadow-lg z-30">
                  <div className="flex items-center justify-between pb-sm border-b border-border mb-sm">
                    <span className="text-title-sm text-on-surface">Notifikasi Terbaru</span>
                    <span className="text-label-md text-primary">2 baru</span>
                  </div>
                  <div className="flex flex-col gap-sm">
                    <div className="p-sm rounded bg-surface-subtle">
                      <p className="text-body-sm text-on-surface">
                        Bagian <strong>Resource</strong> menambahkan agenda{' '}
                        <strong>Evaluasi Anggaran</strong> (9–11 Des).
                      </p>
                      <span className="text-label-md text-muted-text">1 jam yang lalu</span>
                    </div>
                    <div className="p-sm rounded bg-surface-subtle">
                      <p className="text-body-sm text-on-surface">
                        Agenda bagian <strong>Administrator</strong> —{' '}
                        <strong>Penyusunan Laporan Riset</strong> ditandai Selesai.
                      </p>
                      <span className="text-label-md text-muted-text">Kemarin</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Header Profile */}
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              title="Keluar dari akun"
              className="hidden sm:flex items-center gap-sm pl-md border-l border-border text-left hover:opacity-85 transition-opacity"
            >
              <div
                className="w-8 h-8 rounded-full border flex items-center justify-center"
                style={getSectionStyle(currentUserSection)}
              >
                <span className="text-label-sm">{getInitials(currentUser.name || 'U')}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-label-lg text-on-surface leading-tight">
                  {currentUser.name}
                </span>
                <span className="text-label-md text-muted-text leading-tight">
                  {currentUserSection.name} • Login aktif
                </span>
              </div>
            </button>
          </div>
        </header>

        {/* Full-Width Calendar Main */}
        <main className="flex-1 flex flex-col gap-lg p-lg lg:p-2xl min-w-0">
          {/* Active Scope Notice (Agenda Saya / Riwayat) */}
          {activeNavMode !== 'kalender' && (
            <div className="flex items-center justify-between gap-md px-lg py-sm rounded-lg bg-soft-green/60 border border-soft-green-border text-on-soft-green">
              <div className="flex items-center gap-sm min-w-0">
                <Filter className="w-4 h-4 shrink-0" />
                <span className="text-body-sm truncate">
                  {activeNavMode === 'agenda-saya'
                    ? `Menampilkan Agenda Saya (${currentUser?.name}). Hanya agenda yang menjadi tanggung jawab Anda yang ditampilkan.`
                    : 'Menampilkan Riwayat Kegiatan dengan status Selesai.'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectNav('kalender')}
                className="text-label-lg text-primary hover:underline shrink-0"
              >
                Kembali ke Semua Agenda
              </button>
            </div>
          )}

          {/* Single-Row / Responsive Horizontal Calendar Toolbar */}
          <section
            aria-label="Kontrol Kalender"
            className="flex flex-wrap items-center justify-between gap-sm"
          >
            {/* Left Group */}
            <div className="flex flex-wrap items-center gap-sm">
              <div className="inline-flex items-center bg-surface border border-border rounded overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavigateMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="p-sm text-muted-text hover:bg-surface-subtle hover:text-on-surface border-r border-border transition-colors duration-state-change"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  aria-label="Pilih bulan dan tahun"
                  value={`${currentYear}-${currentMonth}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-').map(Number);
                    setCurrentYear(y);
                    setCurrentMonth(m);
                  }}
                  className="border-0 bg-surface text-title-sm text-on-surface py-xs pl-sm pr-7 focus:ring-0 cursor-pointer whitespace-nowrap"
                >
                  {monthOptions.map((o) => (
                    <option key={`${o.y}-${o.m}`} value={`${o.y}-${o.m}`}>
                      {MONTH_NAMES_ID[o.m]} {o.y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleNavigateMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="p-sm text-muted-text hover:bg-surface-subtle hover:text-on-surface border-l border-border transition-colors duration-state-change"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleGoToToday}
                className="inline-flex items-center justify-center gap-xs px-md py-sm rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <span className="text-label-lg">Hari Ini</span>
              </button>

              <div
                className="inline-flex items-center bg-surface border border-border rounded p-0.5 shrink-0"
                role="group"
                aria-label="Tampilan kalender"
              >
                {(
                  [
                    ['month', 'Bulan'],
                    ['week', 'Minggu'],
                    ['day', 'Hari'],
                    ['weekly-list', 'Per Minggu'],
                  ] as [ViewMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`px-sm py-xs rounded-sm text-label-lg transition-colors duration-state-change whitespace-nowrap ${
                      viewMode === mode
                        ? 'bg-soft-green text-on-soft-green'
                        : 'text-muted-text hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Group */}
            <div className="flex flex-wrap items-center gap-sm">
              <div className="relative shrink-0">
                <Search className="w-4 h-4 text-muted-text absolute left-sm top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari agenda..."
                  className="w-40 xl:w-44 pl-8 pr-sm py-sm rounded border border-border bg-surface text-body-sm text-on-surface placeholder:text-muted-text focus:border-primary focus:ring-primary"
                />
              </div>

              <select
                aria-label="Filter berdasarkan bagian"
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer shrink-0"
              >
                <option value="all">Semua Bagian</option>
                {activeSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter berdasarkan status"
                value={statusFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStatusFilter(val);
                  if (activeNavMode === 'riwayat' && val !== 'Selesai') {
                    setActiveNavMode('kalender');
                  }
                }}
                className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer shrink-0"
              >
                <option value="all">Semua Status</option>
                <option value="Belum Dimulai">Belum Dimulai</option>
                <option value="Dalam Proses">Dalam Proses</option>
                <option value="Selesai">Selesai</option>
              </select>

              <select
                aria-label="Urutkan agenda berdasarkan"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as AgendaSortMode)}
                className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer shrink-0"
              >
                {AGENDA_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Urutkan: {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Main Calendar or Weekly Deadline List */}
          {viewMode === 'weekly-list' ? (
            <WeeklyDeadlineView
              currentYear={currentYear}
              currentMonth={currentMonth}
              todayIso={todayIso}
              agendas={filteredAgendas}
              sortMode={sortMode}
              getSectionById={getSectionById}
              onOpenAgenda={(id) => setActiveModalAgendaId(id)}
              onOpenWeekGrid={(anchorIso) => {
                handleSelectDate(anchorIso);
                setViewMode('week');
              }}
            />
          ) : (
            <CalendarGrid
              viewMode={viewMode}
              currentYear={currentYear}
              currentMonth={currentMonth}
              selectedDateStr={selectedDateStr}
              todayIso={todayIso}
              agendas={filteredAgendas}
              sortMode={sortMode}
              getSectionById={getSectionById}
              onSelectDate={handleSelectDate}
              onOpenDateDayView={handleOpenDateDayView}
              onShiftSelectedDay={handleShiftSelectedDay}
              onOpenAgenda={(id) => setActiveModalAgendaId(id)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ActivityModal
        agenda={activeModalAgenda}
        section={activeModalAgenda ? getSectionById(activeModalAgenda.sectionId) : null}
        pic={activeModalAgenda ? getEmployeeById(activeModalAgenda.employeeId) : null}
        isOwner={isActualOwner(activeModalAgenda)}
        isAdmin={isAdmin}
        isSaving={isSaving}
        onClose={() => setActiveModalAgendaId(null)}
        onSave={handleSaveAgendaStatus}
        onCopyToast={showToast}
      />

      <SectionsModal
        open={sectionsModalOpen}
        sections={sections}
        employees={employees}
        periodAgendas={periodAgendas}
        onClose={() => setSectionsModalOpen(false)}
        onFilterSection={(secId) => {
          setSectionsModalOpen(false);
          setActiveNavMode('kalender');
          setSectionFilter(secId);
          setStatusFilter('all');
        }}
      />

      <LogoutModal
        open={logoutModalOpen}
        userName={currentUser.name}
        userEmail={currentUser.email}
        isLoggingOut={isLoggingOut}
        onClose={() => setLogoutModalOpen(false)}
        onConfirmLogout={async () => {
          setIsLoggingOut(true);
          try {
            await fetch('/api/auth/logout', { method: 'POST' });
          } finally {
            window.location.assign('/login');
          }
        }}
      />

      <SessionExpiredModal
        open={sessionExpiredOpen}
        onConfirmLogin={() => window.location.assign('/login')}
      />

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-2xl right-2xl z-50 inline-flex items-center gap-sm px-lg py-md rounded-lg bg-primary text-on-primary shadow-lg max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="text-label-lg">{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
