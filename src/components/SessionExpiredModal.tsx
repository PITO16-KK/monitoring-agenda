'use client';

import React from 'react';
import { ClockAlert } from 'lucide-react';

interface SessionExpiredModalProps {
  open: boolean;
  onConfirmLogin: () => void;
}

export default function SessionExpiredModal({
  open,
  onConfirmLogin,
}: SessionExpiredModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
    >
      <div className="bg-surface border border-border rounded-xl w-full max-w-md p-2xl shadow-xl flex flex-col items-center text-center gap-lg">
        <div className="w-12 h-12 rounded-full bg-surface-subtle border border-border text-primary flex items-center justify-center">
          <ClockAlert className="w-6 h-6" />
        </div>

        <div className="flex flex-col gap-xs">
          <h1 id="session-expired-title" className="font-headline text-headline-md text-on-surface">
            Sesi Anda telah berakhir.
          </h1>
          <p className="text-body-sm text-muted-text">
            Silakan masuk kembali untuk melanjutkan penggunaan sistem.
          </p>
        </div>

        <button
          type="button"
          onClick={onConfirmLogin}
          className="w-full inline-flex items-center justify-center px-lg py-md rounded bg-primary text-on-primary hover:bg-primary-hover transition-colors duration-state-change"
        >
          <span className="text-label-lg">Masuk Kembali</span>
        </button>
      </div>
    </div>
  );
}
