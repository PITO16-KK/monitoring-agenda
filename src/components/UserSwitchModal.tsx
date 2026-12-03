'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import type { Agenda, Employee, Section } from '@/types/agenda';
import { getInitials, getSectionStyle } from '@/lib/mock-data';

interface UserSwitchModalProps {
  open: boolean;
  employees: Employee[];
  agendas: Agenda[];
  currentUserId: string;
  getSectionById: (id: string) => Section;
  onSelectUser: (employeeId: string) => void;
  onClose: () => void;
}

export default function UserSwitchModal({
  open,
  employees,
  agendas,
  currentUserId,
  getSectionById,
  onSelectUser,
  onClose,
}: UserSwitchModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/35 p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-switch-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl bg-surface border border-border p-2xl text-on-surface shadow-xl">
        <header className="flex items-center justify-between pb-md border-b border-border mb-lg">
          <div>
            <h2 id="user-switch-title" className="font-headline text-headline-md text-on-surface">
              Simulasi Pengguna Aktif
            </h2>
            <p className="text-body-sm text-muted-text">
              Hak ubah status hanya dimiliki PIC sesuai kepemilikan agenda.
            </p>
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

        <div className="flex flex-col gap-xs max-h-80 overflow-y-auto pr-xs">
          {employees
            .filter((e) => e.isActive)
            .map((emp) => {
              const sec = getSectionById(emp.sectionId);
              const isCurrent = emp.id === currentUserId;
              const ownedCount = agendas.filter((a) => a.employeeId === emp.id).length;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => onSelectUser(emp.id)}
                  className={`w-full flex items-center justify-between gap-md p-md rounded-lg border text-left transition-colors duration-state-change ${
                    isCurrent
                      ? 'border-primary bg-soft-green/30'
                      : 'border-border bg-surface hover:bg-surface-subtle'
                  }`}
                >
                  <div className="flex items-center gap-md min-w-0">
                    <span
                      className="w-8 h-8 rounded-full border flex items-center justify-center text-label-sm shrink-0"
                      style={getSectionStyle(sec)}
                    >
                      {getInitials(emp.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-title-sm text-on-surface truncate">
                        {emp.name} {isCurrent ? '(Aktif)' : ''}
                      </p>
                      <p className="text-label-md text-muted-text truncate">
                        {sec.name} • {ownedCount} agenda
                      </p>
                    </div>
                  </div>
                  {isCurrent && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
}
