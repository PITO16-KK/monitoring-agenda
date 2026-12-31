import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth-session';
import { normalizeEmail } from '@/lib/directory';
import { isAdminEmail } from '@/lib/google-oauth';
import { deleteAgendaInSheets, isGoogleSheetsConfigured } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

export async function DELETE(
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
          ? 'Sesi Anda telah berakhir. Silakan masuk kembali.'
          : 'Autentikasi diperlukan.',
      },
      { status: 401 }
    );
    if (tokenResult.reason !== 'missing') {
      res.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, isSecureRequest(req)));
    }
    return res;
  }

  const adminEmail = normalizeEmail(tokenResult.payload.email);
  if (!isAdminEmail(adminEmail)) {
    return NextResponse.json(
      { ok: false, error: 'Akses ditolak: hanya Admin yang berwenang menghapus agenda.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const agendaId = decodeURIComponent(id || '').trim();
  if (!agendaId) {
    return NextResponse.json({ ok: false, error: 'ID agenda tidak valid.' }, { status: 400 });
  }

  if (!isGoogleSheetsConfigured()) {
    return NextResponse.json(
      { ok: false, mode: 'mock', error: 'Google Sheets API belum dikonfigurasi di server.' },
      { status: 503 }
    );
  }

  try {
    const result = await deleteAgendaInSheets({
      agendaId,
      adminEmail,
      adminName: tokenResult.payload.name,
    });

    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.statusCode });
    }

    return NextResponse.json({
      ok: true,
      deletedId: result.deletedId,
      message: `Agenda ${result.deletedId} berhasil dihapus dari Google Spreadsheet.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menghapus agenda dari Google Spreadsheet.',
      },
      { status: 500 }
    );
  }
}
