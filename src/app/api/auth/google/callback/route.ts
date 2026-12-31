import { NextRequest, NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  signGoogleViewerSessionToken,
  signSessionToken,
} from '@/lib/auth-session';
import { loadDirectorySnapshot, normalizeEmail } from '@/lib/directory';
import {
  decodeOAuthStateCookie,
  exchangeCodeForGoogleUser,
  getOAuthOrigin,
  isAdminEmail,
  isEmailAllowedByDomain,
  isGoogleOAuthConfigured,
  isStrictWhitelistEnabled,
  OAUTH_STATE_COOKIE_NAME,
  verifyOAuthState,
} from '@/lib/google-oauth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const origin = getOAuthOrigin(req);
  const secure = isSecureRequest(req);

  const clearStateAndRedirect = (targetUrl: string, clearSession = false) => {
    const res = NextResponse.redirect(targetUrl);
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
    if (clearSession) {
      res.cookies.set(SESSION_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
    }
    return res;
  };

  if (!isGoogleOAuthConfigured()) {
    return clearStateAndRedirect(`${origin}/login?error=oauth_not_configured`);
  }

  const oauthError = req.nextUrl.searchParams.get('error');
  if (oauthError) {
    const code = oauthError === 'access_denied' ? 'cancelled' : 'oauth_failed';
    return clearStateAndRedirect(`${origin}/login?error=${code}`);
  }

  const state = req.nextUrl.searchParams.get('state');
  const parsedCookie = decodeOAuthStateCookie(req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value);
  if (!parsedCookie || !verifyOAuthState(parsedCookie.nonce, state)) {
    return clearStateAndRedirect(`${origin}/login?error=invalid_state`);
  }

  const { mode } = parsedCookie;
  const code = req.nextUrl.searchParams.get('code');
  if (!code) {
    return clearStateAndRedirect(`${origin}/login?error=oauth_failed`);
  }

  try {
    const googleUser = await exchangeCodeForGoogleUser(req, code);

    // Admin login flow: strictly require the verified Google account to be registered in ADMIN_EMAILS
    if (mode === 'admin') {
      if (!isAdminEmail(googleUser.email)) {
        return clearStateAndRedirect(
          `${origin}/login?denied=1&reason=not_admin&email=${encodeURIComponent(googleUser.email)}`,
          true
        );
      }

      const snapshot = await loadDirectorySnapshot();
      const matchedRecord = snapshot.employees.find(
        (emp) => normalizeEmail(emp.email) === googleUser.email
      );

      const token = matchedRecord
        ? signSessionToken(matchedRecord, 'google')
        : signGoogleViewerSessionToken(googleUser.email, googleUser.name);

      const res = NextResponse.redirect(`${origin}/admin`);
      res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
      res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(undefined, secure));
      return res;
    }

    // Standard employee login flow
    if (!isEmailAllowedByDomain(googleUser.email)) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`,
        true
      );
    }

    const snapshot = await loadDirectorySnapshot();
    const matchedRecord = snapshot.employees.find(
      (emp) => normalizeEmail(emp.email) === googleUser.email
    );

    if (matchedRecord && !matchedRecord.isActive && !isAdminEmail(googleUser.email)) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`,
        true
      );
    }

    if (!matchedRecord && isStrictWhitelistEnabled() && !isAdminEmail(googleUser.email)) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`,
        true
      );
    }

    const token = matchedRecord
      ? signSessionToken(matchedRecord, 'google')
      : signGoogleViewerSessionToken(googleUser.email, googleUser.name);

    const res = NextResponse.redirect(`${origin}/`);
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(undefined, secure));
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const errCode = msg === 'EMAIL_UNVERIFIED' ? 'email_unverified' : 'oauth_failed';
    return clearStateAndRedirect(`${origin}/login?error=${errCode}`);
  }
}
