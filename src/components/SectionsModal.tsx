'use client';

import React from 'react';
import { X } from 'lucide-react';
import type { Agenda, Employee, Section } from '@/types/agenda';
import { getInitials, getSectionStyle } from '@/lib/mock-data';

interface SectionsModalProps {
  open: boolean;
  sections: Section[];
  employees: Employee[];
  periodAgendas: Agenda[];
  onClose: () => void;
  onFilterSection: (sectionId: string) => void;
}

export default function SectionsModal({
  open,
  sections,
  employees,
  periodAgendas,
  onClose,
  onFilterSection,
}: SectionsModalProps) {
  if (!open) return null;

  const activeSections = sections.filter((s) => s.isActive);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/35 p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sec-dir-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-surface border border-border p-2xl text-on-surface shadow-xl">
        <header className="flex items-center justify-between pb-md border-b border-border mb-lg">
          <div>
            <h2 id="sec-dir-title" className="font-headline text-headline-md text-on-surface">
              Daftar Bagian Riset
            </h2>
            <p className="text-body-sm text-muted-text">Departemen Riset PT Pupuk Kujang</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded border border-border flex items-center justify-center text-muted-text hover:bg-surface-subtle"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex flex-col gap-sm mb-lg max-h-80 overflow-y-auto">
          {activeSections.map((sec) => {
            const empCount = employees.filter((e) => e.isActive && e.sectionId === sec.id).length;
            const agendaCount = periodAgendas.filter((a) => a.sectionId === sec.id).length;
            return (
              <div
                key={sec.id}
                className="flex items-center justify-between p-md rounded-lg border border-border bg-surface-subtle/40"
              >
                <div className="flex items-center gap-md min-w-0">
                  <span
                    className="w-8 h-8 rounded-lg border flex items-center justify-center text-label-sm shrink-0"
                    style={getSectionStyle(sec)}
                  >
                    {getInitials(sec.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-title-sm text-on-surface truncate">{sec.name}</p>
                    <p className="text-label-md text-muted-text">
                      {empCount} pegawai • {agendaCount} agenda periode ini
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onFilterSection(sec.id)}
                  className="text-label-lg text-primary hover:underline shrink-0"
                >
                  Filter Kalender
                </button>
              </div>
            );
          })}
        </div>

        <p className="text-label-md text-muted-text bg-surface-subtle border border-border rounded-lg p-md">
          Halaman penuh Daftar Bagian akan diimplementasikan pada tahap berikutnya. Gunakan daftar
          di atas untuk memfilter kalender berdasarkan bagian.
        </p>
      </div>
    </div>
  );
}
