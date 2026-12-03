import { NextResponse } from 'next/server';
import { checkSheetsHealth, isGoogleSheetsConfigured } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isGoogleSheetsConfigured()) {
    return NextResponse.json({
      ok: true,
      mode: 'mock',
      message: 'Google Sheets Service Account belum dikonfigurasi. Berjalan dalam Mode Mock Lokal.',
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const info = await checkSheetsHealth();
    return NextResponse.json({
      ok: true,
      mode: 'google-sheets',
      ...info,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'error',
        error: err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheets API.',
      },
      { status: 500 }
    );
  }
}
