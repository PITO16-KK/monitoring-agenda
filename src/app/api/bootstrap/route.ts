import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateWithDirectory,
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-session';
import type { BootstrapResponse } from '@/types/agenda';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await authenticateWithDirectory();
  const secure = isSecureRequest(req);

  if (!auth.ok) {
    if (auth.reason === 'denied') {
      const deniedRes = NextResponse.json(
        {
          ok: false,
          code: 'ACCESS_DENIED',
          email: auth.email,
          error: 'Akun pegawai Anda tidak aktif atau tidak terdaftar.',
        },
        { status: 403 }
      );
      deniedRes.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
      return deniedRes;
    }

    const isExpired = auth.reason === 'expired';
    const unauthRes = NextResponse.json(
      {
        ok: false,
        code: isExpired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
        error: isExpired
          ? 'Sesi Anda telah berakhir. Silakan masuk kembali.'
          : 'Autentikasi diperlukan untuk mengakses data.',
      },
      { status: 401 }
    );
    if (auth.reason !== 'missing') {
      unauthRes.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
    }
    return unauthRes;
  }

  const { snapshot, employee, isAdmin } = auth;
  const payload: BootstrapResponse = {
    ok: true,
    source: snapshot.source,
    spreadsheetName: snapshot.spreadsheetName,
    syncedAt: new Date().toISOString(),
    googleFormUrl: snapshot.googleFormUrl,
    currentUser: employee,
    isAdmin,
    sections: snapshot.sections,
    employees: snapshot.employees,
    agendas: snapshot.agendas,
    ...(snapshot.warning ? { warning: snapshot.warning } : {}),
  };

  return NextResponse.json(payload);
}
