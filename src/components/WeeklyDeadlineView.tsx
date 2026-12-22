'use client';

import React, { useMemo } from 'react';
import { ArrowRight, CalendarClock, CalendarDays, MapPin } from 'lucide-react';
import type { Agenda, Section } from '@/types/agenda';
import {
  AGENDA_SORT_OPTIONS,
  type AgendaSortMode,
  type DeadlineBadgeInfo,
  diffDaysISO,
  getDeadlineBadgeInfo,
  getMonthWeekBuckets,
  isIsoDateString,
} from '@/lib/agenda-sort';
import {
  formatDateISO,
  formatShortDateID,
  getSectionStyle,
  MONTH_NAMES_ID,
  STATUS_STYLES,
} from '@/lib/mock-data';
import { DoneCheckIcon } from '@/components/CalendarGrid';

interface WeeklyDeadlineViewProps {
  currentYear: number;
  currentMonth: number;
  todayIso: string;
  agendas: Agenda[];
  sortMode: AgendaSortMode;
  getSectionById: (id: string) => Section;
  onOpenAgenda: (agendaId: string) => void;
  onOpenWeekGrid: (anchorIso: string) => void;
}

const BADGE_TONE_CLASSES: Record<DeadlineBadgeInfo['tone'], string> = {
  done: 'bg-status-done text-on-status-done border-soft-green-border',
  overdue: 'bg-error/10 text-error border-error/25',
  today: 'bg-soft-amber text-on-soft-amber border-soft-amber-border',
  soon: 'bg-soft-amber text-on-soft-amber border-soft-amber-border',
  upcoming: 'bg-surface-subtle text-muted-text border-border',
  none: 'bg-surface-subtle text-muted-text border-border',
};

function safeShortDate(iso: string): string {
  return isIsoDateString(iso) ? formatShortDateID(iso) : iso || '-';
}

/**
 * Weekly deadline summary list grouping all visible agendas into the Monday–Sunday
 * weeks of the selected month and ordering each week by the active sort mode.
 */
