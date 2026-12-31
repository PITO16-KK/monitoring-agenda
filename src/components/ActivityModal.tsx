'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Copy, ExternalLink, Link2, MapPin, X } from 'lucide-react';
import type { Agenda, AgendaStatus, Employee, Section } from '@/types/agenda';
import {
  formatShortDateID,
  getDurationDays,
  getInitials,
  getSectionStyle,
  normalizeAndValidateDocUrl,
  STATUS_STYLES,
} from '@/lib/mock-data';

interface ActivityModalProps {
  agenda: Agenda | null;
  section: Section | null;
  pic: Employee | null;
  isOwner: boolean;
  isAdmin?: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (agendaId: string, newStatus: AgendaStatus, docUrl: string | null) => Promise<void>;
  onCopyToast: (msg: string) => void;
}

export default function ActivityModal({
  agenda,
  section,
  pic,
  isOwner,
  isAdmin = false,
  isSaving,
  onClose,
  onSave,
  onCopyToast,
}: ActivityModalProps) {
  const [statusDraft, setStatusDraft] = useState<AgendaStatus>('Belum Dimulai');
  const [docUrlDraft, setDocUrlDraft] = useState('');
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  useEffect(() => {
    if (agenda) {
      setStatusDraft(agenda.status);
      setDocUrlDraft(agenda.documentationUrl || '');
      setShowDiscardConfirm(false);
    }
  }, [agenda]);

  if (!agenda || !section) return null;

  const duration = getDurationDays(agenda.startDate, agenda.targetEndDate);
  const picName = pic?.name || 'PIC Tidak Terdaftar';
  const picInitials = getInitials(picName);
  const savedDocCheck = normalizeAndValidateDocUrl(agenda.documentationUrl);
  const hasSavedDoc = Boolean(savedDocCheck.valid && savedDocCheck.url);

  const canEdit = isOwner || isAdmin;
  const initialDoc = (agenda.documentationUrl || '').trim();
  const hasUnsavedChanges =
    canEdit &&
    (statusDraft !== agenda.status ||
      (statusDraft === 'Selesai' && docUrlDraft.trim() !== initialDoc));

  const draftDocCheck =
    statusDraft === 'Selesai'
      ? normalizeAndValidateDocUrl(docUrlDraft)
      : { valid: true, url: null, error: '' };

  const canSave = hasUnsavedChanges && draftDocCheck.valid && !isSaving;

  const attemptClose = () => {
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  const handleCopyDocLink = async () => {
    if (!savedDocCheck.url) return;
    try {
      await navigator.clipboard.writeText(savedDocCheck.url);
      onCopyToast('Link dokumentasi berhasil disalin.');
    } catch {
      onCopyToast(`Link dokumentasi: ${savedDocCheck.url}`);
    }
  };

  const handleSubmit = async () => {
    if (!canSave) return;
    await onSave(agenda.id, statusDraft, statusDraft === 'Selesai' ? draftDocCheck.url : null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/35 sm:p-lg"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) attemptClose();
      }}
    >
      <div className="w-full max-w-[640px] max-sm:h-full max-sm:max-h-full max-sm:rounded-none max-h-[90vh] rounded-xl bg-surface border border-border text-on-surface shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <header className="px-2xl py-lg border-b border-border flex items-start justify-between gap-md shrink-0">
          <div className="flex flex-col gap-xs min-w-0">
            <div className="flex flex-wrap items-center gap-sm">
              <span className="font-mono text-mono-sm text-muted-text bg-surface-subtle px-sm py-xs rounded border border-border">
                {agenda.id}
              </span>
              <span
                className="text-label-sm px-sm py-xs rounded-full border"
                style={getSectionStyle(section)}
              >
                {section.name}
              </span>
              <span
                className={`text-label-sm px-sm py-xs rounded-full ${
                  STATUS_STYLES[agenda.status] || STATUS_STYLES['Belum Dimulai']
                }`}
              >
                {agenda.status}
              </span>
              {isOwner ? (
                <span className="text-label-sm px-sm py-xs rounded-full bg-soft-green text-on-soft-green">
                  Agenda milik Anda
                </span>
              ) : isAdmin ? (
                <span className="text-label-sm px-sm py-xs rounded-full bg-soft-blue text-on-soft-blue">
                  Wewenang Admin
                </span>
              ) : null}
            </div>
            <h2 id="modal-title" className="font-headline text-headline-md text-on-surface mt-xs">
              {agenda.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={attemptClose}
            aria-label="Tutup dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded border border-border text-muted-text hover:bg-surface-subtle shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-2xl py-xl flex flex-col gap-lg">
          {/* PIC & Location (PIC name ONLY displayed in Detail Modal) */}
          <div className="flex flex-wrap items-center justify-between gap-md shrink-0">
            <div className="flex items-center gap-md">
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center text-label-sm shrink-0 border"
                style={getSectionStyle(section)}
              >
                {picInitials}
              </span>
              <div className="flex flex-col">
                <span className="text-label-md text-muted-text">PIC Kegiatan</span>
                <span className="text-title-sm text-on-surface">
                  {picName}
                  {isOwner ? ' (Anda)' : ''}
                </span>
                <span className="text-label-md text-muted-text">
                  Bagian {section.name} • Departemen Riset
                </span>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-label-md text-muted-text block">Lokasi Kegiatan</span>
              <span className="text-label-lg text-on-surface inline-flex items-center gap-xs">
                <MapPin className="w-3.5 h-3.5 text-muted-text" />
                <span>{agenda.location || 'Kantor Riset'}</span>
              </span>
            </div>
          </div>

          {/* Schedule Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-md p-lg rounded-lg bg-surface-subtle border border-border shrink-0">
            <div>
              <span className="text-label-md text-muted-text block">Tanggal Mulai</span>
              <span className="text-title-sm text-on-surface tabular-nums">
                {formatShortDateID(agenda.startDate)}
              </span>
            </div>
            <div>
              <span className="text-label-md text-muted-text block">Target Selesai</span>
              <span className="text-title-sm text-on-surface tabular-nums">
                {formatShortDateID(agenda.targetEndDate)}
              </span>
            </div>
            <div>
              <span className="text-label-md text-muted-text block">Durasi Kegiatan</span>
              <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                {duration} hari
              </span>
            </div>
            <div className="col-span-2 sm:col-span-3 pt-sm border-t border-border">
              <span className="text-label-md text-muted-text block">Tanggal Realisasi Selesai</span>
              {agenda.actualEndDate ? (
                <span className="text-title-sm text-primary tabular-nums">
                  {formatShortDateID(agenda.actualEndDate)}
                </span>
              ) : (
                <span className="text-body-sm text-muted-text">Belum selesai</span>
              )}
            </div>
          </div>

          {/* Description & Notes */}
          <div className="flex flex-col gap-md shrink-0">
            <div>
              <span className="text-label-md text-muted-text block mb-xs">Deskripsi Kegiatan</span>
              <p className="text-body-md text-on-surface">
                {agenda.description || 'Tidak ada deskripsi kegiatan.'}
              </p>
            </div>
            <div>
              <span className="text-label-md text-muted-text block mb-xs">Catatan</span>
              <p className="text-body-sm text-muted-text bg-surface-subtle border border-border rounded-lg p-md">
                {agenda.notes || 'Tidak ada catatan.'}
              </p>
            </div>
          </div>

          {/* Bukti Penyelesaian (Visible to ALL users when Selesai or link present) */}
          {(hasSavedDoc || agenda.status === 'Selesai') && (
            <div className="shrink-0">
              <span className="text-label-md text-muted-text block mb-xs">
                Bukti Penyelesaian (Link Dokumentasi)
              </span>
              {hasSavedDoc && savedDocCheck.url ? (
                <div className="flex items-center justify-between gap-sm p-md rounded-lg bg-soft-green/40 border border-soft-green-border">
                  <a
                    href={savedDocCheck.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center gap-sm min-w-0 flex-1 hover:opacity-85 transition-opacity"
                  >
                    <span className="w-8 h-8 rounded bg-surface border border-soft-green-border text-primary flex items-center justify-center shrink-0">
                      <Link2 className="w-4 h-4" />
                    </span>
                    <span className="flex flex-col min-w-0">
                      <span className="text-label-lg text-on-soft-green leading-tight inline-flex items-center gap-xs">
                        <span>Buka Dokumentasi</span>
                        <ExternalLink className="w-3.5 h-3.5 text-primary shrink-0 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                      <span className="font-mono text-mono-sm text-primary truncate">
                        {savedDocCheck.url}
                      </span>
                    </span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyDocLink}
                    title="Salin link dokumentasi"
                    className="inline-flex items-center gap-xs px-sm py-xs rounded border border-soft-green-border bg-surface text-on-soft-green hover:bg-soft-green text-label-md shrink-0 transition-colors duration-state-change"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin</span>
                  </button>
                </div>
              ) : (
                <p className="text-body-sm text-muted-text bg-surface-subtle border border-border rounded-lg p-md">
                  Belum ada link dokumentasi penyelesaian yang dilampirkan.
                </p>
              )}
            </div>
          )}

          {/* Owner or Admin Status & Documentation Input (Hidden completely for non-owners) */}
          {canEdit && (
            <div className="p-lg rounded-lg border border-border bg-surface flex flex-col gap-md shrink-0">
              <div className="flex flex-col gap-xs">
                <label htmlFor="modal-status-select" className="text-label-lg text-on-surface">
                  Perbarui Status Agenda
                </label>
                <select
                  id="modal-status-select"
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as AgendaStatus)}
                  className="w-full rounded border border-border bg-surface text-body-md text-on-surface px-md py-sm focus:border-primary focus:ring-primary"
                >
                  <option value="Belum Dimulai">Belum Dimulai</option>
                  <option value="Dalam Proses">Dalam Proses</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>

              {statusDraft === 'Selesai' && (
                <div className="flex flex-col gap-xs pt-sm border-t border-border">
                  <label htmlFor="modal-doc-url" className="text-label-lg text-on-surface">
                    Link Dokumentasi Penyelesaian
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-muted-text absolute left-md top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="modal-doc-url"
                      type="url"
                      value={docUrlDraft}
                      onChange={(e) => setDocUrlDraft(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="w-full pl-3xl pr-md py-sm rounded border border-border bg-surface text-body-sm text-on-surface placeholder:text-muted-text focus:border-primary focus:ring-primary"
                    />
                  </div>
                  <p className="text-label-md text-muted-text">
                    Tautan bukti atau dokumentasi hasil pekerjaan yang telah selesai (Google Drive,
                    Docs, PDF, dll.).
                  </p>
                  {!draftDocCheck.valid && (
                    <p className="text-label-md text-error">{draftDocCheck.error}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Last Updated */}
          <div className="flex items-center justify-between text-muted-text shrink-0">
            <span className="inline-flex items-center gap-xs">
              <Clock className="w-3.5 h-3.5" />
              <span className="text-label-md">Terakhir Diperbarui: {agenda.updatedAt || '-'}</span>
            </span>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-2xl py-lg border-t border-border bg-surface-subtle flex items-center justify-end gap-sm shrink-0">
          {canEdit ? (
            <>
              <button
                type="button"
                onClick={attemptClose}
                className="px-lg py-sm rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle"
              >
                <span className="text-label-lg">Batal</span>
              </button>
              <button
                type="button"
                disabled={!canSave}
                onClick={handleSubmit}
                className="px-lg py-sm rounded bg-primary text-on-primary hover:bg-primary-hover disabled:bg-surface-subtle disabled:text-muted-text disabled:border disabled:border-border disabled:cursor-not-allowed transition-colors duration-state-change"
              >
                <span className="text-label-lg">
                  {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-lg py-sm rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle"
            >
              <span className="text-label-lg">Tutup</span>
            </button>
          )}
        </footer>
      </div>

      {/* Unsaved Changes Confirmation Dialog */}
      {showDiscardConfirm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-on-surface/40 p-lg"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl bg-surface border border-border p-2xl text-on-surface shadow-xl">
            <header className="mb-sm">
              <h3 className="font-headline text-title-md text-on-surface">Batalkan perubahan?</h3>
            </header>
            <p className="text-body-sm text-muted-text mb-xl">
              Perubahan status atau link dokumentasi yang belum disimpan akan hilang jika Anda
              menutup jendela ini.
            </p>
            <footer className="flex items-center justify-end gap-sm">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-lg py-sm rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle"
              >
                <span className="text-label-lg">Lanjut Mengubah</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="px-lg py-sm rounded bg-error text-on-error hover:opacity-90"
              >
                <span className="text-label-lg">Buang Perubahan</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
