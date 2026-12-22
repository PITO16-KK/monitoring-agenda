import type { Agenda } from '@/types/agenda';
import { formatDateISO, getDurationDays, parseDate } from '@/lib/mock-data';

export type AgendaSortMode = 'deadline-asc' | 'deadline-desc' | 'start-asc' | 'calendar';

export const AGENDA_SORT_OPTIONS: { value: AgendaSortMode; label: string }[] = [
  { value: 'deadline-asc', label: 'Deadline Terdekat' },
  { value: 'deadline-desc', label: 'Deadline Terlama' },
  { value: 'start-asc', label: 'Tanggal Mulai Terawal' },
  { value: 'calendar', label: 'Urutan Kalender' },
];

export interface MonthWeekBucket {
  weekIndex: number;
  weekDates: Date[];
  weekStartStr: string;
  weekEndStr: string;
  agendas: Agenda[];
}

export interface DeadlineBadgeInfo {
  label: string;
  tone: 'done' | 'overdue' | 'today' | 'soon' | 'upcoming' | 'none';
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDateString(value: string | null | undefined): value is string {
  return Boolean(value && ISO_DATE_RE.test(value.trim()));
}

export function diffDaysISO(fromIso: string, toIso: string): number | null {
  if (!isIsoDateString(fromIso) || !isIsoDateString(toIso)) return null;
  const from = parseDate(fromIso);
  const to = parseDate(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return Math.round((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Sorts agendas according to the chosen mode.
 * For deadline/start modes, active agendas (Belum Dimulai / Dalam Proses) are
 * always placed ahead of completed (Selesai) agendas.
 */
export function sortAgendasByMode(agendas: Agenda[], mode: AgendaSortMode): Agenda[] {
  const list = [...agendas];

  if (mode === 'calendar') {
    return list.sort((a, b) => {
      const startA = a.startDate || '9999-12-31';
      const startB = b.startDate || '9999-12-31';
      const startCmp = startA.localeCompare(startB);
      if (startCmp !== 0) return startCmp;

      const durA =
        isIsoDateString(a.startDate) && isIsoDateString(a.targetEndDate)
          ? getDurationDays(a.startDate, a.targetEndDate)
          : 1;
      const durB =
        isIsoDateString(b.startDate) && isIsoDateString(b.targetEndDate)
          ? getDurationDays(b.startDate, b.targetEndDate)
          : 1;
      return durB - durA || a.id.localeCompare(b.id);
    });
  }

  return list.sort((a, b) => {
    const doneRankA = a.status === 'Selesai' ? 1 : 0;
    const doneRankB = b.status === 'Selesai' ? 1 : 0;
    if (doneRankA !== doneRankB) return doneRankA - doneRankB;

    const startA = a.startDate || '9999-12-31';
    const startB = b.startDate || '9999-12-31';

    if (mode === 'start-asc') {
      const startCmp = startA.localeCompare(startB);
      if (startCmp !== 0) return startCmp;
      const endA = a.targetEndDate || '9999-12-31';
      const endB = b.targetEndDate || '9999-12-31';
      return endA.localeCompare(endB) || a.id.localeCompare(b.id);
    }

    if (mode === 'deadline-desc') {
      const endA = a.targetEndDate || '0000-01-01';
      const endB = b.targetEndDate || '0000-01-01';
      const endCmp = endB.localeCompare(endA);
      if (endCmp !== 0) return endCmp;
      return startA.localeCompare(startB) || a.id.localeCompare(b.id);
    }

    // Default: 'deadline-asc'
    const endA = a.targetEndDate || '9999-12-31';
    const endB = b.targetEndDate || '9999-12-31';
    const endCmp = endA.localeCompare(endB);
    if (endCmp !== 0) return endCmp;
    return startA.localeCompare(startB) || a.id.localeCompare(b.id);
  });
}

/**
 * Returns the Monday–Sunday week dates and ISO bounds containing the given ISO date.
 */
export function getWeekBoundsForDate(isoDate: string): {
  weekDates: Date[];
  weekStartStr: string;
  weekEndStr: string;
} {
  const anchor = isIsoDateString(isoDate) ? parseDate(isoDate) : new Date();
  const offset = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - offset);

  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  return {
    weekDates,
    weekStartStr: formatDateISO(weekDates[0]),
    weekEndStr: formatDateISO(weekDates[6]),
  };
}

/**
 * Groups agendas into Monday–Sunday week buckets covering the target month,
 * sorting each week's agendas by the active sort mode.
 */
export function getMonthWeekBuckets(
  year: number,
  month: number,
  agendas: Agenda[],
  sortMode: AgendaSortMode
): MonthWeekBucket[] {
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const startDayOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startDayOffset);
  const totalDaysInMonth = lastOfMonth.getDate();
  const numWeeks = Math.ceil((startDayOffset + totalDaysInMonth) / 7);

  return Array.from({ length: numWeeks }, (_, w) => {
    const weekDates = Array.from({ length: 7 }, (_, d) => {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + w * 7 + d);
      return cellDate;
    });
    const weekStartStr = formatDateISO(weekDates[0]);
    const weekEndStr = formatDateISO(weekDates[6]);

    const overlapping = agendas.filter((agenda) => {
      const start = agenda.startDate || agenda.targetEndDate;
      const end = agenda.targetEndDate || agenda.startDate;
      if (!start || !end) return false;
      return end >= weekStartStr && start <= weekEndStr;
    });

    return {
      weekIndex: w + 1,
      weekDates,
      weekStartStr,
      weekEndStr,
      agendas: sortAgendasByMode(overlapping, sortMode),
    };
  });
}

export function getDeadlineBadgeInfo(agenda: Agenda, todayIso: string): DeadlineBadgeInfo {
  if (agenda.status === 'Selesai') {
    return { label: 'Selesai', tone: 'done' };
  }
  const diff = diffDaysISO(todayIso, agenda.targetEndDate);
  if (diff === null) {
    return { label: 'Tanpa Target', tone: 'none' };
  }
  if (diff < 0) {
    return { label: `Terlewat ${Math.abs(diff)} hari`, tone: 'overdue' };
  }
  if (diff === 0) {
    return { label: 'Deadline Hari Ini', tone: 'today' };
  }
  if (diff <= 3) {
    return { label: `H-${diff} Deadline`, tone: 'soon' };
  }
  return { label: `H-${diff}`, tone: 'upcoming' };
}