export default function WeeklyDeadlineView({
  currentYear,
  currentMonth,
  todayIso,
  agendas,
  sortMode,
  getSectionById,
  onOpenAgenda,
  onOpenWeekGrid,
}: WeeklyDeadlineViewProps) {
  const periodLabel = `${MONTH_NAMES_ID[currentMonth]} ${currentYear}`;
  const activeSortLabel =
    AGENDA_SORT_OPTIONS.find((opt) => opt.value === sortMode)?.label || 'Deadline Terdekat';

  const weekBuckets = useMemo(
    () => getMonthWeekBuckets(currentYear, currentMonth, agendas, sortMode),
    [currentYear, currentMonth, agendas, sortMode]
  );

  const monthSummary = useMemo(() => {
    const seen = new Map<string, Agenda>();
    for (const bucket of weekBuckets) {
      for (const ag of bucket.agendas) {
        seen.set(ag.id, ag);
      }
    }
    const unique = Array.from(seen.values());
    let active = 0;
    let done = 0;
    let urgent = 0;
    for (const ag of unique) {
      if (ag.status === 'Selesai') {
        done++;
      } else {
        active++;
        const diff = diffDaysISO(todayIso, ag.targetEndDate);
        if (diff !== null && diff <= 3) urgent++;
      }
    }
    return { total: unique.length, active, done, urgent };
  }, [weekBuckets, todayIso]);

  return (
    <section
      aria-label={`Daftar Deadline Per Minggu ${periodLabel}`}
      className="flex-1 flex flex-col gap-lg"
    >
      {/* Monthly Summary Header */}
      <div className="bg-surface border border-border rounded-lg p-lg flex flex-wrap items-center justify-between gap-md">
        <div className="flex items-center gap-md min-w-0">
          <div className="w-9 h-9 rounded-lg bg-soft-green text-on-soft-green flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-headline text-title-md text-on-surface">
              Monitoring Deadline Per Minggu — {periodLabel}
            </h2>
            <p className="text-body-sm text-muted-text">
              Urutan aktif: <strong className="text-on-surface">{activeSortLabel}</strong>
              {sortMode !== 'calendar' ? ' • Agenda aktif diprioritaskan di atas Selesai' : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          <span className="px-md py-xs rounded-full bg-surface-subtle border border-border text-label-md text-on-surface tabular-nums">
            {monthSummary.total} Agenda
          </span>
          <span className="px-md py-xs rounded-full bg-soft-blue text-on-soft-blue text-label-md tabular-nums">
            {monthSummary.active} Aktif
          </span>
          {monthSummary.urgent > 0 && (
            <span className="px-md py-xs rounded-full bg-soft-amber border border-soft-amber-border text-on-soft-amber text-label-md tabular-nums">
              {monthSummary.urgent} Mendekati / Lewat Deadline
            </span>
          )}
          <span className="px-md py-xs rounded-full bg-soft-green text-on-soft-green text-label-md tabular-nums">
            {monthSummary.done} Selesai
          </span>
        </div>
      </div>

      {/* Weekly Buckets */}
      <div className="flex flex-col gap-md">
        {weekBuckets.map((week) => {
          const isCurrentWeek = todayIso >= week.weekStartStr && todayIso <= week.weekEndStr;
          const activeInWeek = week.agendas.filter((a) => a.status !== 'Selesai').length;
          const anchorDate =
            week.weekDates.find((d) => d.getMonth() === currentMonth) || week.weekDates[0];
          const anchorIso = formatDateISO(anchorDate);

          return (
            <div
              key={week.weekStartStr}
              className={`bg-surface border rounded-lg overflow-hidden ${
                isCurrentWeek ? 'border-primary/50' : 'border-border'
              }`}
            >
              {/* Week Header */}
              <div
                className={`px-lg py-md border-b border-border flex flex-wrap items-center justify-between gap-sm ${
                  isCurrentWeek ? 'bg-soft-green/45' : 'bg-surface-subtle'
                }`}
              >
                <div className="flex flex-wrap items-center gap-sm">
                  <span className="inline-flex items-center gap-xs text-title-sm text-on-surface">
                    <CalendarDays className="w-4 h-4 text-primary shrink-0" />
                    <span>Minggu {week.weekIndex}</span>
                  </span>
                  <span className="text-body-sm text-muted-text tabular-nums">
                    {safeShortDate(week.weekStartStr)} – {safeShortDate(week.weekEndStr)}
                  </span>
                  {isCurrentWeek && (
                    <span className="px-sm py-0.5 rounded-full bg-primary text-on-primary text-label-sm">
                      Minggu Ini
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-md">
                  <span className="text-label-md text-muted-text tabular-nums">
                    {week.agendas.length} agenda
                    {week.agendas.length > 0 ? ` (${activeInWeek} aktif)` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenWeekGrid(anchorIso)}
                    className="inline-flex items-center gap-xs text-label-lg text-primary hover:underline"
                  >
                    <span>Grid Minggu</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Agenda Rows */}
              {week.agendas.length === 0 ? (
                <div className="px-lg py-md text-body-sm text-muted-text italic">
                  Tidak ada agenda pada minggu ini.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {week.agendas.map((agenda, idx) => {
                    const sec = getSectionById(agenda.sectionId);
                    const badge = getDeadlineBadgeInfo(agenda, todayIso);
                    const isDone = agenda.status === 'Selesai';
                    const endsThisWeek =
                      isIsoDateString(agenda.targetEndDate) &&
                      agenda.targetEndDate >= week.weekStartStr &&
                      agenda.targetEndDate <= week.weekEndStr;

                    return (
                      <button
                        key={`${week.weekStartStr}-${agenda.id}`}
                        type="button"
                        onClick={() => onOpenAgenda(agenda.id)}
                        className={`w-full px-lg py-md text-left flex flex-col sm:flex-row sm:items-center justify-between gap-md hover:bg-surface-subtle/70 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                          isDone ? 'opacity-75' : ''
                        }`}
                      >
                        <div className="flex items-start gap-md min-w-0 flex-1">
                          <span
                            className="mt-0.5 w-6 h-6 rounded-full bg-surface-subtle border border-border text-label-sm text-muted-text flex items-center justify-center shrink-0 tabular-nums"
                            aria-hidden="true"
                          >
                            {idx + 1}
                          </span>

                          <div className="flex flex-col gap-xs min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-xs">
                              <span
                                className="text-label-sm px-sm py-0.5 rounded-full border"
                                style={getSectionStyle(sec)}
                              >
                                {sec.name}
                              </span>
                              <span className="font-mono text-mono-sm text-muted-text">
                                {agenda.id}
                              </span>
                              {endsThisWeek ? (
                                <span className="text-label-sm text-primary">
                                  • Deadline minggu ini
                                </span>
                              ) : (
                                isIsoDateString(agenda.targetEndDate) &&
                                agenda.targetEndDate > week.weekEndStr && (
                                  <span className="text-label-md text-muted-text">
                                    • Berlanjut s.d. {safeShortDate(agenda.targetEndDate)}
                                  </span>
                                )
                              )}
                            </div>

                            <p className="text-title-sm text-on-surface">{agenda.title}</p>

                            <div className="flex flex-wrap items-center gap-x-md gap-y-xs text-body-sm text-muted-text">
                              <span className="tabular-nums">
                                Target Selesai:{' '}
                                <strong className="font-semibold text-on-surface">
                                  {safeShortDate(agenda.targetEndDate)}
                                </strong>
                              </span>
                              <span className="tabular-nums">
                                Mulai: {safeShortDate(agenda.startDate)}
                              </span>
                              {agenda.location && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                                  <span>{agenda.location}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-xs shrink-0 sm:justify-end pl-9 sm:pl-0">
                          <span
                            className={`inline-flex items-center px-sm py-xs rounded-full border text-label-sm tabular-nums ${BADGE_TONE_CLASSES[badge.tone]}`}
                          >
                            {badge.label}
                          </span>
                          <span
                            className={`inline-flex items-center gap-xs px-md py-xs rounded-full text-label-sm ${
                              STATUS_STYLES[agenda.status] || STATUS_STYLES['Belum Dimulai']
                            }`}
                          >
                            {isDone && <DoneCheckIcon className="w-3.5 h-3.5" />}
                            <span>{agenda.status}</span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
