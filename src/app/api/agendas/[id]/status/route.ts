import { NextRequest, NextResponse } from 'next/server';
import { isGoogleSheetsConfigured, updateAgendaStatusInSheets } from '@/lib/google-sheets';
import type { AgendaStatus } from '@/types/agenda';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const agendaId = decodeURIComponent(id || '').trim();

  if (!agendaId) {
    return NextResponse.json({ ok: false, error: 'ID agenda tidak valid.' }, { status: 400 });
  }

  let body: {
    actorEmployeeId?: string;
    status?: AgendaStatus;
    documentationUrl?: string | null;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Format body JSON tidak valid.' }, { status: 400 });
  }

  if (!body.actorEmployeeId || !body.status) {
    return NextResponse.json(
      { ok: false, error: 'actorEmployeeId dan status wajib diisi.' },
      { status: 400 }
    );
  }

  if (!isGoogleSheetsConfigured()) {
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
      actorEmployeeId: body.actorEmployeeId,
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
