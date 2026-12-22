import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth-session';
import {
  findActiveEmployeeByEmail,
  loadDirectorySnapshot,
  normalizeEmail,
} from '@/lib/directory';
import { isDevEmailLoginAllowed } from '@/lib/google-oauth';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  if (!isDevEmailLoginAllowed()) {
    return NextResponse.json(
      {
        ok: false,
        code: 'GOOGLE_OAUTH_REQUIRED',
        error: 'Login email langsung dinonaktifkan. Silakan masuk menggunakan akun Google Anda.',
      },
      { status: 403 }
    );
  }

  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Format body JSON tidak valid.' },
      { status: 400 }
    );
  }

  const email = normalizeEmail(body.email);
  if (!email || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'Masukkan alamat email pegawai yang valid.' },
      { status: 400 }
    );
  }

  const secure = isSecureRequest(req);
  const snapshot = await loadDirectorySnapshot();
  const employee = findActiveEmployeeByEmail(snapshot.employees, email);

  if (!employee) {
    const deniedRes = NextResponse.json(
      {
        ok: false,
        code: 'ACCESS_DENIED',
        email,
        error:
          'Akun Anda belum terdaftar atau tidak memiliki akses ke sistem monitoring kegiatan pegawai.',
      },
      { status: 403 }
    );
    deniedRes.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
    return deniedRes;
  }

  const token = signSessionToken(employee, 'dev-email');
  const res = NextResponse.json({
    ok: true,
    user: employee,
  });
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(undefined, secure));
  return res;
}
