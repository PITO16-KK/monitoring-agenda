'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Agenda, AgendaStatus, Section } from '@/types/agenda';
import {
  DAY_SHORT_MON_FIRST,
  formatDateISO,
  formatFullDateID,
  formatShortDateID,
  getDurationDays,
  getSectionStyle,
  MONTH_NAMES_ID,
  parseDate,
  STATUS_DOT_COLORS,
  STATUS_STYLES,
} from '@/lib/mock-data';
import {
  type AgendaSortMode,
  getDeadlineBadgeInfo,
  getMonthWeekBuckets,
  getWeekBoundsForDate,
  isIsoDateString,
  sortAgendasByMode,
} from '@/lib/agenda-sort';

export type ViewMode = 'month' | 'week' | 'day' | 'weekly-list';

interface CalendarGridProps {
  viewMode: ViewMode;
  currentYear: number;
  currentMonth: number;
  selectedDateStr: string;
  todayIso: string;
  agendas: Agenda[];
  sortMode: AgendaSortMode;
  getSectionById: (id: string) => Section;
  onSelectDate: (iso: string) => void;
  onOpenDateDayView: (iso: string) => void;
  onShiftSelectedDay: (delta: number) => void;
  onOpenAgenda: (agendaId: string) => void;
}

export function DoneCheckIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      data-status-done-icon="true"
      className={`${className} shrink-0`}
      viewBox="0 0 20 20"
      fill="none"
      aria-label="Status: Selesai"
      role="img"
    >
      <circle cx="10" cy="10" r="9" fill="#215C46" />
      <path
        d="M6.2 10.2L8.8 12.8L13.8 7.5"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StatusDot({ status }: { status: AgendaStatus }) {
  const color = STATUS_DOT_COLORS[status] || STATUS_DOT_COLORS['Belum Dimulai'];
  return (
    <span
      className="w-2 h-2 rounded-full shrink-0 inline-block"
      style={{ backgroundColor: color }}
      aria-label={`Status: ${status}`}
    />
  );
}

