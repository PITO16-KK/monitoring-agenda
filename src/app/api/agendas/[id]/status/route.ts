import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth-session';
import { findActiveEmployeeByEmail, normalizeEmail } from '@/lib/directory';
import { isAdminEmail } from '@/lib/google-oauth';
import { isGoogleSheetsConfigured, updateAgendaStatusInSheets } from '@/lib/google-sheets';
import { DEFAULT_EMPLOYEES } from '@/lib/mock-data';
import type { AgendaStatus } from '@/types/agenda';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const tokenResult = verifySessionToken(token);

  if (!tokenResult.valid) {
    const isExpired = tokenResult.reason === 'expired';
    const res = NextResponse.json(
      {
        ok: false,
        code: isExpired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        error: isExpired
          ? 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.'
          : 'Autentikasi diperlukan untuk memperbarui agenda.',
      },
      { status: 401 }
    );
    if (tokenResult.reason !== 'missing') {
      res.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, isSecureRequest(req)));
    }
    return res;
  }

  const { id } = await context.params;
  const agendaId = decodeURIComponent(id || '').trim();

  if (!agendaId) {
    return NextResponse.json({ ok: false, error: 'ID agenda tidak valid.' }, { status: 400 });
  }

  let body: {
    status?: AgendaStatus;
    documentationUrl?: string | null;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Format body JSON tidak valid.' }, { status: 400 });
  }

  if (!body.status) {
    return NextResponse.json({ ok: false, error: 'status wajib diisi.' }, { status: 400 });
  }

  // Actor identity is strictly derived from the verified server-side session email
  const actorEmployeeId = tokenResult.payload.empId;
  const actorEmail = normalizeEmail(tokenResult.payload.email);
  const actorName = tokenResult.payload.name;
  const adminOverride = isAdminEmail(actorEmail);

  if (!isGoogleSheetsConfigured()) {
    const mockActor = findActiveEmployeeByEmail(DEFAULT_EMPLOYEES, actorEmail);
    if (!adminOverride && !mockActor) {
      return NextResponse.json(
        { ok: false, error: 'Akun pegawai aktif tidak ditemukan.' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        mode: 'mock',
        error: 'Google Sheets API belum dikonfigurasi di server.',
      },
      { status: 503 }
    );
  }

  try {
    const result = await updateAgendaStatusInSheets({
      agendaId,
      actorEmployeeId,
      actorEmail,
      actorName,
      isAdmin: adminOverride,
      status: body.status,
      documentationUrl: body.documentationUrl,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.statusCode }
      );
    }

    return NextResponse.json({
      ok: true,
      message: 'Status agenda berhasil disimpan ke Google Spreadsheet.',
      agenda: result.agenda,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memperbarui Google Spreadsheet.',
      },
      { status: 500 }
    );
  }
}
