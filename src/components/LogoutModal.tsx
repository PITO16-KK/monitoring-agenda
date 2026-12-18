'use client';

import React, { useEffect } from 'react';
import { LogOut } from 'lucide-react';

interface LogoutModalProps {
  open: boolean;
  userName?: string;
  userEmail?: string;
  isLoggingOut: boolean;
  onClose: () => void;
  onConfirmLogout: () => void;
}

export default function LogoutModal({
  open,
  userName,
  userEmail,
  isLoggingOut,
  onClose,
  onConfirmLogout,
}: LogoutModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoggingOut) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isLoggingOut, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoggingOut) onClose();
      }}
    >
      <div className="bg-surface border border-border rounded-xl w-full max-w-sm p-2xl shadow-xl flex flex-col items-center text-center gap-lg">
        <div className="w-12 h-12 rounded-full bg-surface-subtle border border-border text-on-surface flex items-center justify-center">
          <LogOut className="w-5 h-5" />
        </div>

        <div className="flex flex-col gap-xs">
          <h2 id="logout-title" className="font-headline text-headline-md text-on-surface">
            Keluar dari akun?
          </h2>
          <p className="text-body-sm text-muted-text">
            Anda perlu masuk kembali untuk mengakses kalender kegiatan.
          </p>
          {(userName || userEmail) && (
            <p className="text-label-md text-muted-text mt-xs px-sm py-xs rounded bg-surface-subtle border border-border truncate max-w-full">
              {userName}
              {userEmail ? ` · ${userEmail}` : ''}
            </p>
          )}
        </div>

        <div className="w-full flex items-center gap-sm pt-xs">
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center px-lg py-sm rounded bg-surface border border-border text-on-surface hover:bg-surface-subtle disabled:opacity-60 transition-colors duration-state-change"
          >
            <span className="text-label-lg">Batal</span>
          </button>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={onConfirmLogout}
            className="flex-1 inline-flex items-center justify-center px-lg py-sm rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-70 transition-colors duration-state-change"
          >
            <span className="text-label-lg">{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
