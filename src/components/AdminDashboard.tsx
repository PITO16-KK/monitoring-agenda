'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { Agenda, AgendaStatus, BootstrapResponse, Employee, Section } from '@/types/agenda';
import type { DirectorySnapshot } from '@/lib/directory';
import {
  formatNowTimestampID,
  formatShortDateID,
  getDurationDays,
  getInitials,
  getSectionStyle,
  MONTH_SHORT_ID,
  normalizeAndValidateDocUrl,
  STATUS_STYLES,
} from '@/lib/mock-data';
import ActivityModal from '@/components/ActivityModal';
import LogoutModal from '@/components/LogoutModal';
import SessionExpiredModal from '@/components/SessionExpiredModal';

type AdminTab = 'agendas' | 'employees';

interface AdminDashboardProps {
  initialUser: Employee;
  initialSnapshot: DirectorySnapshot;
}

function parseCreatedAtMs(createdAt: string | undefined): number {
  if (!createdAt) return 0;
  const t = Date.parse(createdAt);
  return Number.isNaN(t) ? 0 : t;
}

function formatSubmittedAtID(createdAt: string | undefined): string {
  if (!createdAt) return '-';
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return createdAt;
  const day = d.getDate();
  const month = MONTH_SHORT_ID[d.getMonth()] || '';
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}:${mm}`;
}

export default function AdminDashboard({
  initialUser,
  initialSnapshot,
}: AdminDashboardProps) {
  const [sections, setSections] = useState<Section[]>(initialSnapshot.sections);
  const [employees, setEmployees] = useState<Employee[]>(initialSnapshot.employees);
  const [agendas, setAgendas] = useState<Agenda[]>(initialSnapshot.agendas);
  const [dataSource, setDataSource] = useState<'google-sheets' | 'mock'>(initialSnapshot.source);
  const [currentUser] = useState<Employee>(initialUser);

  const [activeTab, setActiveTab] = useState<AdminTab>('agendas');
  const [agendaSearch, setAgendaSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [empSearch, setEmpSearch] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [activeModalAgendaId, setActiveModalAgendaId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Agenda | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [busyAgendaId, setBusyAgendaId] = useState<string | null>(null);
  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3500);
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

  const syncBootstrap = useCallback(
    async (withToast = false) => {
      setIsSyncing(true);
      try {
        const res = await fetch('/api/bootstrap', { cache: 'no-store' });
        const data = (await res.json()) as BootstrapResponse & { error?: string };

        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (res.status === 403 || !data.isAdmin) {
          window.location.assign('/');
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal menyinkronkan data.');
        }

        setDataSource(data.source);
        if (Array.isArray(data.sections) && data.sections.length > 0) setSections(data.sections);
        if (Array.isArray(data.employees)) setEmployees(data.employees);
        if (Array.isArray(data.agendas)) setAgendas(data.agendas);

        if (withToast) {
          showToast(
            `Data terbaru disinkronkan (${data.agendas.length} agenda, ${data.employees.length} pegawai).`
          );
        }
      } catch (err) {
        if (withToast) {
          showToast(err instanceof Error ? err.message : 'Gagal menyinkronkan data.');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const recentCount = agendas.filter((a) => {
      const ms = parseCreatedAtMs(a.createdAt);
      return ms > 0 && now - ms <= sevenDaysMs;
    }).length;
    const inProgressCount = agendas.filter((a) => a.status === 'Dalam Proses').length;
    const pendingCount = agendas.filter((a) => a.status === 'Belum Dimulai').length;
    const doneCount = agendas.filter((a) => a.status === 'Selesai').length;
    const activeEmployees = employees.filter((e) => e.isActive).length;
    return {
      totalAgendas: agendas.length,
      recentCount,
      inProgressCount,
      pendingCount,
      doneCount,
      totalEmployees: employees.length,
      activeEmployees,
    };
  }, [agendas, employees]);

  const sortedFilteredAgendas = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    return [...agendas]
      .sort((a, b) => {
        const diff = parseCreatedAtMs(b.createdAt) - parseCreatedAtMs(a.createdAt);
        if (diff !== 0) return diff;
        return b.id.localeCompare(a.id);
      })
      .filter((a) => {
        if (sectionFilter !== 'all' && a.sectionId !== sectionFilter) return false;
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (q) {
          const sec = getSectionById(a.sectionId);
          const emp = getEmployeeById(a.employeeId);
          const hit =
            a.id.toLowerCase().includes(q) ||
            a.title.toLowerCase().includes(q) ||
            (a.location || '').toLowerCase().includes(q) ||
            sec.name.toLowerCase().includes(q) ||
            (emp?.name || '').toLowerCase().includes(q) ||
            (emp?.email || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [agendas, agendaSearch, sectionFilter, statusFilter, getSectionById, getEmployeeById]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return [...employees]
      .filter((e) => {
        if (empStatusFilter === 'active' && !e.isActive) return false;
        if (empStatusFilter === 'inactive' && e.isActive) return false;
        if (q) {
          const sec = getSectionById(e.sectionId);
          const hit =
            e.name.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            sec.name.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));
  }, [employees, empSearch, empStatusFilter, getSectionById]);

  const agendaCountByEmp = useMemo(() => {
    const map: Record<string, { total: number; active: number }> = {};
    for (const a of agendas) {
      if (!map[a.employeeId]) map[a.employeeId] = { total: 0, active: 0 };
      map[a.employeeId].total += 1;
      if (a.status !== 'Selesai') map[a.employeeId].active += 1;
    }
    return map;
  }, [agendas]);

  const filterSectionOptions = useMemo(() => {
    const active = sections.filter((s) => s.isActive);
    const usedIds = new Set(agendas.map((a) => a.sectionId));
    const extras = sections.filter((s) => !s.isActive && usedIds.has(s.id));
    return [...active, ...extras];
  }, [sections, agendas]);

  const activeModalAgenda = useMemo(
    () => agendas.find((a) => a.id === activeModalAgendaId) || null,
    [agendas, activeModalAgendaId]
  );

  const handleUpdateAgendaStatus = async (
    agendaId: string,
    newStatus: AgendaStatus,
    docUrl: string | null,
    closeModal = true
  ) => {
    setIsSaving(true);
    setBusyAgendaId(agendaId);
    try {
      if (dataSource === 'google-sheets') {
        const res = await fetch(`/api/agendas/${encodeURIComponent(agendaId)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus, documentationUrl: docUrl }),
        });
        const data = await res.json();
        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal memperbarui status agenda.');
        }
        setAgendas((prev) => prev.map((a) => (a.id === agendaId ? data.agenda : a)));
      } else {
        const ts = formatNowTimestampID();
        setAgendas((prev) =>
          prev.map((a) =>
            a.id === agendaId
              ? {
                  ...a,
                  status: newStatus,
                  actualEndDate: newStatus === 'Selesai' ? a.actualEndDate || ts.isoDate : null,
                  documentationUrl: newStatus === 'Selesai' ? docUrl : null,
                  updatedAt: ts.full,
                }
              : a
          )
        );
      }

      if (closeModal) setActiveModalAgendaId(null);
      showToast(`Status agenda ${agendaId} diperbarui menjadi "${newStatus}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status agenda.');
    } finally {
      setIsSaving(false);
      setBusyAgendaId(null);
    }
  };

  const handleConfirmDeleteAgenda = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const targetId = deleteTarget.id;
    try {
      if (dataSource === 'google-sheets') {
        const res = await fetch(`/api/admin/agendas/${encodeURIComponent(targetId)}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal menghapus agenda.');
        }
      }
      setAgendas((prev) => prev.filter((a) => a.id !== targetId));
      setDeleteTarget(null);
      showToast(`Agenda ${targetId} berhasil dihapus.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus agenda.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleEmployeeActive = async (emp: Employee) => {
    const nextActive = !emp.isActive;
    setBusyEmpId(emp.id);
    try {
      if (dataSource === 'google-sheets') {
        const res = await fetch(`/api/admin/employees/${encodeURIComponent(emp.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: nextActive }),
        });
        const data = await res.json();
        if (res.status === 401) {
          setSessionExpiredOpen(true);
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Gagal mengubah status pegawai.');
        }
        setEmployees((prev) => prev.map((item) => (item.id === emp.id ? data.employee : item)));
      } else {
        setEmployees((prev) =>
          prev.map((item) => (item.id === emp.id ? { ...item, isActive: nextActive } : item))
        );
      }
      showToast(
        nextActive
          ? `Akun ${emp.name} berhasil diaktifkan kembali.`
          : `Akun ${emp.name} berhasil dinonaktifkan.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status pegawai.');
    } finally {
      setBusyEmpId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-20 bg-surface border-b border-border px-lg lg:px-2xl py-md flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md min-w-0">
          <div className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-sm">
              <h1 className="font-headline text-headline-md text-on-surface truncate">
                Panel Admin RISET
              </h1>
              <span className="px-sm py-0.5 rounded-full bg-soft-green text-on-soft-green text-label-sm shrink-0">
                Admin
              </span>
            </div>
            <p className="text-body-sm text-muted-text truncate">
              Pantau agenda baru masuk, ubah status seluruh kegiatan, dan kelola akun pegawai terdaftar.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-sm shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-xs px-md py-sm rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle transition-colors duration-state-change text-label-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Kalender</span>
          </Link>

          <button
            type="button"
            onClick={() => syncBootstrap(true)}
            disabled={isSyncing}
            title="Sinkronkan data terbaru dari Google Sheets"
            aria-label="Sinkronkan data"
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            title="Keluar dari akun"
            className="inline-flex items-center gap-xs px-md py-sm rounded border border-border bg-surface text-muted-text hover:bg-surface-subtle hover:text-on-surface transition-colors duration-state-change text-label-lg"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-lg lg:p-2xl flex flex-col gap-xl">
        {/* 3 Compact Summary Cards */}
        <section aria-label="Ringkasan Admin" className="grid grid-cols-1 sm:grid-cols-3 gap-md">
          <div className="bg-surface border border-border rounded-xl p-lg flex items-start justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="text-label-md text-muted-text">Total Agenda</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {stats.totalAgendas}
              </span>
              <span className="text-label-md text-muted-text">
                {stats.pendingCount} belum mulai · {stats.inProgressCount} proses · {stats.doneCount}{' '}
                selesai
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-soft-green text-on-soft-green flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-lg flex items-start justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="text-label-md text-muted-text">Agenda Baru (7 Hari Terakhir)</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {stats.recentCount}
              </span>
              <span className="text-label-md text-muted-text">
                Diurutkan dari pengajuan paling baru
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-soft-blue text-on-soft-blue flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-lg flex items-start justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <span className="text-label-md text-muted-text">Pegawai Terdaftar</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {stats.activeEmployees}
                <span className="text-body-sm text-muted-text font-normal">
                  {' '}
                  / {stats.totalEmployees} akun
                </span>
              </span>
              <span className="text-label-md text-muted-text">
                Otomatis terhubung via Email Google terverifikasi
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-soft-lavender text-on-soft-lavender flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-md border-b border-border pb-sm">
          <div className="inline-flex items-center gap-xs bg-surface border border-border rounded-lg p-1">
            <button
              type="button"
              onClick={() => setActiveTab('agendas')}
              className={`inline-flex items-center gap-sm px-md py-sm rounded text-label-lg transition-colors duration-state-change ${
                activeTab === 'agendas'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted-text hover:text-on-surface'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Daftar Agenda Masuk ({agendas.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('employees')}
              className={`inline-flex items-center gap-sm px-md py-sm rounded text-label-lg transition-colors duration-state-change ${
                activeTab === 'employees'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted-text hover:text-on-surface'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Pegawai Terdaftar ({employees.length})</span>
            </button>
          </div>

          <span className="text-label-md text-muted-text">
            Login Admin: <strong className="text-on-surface">{currentUser.email}</strong>
          </span>
        </div>

        {/* TAB 1: AGENDA LIST */}
        {activeTab === 'agendas' && (
          <section className="flex flex-col gap-md">
            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-muted-text absolute left-sm top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={agendaSearch}
                  onChange={(e) => setAgendaSearch(e.target.value)}
                  placeholder="Cari ID, nama kegiatan, PIC, email, atau lokasi..."
                  className="w-full pl-8 pr-sm py-sm rounded border border-border bg-surface text-body-sm text-on-surface placeholder:text-muted-text focus:border-primary focus:ring-primary"
                />
              </div>

              <div className="flex flex-wrap items-center gap-sm">
                <select
                  aria-label="Filter bagian"
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer"
                >
                  <option value="all">Semua Bagian</option>
                  {filterSectionOptions.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                      {!sec.isActive ? ' (Arsip)' : ''}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer"
                >
                  <option value="all">Semua Status</option>
                  <option value="Belum Dimulai">Belum Dimulai</option>
                  <option value="Dalam Proses">Dalam Proses</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
            </div>

            {/* Agenda List Table */}
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              {sortedFilteredAgendas.length === 0 ? (
                <div className="p-3xl text-center text-body-sm text-muted-text">
                  Tidak ada agenda yang sesuai dengan filter pencarian.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-subtle border-b border-border text-label-md text-muted-text">
                        <th className="py-md px-lg font-medium">Kegiatan &amp; Masuk</th>
                        <th className="py-md px-md font-medium">Bagian</th>
                        <th className="py-md px-md font-medium">PIC &amp; Akun</th>
                        <th className="py-md px-md font-medium">Jadwal</th>
                        <th className="py-md px-md font-medium">Status (Ubah Langsung)</th>
                        <th className="py-md px-lg font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {sortedFilteredAgendas.map((agenda) => {
                        const sec = getSectionById(agenda.sectionId);
                        const emp = getEmployeeById(agenda.employeeId);
                        const docCheck = normalizeAndValidateDocUrl(agenda.documentationUrl);
                        const duration = getDurationDays(agenda.startDate, agenda.targetEndDate);
                        const isRowBusy = busyAgendaId === agenda.id;

                        return (
                          <tr
                            key={agenda.id}
                            className="hover:bg-surface-subtle/50 transition-colors"
                          >
                            <td className="py-md px-lg align-top max-w-xs">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-xs flex-wrap">
                                  <span className="font-mono text-mono-sm text-muted-text">
                                    {agenda.id}
                                  </span>
                                  {docCheck.valid && docCheck.url && (
                                    <a
                                      href={docCheck.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Buka bukti dokumentasi"
                                      className="inline-flex items-center gap-1 text-label-sm text-primary hover:underline"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      <span>Bukti</span>
                                    </a>
                                  )}
                                </div>
                                <span className="text-title-sm text-on-surface leading-snug">
                                  {agenda.title}
                                </span>
                                <span className="inline-flex items-center gap-1 text-label-md text-muted-text">
                                  <Clock className="w-3 h-3 shrink-0" />
                                  <span>Masuk: {formatSubmittedAtID(agenda.createdAt)}</span>
                                </span>
                              </div>
                            </td>

                            <td className="py-md px-md align-top whitespace-nowrap">
                              <span
                                className="inline-block text-label-sm px-sm py-xs rounded-full border"
                                style={getSectionStyle(sec)}
                              >
                                {sec.name}
                              </span>
                            </td>

                            <td className="py-md px-md align-top">
                              <div className="flex flex-col min-w-[160px]">
                                <span className="text-body-sm font-medium text-on-surface">
                                  {emp?.name || 'PIC Tidak Terdaftar'}
                                </span>
                                <span className="font-mono text-mono-sm text-muted-text break-all">
                                  {emp?.email || agenda.employeeId}
                                </span>
                              </div>
                            </td>

                            <td className="py-md px-md align-top whitespace-nowrap">
                              <div className="flex flex-col">
                                <span className="text-body-sm text-on-surface tabular-nums">
                                  {formatShortDateID(agenda.startDate)} –{' '}
                                  {formatShortDateID(agenda.targetEndDate)}
                                </span>
                                <span className="text-label-md text-muted-text tabular-nums">
                                  {duration} hari · {agenda.location || 'Kantor Riset'}
                                </span>
                              </div>
                            </td>

                            <td className="py-md px-md align-top whitespace-nowrap">
                              <div className="flex flex-col gap-1">
                                <select
                                  aria-label={`Ubah status ${agenda.id}`}
                                  disabled={isRowBusy}
                                  value={agenda.status}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value as AgendaStatus;
                                    handleUpdateAgendaStatus(
                                      agenda.id,
                                      nextStatus,
                                      nextStatus === 'Selesai' ? agenda.documentationUrl : null,
                                      false
                                    );
                                  }}
                                  className={`rounded-md border border-border px-sm py-xs text-label-sm font-medium cursor-pointer focus:border-primary focus:ring-primary disabled:opacity-60 ${
                                    STATUS_STYLES[agenda.status] || STATUS_STYLES['Belum Dimulai']
                                  }`}
                                >
                                  <option value="Belum Dimulai">Belum Dimulai</option>
                                  <option value="Dalam Proses">Dalam Proses</option>
                                  <option value="Selesai">Selesai</option>
                                </select>
                                {isRowBusy && (
                                  <span className="text-label-md text-muted-text">
                                    Menyimpan...
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-md px-lg align-top whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-xs">
                                <button
                                  type="button"
                                  onClick={() => setActiveModalAgendaId(agenda.id)}
                                  title="Lihat detail, ubah status & link dokumentasi"
                                  className="inline-flex items-center gap-1 px-sm py-xs rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle text-label-md transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Detail</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(agenda)}
                                  title="Hapus agenda"
                                  className="inline-flex items-center gap-1 px-sm py-xs rounded border border-error/30 bg-error/5 text-error hover:bg-error hover:text-on-error text-label-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: REGISTERED EMPLOYEES */}
        {activeTab === 'employees' && (
          <section className="flex flex-col gap-md">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-muted-text absolute left-sm top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Cari nama pegawai, email Google, atau bagian..."
                  className="w-full pl-8 pr-sm py-sm rounded border border-border bg-surface text-body-sm text-on-surface placeholder:text-muted-text focus:border-primary focus:ring-primary"
                />
              </div>

              <select
                aria-label="Filter status akun pegawai"
                value={empStatusFilter}
                onChange={(e) =>
                  setEmpStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
                }
                className="rounded border border-border bg-surface text-body-sm text-on-surface py-sm pl-sm pr-7 focus:border-primary focus:ring-primary cursor-pointer"
              >
                <option value="all">Semua Akun ({employees.length})</option>
                <option value="active">Aktif ({stats.activeEmployees})</option>
                <option value="inactive">
                  Nonaktif ({stats.totalEmployees - stats.activeEmployees})
                </option>
              </select>
            </div>

            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              {filteredEmployees.length === 0 ? (
                <div className="p-3xl text-center text-body-sm text-muted-text">
                  Tidak ada pegawai yang sesuai dengan filter pencarian.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-subtle border-b border-border text-label-md text-muted-text">
                        <th className="py-md px-lg font-medium">Nama Pegawai</th>
                        <th className="py-md px-md font-medium">Akun Email Google</th>
                        <th className="py-md px-md font-medium">Bagian</th>
                        <th className="py-md px-md font-medium">Jumlah Agenda</th>
                        <th className="py-md px-md font-medium">Status Akses</th>
                        <th className="py-md px-lg font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredEmployees.map((emp) => {
                        const sec = getSectionById(emp.sectionId);
                        const counts = agendaCountByEmp[emp.id] || { total: 0, active: 0 };
                        const isSelf =
                          emp.email.trim().toLowerCase() ===
                          currentUser.email.trim().toLowerCase();
                        const isBusy = busyEmpId === emp.id;

                        return (
                          <tr key={emp.id} className="hover:bg-surface-subtle/50 transition-colors">
                            <td className="py-md px-lg">
                              <div className="flex items-center gap-sm">
                                <span
                                  className="w-8 h-8 rounded-full border flex items-center justify-center text-label-sm shrink-0"
                                  style={getSectionStyle(sec)}
                                >
                                  {getInitials(emp.name)}
                                </span>
                                <div className="flex flex-col">
                                  <span className="text-title-sm text-on-surface">
                                    {emp.name}
                                    {isSelf ? ' (Anda)' : ''}
                                  </span>
                                  <span className="font-mono text-mono-sm text-muted-text">
                                    {emp.id}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-md px-md font-mono text-mono-sm text-on-surface">
                              {emp.email}
                            </td>

                            <td className="py-md px-md whitespace-nowrap">
                              <span
                                className="inline-block text-label-sm px-sm py-xs rounded-full border"
                                style={getSectionStyle(sec)}
                              >
                                {sec.name}
                              </span>
                            </td>

                            <td className="py-md px-md whitespace-nowrap">
                              <span className="text-body-sm text-on-surface tabular-nums">
                                {counts.total} total
                              </span>
                              <span className="text-label-md text-muted-text block tabular-nums">
                                {counts.active} berjalan
                              </span>
                            </td>

                            <td className="py-md px-md whitespace-nowrap">
                              {emp.isActive ? (
                                <span className="inline-flex items-center gap-1 px-sm py-xs rounded-full bg-soft-green text-on-soft-green text-label-sm">
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Aktif</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-sm py-xs rounded-full bg-surface-subtle border border-border text-muted-text text-label-sm">
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Nonaktif</span>
                                </span>
                              )}
                            </td>

                            <td className="py-md px-lg text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isBusy || (isSelf && emp.isActive)}
                                onClick={() => handleToggleEmployeeActive(emp)}
                                className={`inline-flex items-center gap-1 px-sm py-xs rounded border text-label-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                  emp.isActive
                                    ? 'border-border bg-surface text-muted-text hover:text-error hover:border-error/40'
                                    : 'border-primary/40 bg-soft-green text-on-soft-green hover:bg-primary hover:text-on-primary'
                                }`}
                              >
                                <span>
                                  {isBusy
                                    ? 'Menyimpan...'
                                    : emp.isActive
                                      ? 'Nonaktifkan'
                                      : 'Aktifkan'}
                                </span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Activity Detail & Status/Doc Edit Modal (Admin Mode) */}
      <ActivityModal
        agenda={activeModalAgenda}
        section={activeModalAgenda ? getSectionById(activeModalAgenda.sectionId) : null}
        pic={activeModalAgenda ? getEmployeeById(activeModalAgenda.employeeId) : null}
        isOwner={Boolean(activeModalAgenda && activeModalAgenda.employeeId === currentUser.id)}
        isAdmin={true}
        isSaving={isSaving}
        onClose={() => setActiveModalAgendaId(null)}
        onSave={(id, status, docUrl) => handleUpdateAgendaStatus(id, status, docUrl, true)}
        onCopyToast={showToast}
      />

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-lg"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-agenda-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) setDeleteTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl bg-surface border border-border p-2xl text-on-surface shadow-xl flex flex-col gap-md">
            <div className="flex items-start gap-md">
              <div className="w-10 h-10 rounded-full bg-error/10 text-error flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-xs">
                <h3 id="delete-agenda-title" className="font-headline text-title-md text-on-surface">
                  Hapus agenda ini secara permanen?
                </h3>
                <p className="text-body-sm text-muted-text">
                  Baris agenda berikut akan dihapus langsung dari tab <strong>AGENDAS</strong> di
                  Google Spreadsheet dan tidak tampil lagi di kalender.
                </p>
              </div>
            </div>

            <div className="p-md rounded-lg bg-surface-subtle border border-border flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-muted-text">{deleteTarget.id}</span>
              <span className="text-title-sm text-on-surface">{deleteTarget.title}</span>
              <span className="text-label-md text-muted-text">
                PIC: {getEmployeeById(deleteTarget.employeeId)?.name || deleteTarget.employeeId} ·{' '}
                {getSectionById(deleteTarget.sectionId).name}
              </span>
            </div>

            <footer className="flex items-center justify-end gap-sm pt-sm">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="px-lg py-sm rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle disabled:opacity-50"
              >
                <span className="text-label-lg">Batal</span>
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteAgenda}
                className="px-lg py-sm rounded bg-error text-on-error hover:opacity-90 disabled:opacity-50"
              >
                <span className="text-label-lg">
                  {isDeleting ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                </span>
              </button>
            </footer>
          </div>
        </div>
      )}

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
