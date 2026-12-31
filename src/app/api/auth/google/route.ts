import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookieOptions, isSecureRequest } from '@/lib/auth-session';
import {
  createGoogleAuthUrl,
  encodeOAuthStateCookie,
  generateOAuthState,
  getOAuthOrigin,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_TTL_SECONDS,
  type GoogleOAuthMode,
} from '@/lib/google-oauth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getOAuthOrigin(req);

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=oauth_not_configured`);
  }

  const mode: GoogleOAuthMode =
    req.nextUrl.searchParams.get('mode') === 'admin' ? 'admin' : 'user';

  const nonce = generateOAuthState();
  const authUrl = createGoogleAuthUrl(req, nonce, mode);
  const secure = isSecureRequest(req);

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(
    OAUTH_STATE_COOKIE_NAME,
    encodeOAuthStateCookie(nonce, mode),
    getSessionCookieOptions(OAUTH_STATE_TTL_SECONDS, secure)
  );
  return res;
}