export default function CalendarGrid({
  viewMode,
  currentYear,
  currentMonth,
  selectedDateStr,
  todayIso,
  agendas,
  sortMode,
  getSectionById,
  onSelectDate,
  onOpenDateDayView,
  onShiftSelectedDay,
  onOpenAgenda,
}: CalendarGridProps) {
  const periodLabel = `${MONTH_NAMES_ID[currentMonth]} ${currentYear}`;

  const getAgendasForDate = (iso: string) =>
    sortAgendasByMode(
      agendas.filter((a) => iso >= a.startDate && iso <= a.targetEndDate),
      sortMode
    );

  if (viewMode === 'week') {
    const { weekDates, weekStartStr, weekEndStr } = getWeekBoundsForDate(selectedDateStr);
    const weekAgendaIds = new Set(
      agendas
        .filter((a) => a.targetEndDate >= weekStartStr && a.startDate <= weekEndStr)
        .map((a) => a.id)
    );

    return (
      <section
        aria-label={`Kalender Mingguan ${periodLabel}`}
        className="flex-1 bg-surface border border-border rounded-lg overflow-x-auto flex flex-col"
      >
        <div className="px-lg py-sm border-b border-border bg-surface flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="text-title-sm text-on-surface tabular-nums">
              {formatShortDateID(weekStartStr)} – {formatShortDateID(weekEndStr)}
            </span>
            <span className="text-label-md text-muted-text tabular-nums">
              • {weekAgendaIds.size} agenda minggu ini
            </span>
          </div>
          <div className="inline-flex items-center gap-xs">
            <button
              type="button"
              onClick={() => onShiftSelectedDay(-7)}
              aria-label="Minggu sebelumnya"
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-border bg-surface text-label-md text-on-surface hover:bg-surface-subtle transition-colors duration-state-change"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Minggu Seb.</span>
            </button>
            <button
              type="button"
              onClick={() => onShiftSelectedDay(7)}
              aria-label="Minggu berikutnya"
              className="inline-flex items-center gap-xs px-sm py-xs rounded border border-border bg-surface text-label-md text-on-surface hover:bg-surface-subtle transition-colors duration-state-change"
            >
              <span>Minggu Ber.</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="min-w-[820px] flex-1 flex flex-col">
          <div className="grid grid-cols-7 border-b border-border bg-surface-subtle">
            {weekDates.map((d, idx) => {
              const iso = formatDateISO(d);
              const isSelected = iso === selectedDateStr;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => onSelectDate(iso)}
                  className={`p-md text-center border-r last:border-r-0 border-border hover:bg-surface-hover/50 ${
                    isSelected ? 'bg-soft-green/50' : ''
                  }`}
                >
                  <span className="block text-label-md text-muted-text">
                    {DAY_SHORT_MON_FIRST[idx]}
                  </span>
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 mt-xs rounded-full text-title-sm tabular-nums ${
                      isToday
                        ? 'bg-primary text-on-primary'
                        : isSelected
                          ? 'bg-soft-green text-on-soft-green'
                          : 'text-on-surface'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex-1 grid grid-cols-7 divide-x divide-border min-h-[420px]">
            {weekDates.map((d, idx) => {
              const iso = formatDateISO(d);
              const dayAgendas = getAgendasForDate(iso);
              const isWeekend = idx >= 5;
              return (
                <div
                  key={iso}
                  onClick={() => onSelectDate(iso)}
                  className={`p-sm flex flex-col gap-sm cursor-pointer ${
                    isWeekend ? 'bg-weekend-bg' : 'bg-surface'
                  }`}
                >
                  {dayAgendas.length === 0 ? (
                    <span className="text-label-md text-muted-text/70 italic p-xs">Kosong</span>
                  ) : (
                    dayAgendas.map((agenda) => {
                      const sec = getSectionById(agenda.sectionId);
                      const isDone = agenda.status === 'Selesai';
                      const deadlineBadge = getDeadlineBadgeInfo(agenda, todayIso);
                      return (
                        <button
                          key={agenda.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAgenda(agenda.id);
                          }}
                          style={getSectionStyle(sec)}
                          title={`${sec.name} — ${agenda.title} (${agenda.status})`}
                          className={`event-bar-hover p-sm rounded-sm border text-left flex flex-col gap-xs ${
                            isDone ? 'opacity-75' : ''
                          }`}
                        >
                          <span className="text-[11px] font-semibold flex items-center justify-between gap-xs">
                            <span className="flex items-center gap-xs min-w-0">
                              {!isDone && <StatusDot status={agenda.status} />}
                              <span className="truncate">{sec.name}</span>
                            </span>
                            {isDone && <DoneCheckIcon className="w-4 h-4" />}
                          </span>
                          <span className="text-label-md font-medium line-clamp-2">
                            {agenda.title}
                          </span>
                          <span className="text-[11px] opacity-85 tabular-nums">
                            Target: {formatShortDateID(agenda.targetEndDate)}
                          </span>
                          {!isDone &&
                            (deadlineBadge.tone === 'overdue' ||
                              deadlineBadge.tone === 'today' ||
                              deadlineBadge.tone === 'soon') && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface/85 text-on-surface w-fit">
                                {deadlineBadge.label}
                              </span>
                            )}
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (viewMode === 'day') {
    const dayAgendas = getAgendasForDate(selectedDateStr);
    return (
      <section
        aria-label={`Kalender Harian ${formatFullDateID(selectedDateStr)}`}
        className="flex-1 bg-surface border border-border rounded-lg overflow-x-auto flex flex-col"
      >
        <div className="p-xl border-b border-border bg-surface-subtle flex items-center justify-between">
          <div>
            <h3 className="font-headline text-headline-md text-on-surface">
              {formatFullDateID(selectedDateStr)}
            </h3>
            <p className="text-body-sm text-muted-text">{dayAgendas.length} agenda kegiatan</p>
          </div>
          <div className="flex items-center gap-sm">
            <button
              type="button"
              onClick={() => onShiftSelectedDay(-1)}
              aria-label="Hari sebelumnya"
              className="p-sm rounded border border-border bg-surface hover:bg-surface-subtle"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onShiftSelectedDay(1)}
              aria-label="Hari berikutnya"
              className="p-sm rounded border border-border bg-surface hover:bg-surface-subtle"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-xl flex flex-col gap-md flex-1">
          {dayAgendas.length === 0 ? (
            <div className="py-3xl text-center text-muted-text">
              Tidak ada agenda kegiatan pada tanggal ini.
            </div>
          ) : (
            dayAgendas.map((agenda) => {
              const sec = getSectionById(agenda.sectionId);
              const duration = getDurationDays(agenda.startDate, agenda.targetEndDate);
              return (
                <button
                  key={agenda.id}
                  type="button"
                  onClick={() => onOpenAgenda(agenda.id)}
                  className="w-full p-lg rounded-lg border border-border bg-surface hover:bg-surface-subtle text-left flex items-center justify-between gap-md transition-colors duration-state-change"
                >
                  <div className="flex flex-col gap-xs min-w-0">
                    <span
                      className="inline-flex items-center gap-xs w-fit px-sm py-0.5 rounded-full border text-label-sm"
                      style={getSectionStyle(sec)}
                    >
                      {sec.name}
                    </span>
                    <p className="text-title-sm text-on-surface truncate">{agenda.title}</p>
                    <p className="text-body-sm text-muted-text tabular-nums">
                      {formatShortDateID(agenda.startDate)} – {formatShortDateID(agenda.targetEndDate)} •{' '}
                      {duration} hari
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-xs px-md py-xs rounded-full text-label-sm shrink-0 ${
                      STATUS_STYLES[agenda.status]
                    }`}
                  >
                    {agenda.status === 'Selesai' && <DoneCheckIcon className="w-3.5 h-3.5" />}
                    <span>{agenda.status}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>
    );
  }

  // Month View (Default — continuous multi-day lanes)
  const monthBuckets = getMonthWeekBuckets(currentYear, currentMonth, agendas, sortMode);

  const weeks = monthBuckets.map(({ weekDates, weekStartStr, weekEndStr, agendas: weekAgendas }) => {
    const MAX_VISIBLE_LANES = 2;
    const lanes: { agenda: Agenda; startCol: number; endCol: number }[][] = [];
    const overflowByDay = [0, 0, 0, 0, 0, 0, 0];

    weekAgendas.forEach((agenda) => {
      if (!isIsoDateString(agenda.startDate) || !isIsoDateString(agenda.targetEndDate)) return;
      const segStart = agenda.startDate < weekStartStr ? weekStartStr : agenda.startDate;
      const segEnd = agenda.targetEndDate > weekEndStr ? weekEndStr : agenda.targetEndDate;
      const startCol = Math.max(
        0,
        Math.min(6, Math.round((parseDate(segStart).getTime() - weekDates[0].getTime()) / 86400000))
      );
      const endCol = Math.max(
        startCol,
        Math.min(6, Math.round((parseDate(segEnd).getTime() - weekDates[0].getTime()) / 86400000))
      );

      let placed = false;
      for (const lane of lanes) {
        const conflict = lane.some((item) => !(endCol < item.startCol || startCol > item.endCol));
        if (!conflict) {
          lane.push({ agenda, startCol, endCol });
          placed = true;
          break;
        }
      }
      if (!placed) {
        lanes.push([{ agenda, startCol, endCol }]);
      }
    });

    const visibleLanes = lanes.slice(0, MAX_VISIBLE_LANES);
    if (lanes.length > MAX_VISIBLE_LANES) {
      for (let l = MAX_VISIBLE_LANES; l < lanes.length; l++) {
        lanes[l].forEach((item) => {
          for (let c = item.startCol; c <= item.endCol; c++) {
            overflowByDay[c]++;
          }
        });
      }
    }

    return { weekDates, weekStartStr, weekEndStr, visibleLanes, overflowByDay };
  });

  return (
    <section
      aria-label={`Kalender ${periodLabel}`}
      className="flex-1 bg-surface border border-border rounded-lg overflow-x-auto flex flex-col"
    >
      <div className="min-w-[820px] flex-1 flex flex-col">
        <div className="grid grid-cols-7 border-b border-border bg-surface-subtle">
          {DAY_SHORT_MON_FIRST.map((day, idx) => (
            <div
              key={day}
              className={`px-md py-sm text-center border-r last:border-r-0 border-border ${
                idx >= 5 ? 'text-muted-text' : 'text-on-surface'
              }`}
            >
              <span className="text-label-sm uppercase tracking-wide">{day}</span>
            </div>
          ))}
        </div>

        <div className="flex-1 flex flex-col divide-y divide-border">
          {weeks.map(({ weekDates, weekStartStr, weekEndStr, visibleLanes, overflowByDay }) => (
            <div key={weekStartStr} className="relative min-h-[154px] flex-1 flex flex-col">
              {/* Day Cells */}
              <div className="grid grid-cols-7 flex-1 divide-x divide-border">
                {weekDates.map((dateObj, colIdx) => {
                  const iso = formatDateISO(dateObj);
                  const isCurrentMonth = dateObj.getMonth() === currentMonth;
                  const isWeekend = colIdx >= 5;
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDateStr;

                  let cellBg = isWeekend ? 'bg-weekend-bg' : 'bg-surface';
                  if (isSelected) cellBg = 'bg-soft-green/35';

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => onSelectDate(iso)}
                      aria-label={formatFullDateID(iso)}
                      aria-pressed={isSelected}
                      className={`${cellBg} text-left p-sm flex flex-col justify-between hover:bg-surface-hover/50 transition-colors duration-state-change relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                        isSelected ? 'ring-2 ring-inset ring-primary' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-xs">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-full tabular-nums text-label-lg shrink-0 ${
                            isToday
                              ? 'bg-primary text-on-primary'
                              : isSelected
                                ? 'bg-soft-green text-on-soft-green'
                                : isCurrentMonth
                                  ? 'text-on-surface'
                                  : 'text-muted-text'
                          }`}
                        >
                          {dateObj.getDate()}
                        </span>
                        {isToday && (
                          <span className="text-label-md text-primary whitespace-nowrap">
                            Hari Ini
                          </span>
                        )}
                      </div>

                      {overflowByDay[colIdx] > 0 && (
                        <div className="mt-auto pt-xs">
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDateDayView(iso);
                            }}
                            className="text-label-md text-primary whitespace-nowrap hover:underline"
                          >
                            +{overflowByDay[colIdx]} agenda lainnya
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Multi-day Continuous Event Bars */}
              {visibleLanes.length > 0 && (
                <div className="absolute inset-x-0 top-10 px-xs flex flex-col gap-xs pointer-events-none">
                  {visibleLanes.map((lane, laneIdx) => (
                    <div key={laneIdx} className="grid grid-cols-7 gap-x-xs">
                      {lane.map(({ agenda, startCol, endCol }) => {
                        const span = endCol - startCol + 1;
                        const sec = getSectionById(agenda.sectionId);
                        const startsBefore = agenda.startDate < weekStartStr;
                        const endsAfter = agenda.targetEndDate > weekEndStr;
                        const isDone = agenda.status === 'Selesai';
                        const radiusClass = `${startsBefore ? 'rounded-l-none' : 'rounded-l-sm'} ${
                          endsAfter ? 'rounded-r-none' : 'rounded-r-sm'
                        }`;

                        return (
                          <button
                            key={agenda.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenAgenda(agenda.id);
                            }}
                            style={{
                              ...getSectionStyle(sec),
                              gridColumn: `${startCol + 1} / span ${span}`,
                            }}
                            title={`${sec.name} — ${agenda.title} (${agenda.status})`}
                            className={`pointer-events-auto event-bar-hover min-h-[40px] px-sm py-1 ${radiusClass} border flex items-center justify-between gap-xs text-left overflow-hidden transition-all duration-state-change shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
                          >
                            <span className="flex flex-col justify-center min-w-0 flex-1">
                              <span className="flex items-center gap-1 min-w-0 leading-tight">
                                {!isDone && <StatusDot status={agenda.status} />}
                                <span className="text-[11px] font-semibold truncate opacity-90">
                                  {sec.name}
                                </span>
                              </span>
                              <span className="text-[12px] font-medium truncate leading-tight">
                                {agenda.title}
                              </span>
                            </span>
                            {isDone && <DoneCheckIcon className="w-4 h-4" />}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
