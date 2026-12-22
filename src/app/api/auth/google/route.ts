import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookieOptions, isSecureRequest } from '@/lib/auth-session';
import {
  createGoogleAuthUrl,
  generateOAuthState,
  getOAuthOrigin,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_TTL_SECONDS,
} from '@/lib/google-oauth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getOAuthOrigin(req);

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=oauth_not_configured`);
  }

  const state = generateOAuthState();
  const authUrl = createGoogleAuthUrl(req, state);
  const secure = isSecureRequest(req);

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(
    OAUTH_STATE_COOKIE_NAME,
    state,
    getSessionCookieOptions(OAUTH_STATE_TTL_SECONDS, secure)
  );
  return res;
}
