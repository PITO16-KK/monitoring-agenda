import { NextResponse } from 'next/server';
import { fetchAllFromGoogleSheets, isGoogleSheetsConfigured } from '@/lib/google-sheets';
import { DEFAULT_AGENDAS, DEFAULT_EMPLOYEES, DEFAULT_SECTIONS } from '@/lib/mock-data';
import type { BootstrapResponse } from '@/types/agenda';

export const dynamic = 'force-dynamic';

export async function GET() {
  const googleFormUrl =
    process.env.NEXT_PUBLIC_GOOGLE_FORM_URL?.trim() || 'https://docs.google.com/forms/';

  if (!isGoogleSheetsConfigured()) {
    const fallback: BootstrapResponse = {
      ok: true,
      source: 'mock',
      syncedAt: new Date().toISOString(),
      googleFormUrl,
      sections: DEFAULT_SECTIONS,
      employees: DEFAULT_EMPLOYEES,
      agendas: DEFAULT_AGENDAS,
    };
    return NextResponse.json(fallback);
  }

  try {
    const live = await fetchAllFromGoogleSheets();
    const payload: BootstrapResponse = {
      ok: true,
      source: 'google-sheets',
      spreadsheetName: live.spreadsheetName,
      syncedAt: new Date().toISOString(),
      googleFormUrl,
      sections: live.sections.length > 0 ? live.sections : DEFAULT_SECTIONS,
      employees: live.employees.length > 0 ? live.employees : DEFAULT_EMPLOYEES,
      agendas: live.agendas,
    };
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membaca Google Spreadsheet.';
    const fallback: BootstrapResponse = {
      ok: true,
      source: 'mock',
      syncedAt: new Date().toISOString(),
      googleFormUrl,
      sections: DEFAULT_SECTIONS,
      employees: DEFAULT_EMPLOYEES,
      agendas: DEFAULT_AGENDAS,
      warning: `Gagal terhubung ke Google Sheets (${message}). Menampilkan data fallback.`,
    };
    return NextResponse.json(fallback);
  }
}
