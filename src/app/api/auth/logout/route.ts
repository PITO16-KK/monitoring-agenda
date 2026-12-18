import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, isSecureRequest(req)));
  return res;
}
