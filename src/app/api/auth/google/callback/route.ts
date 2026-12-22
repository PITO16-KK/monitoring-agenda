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
  exchangeCodeForGoogleUser,
  getOAuthOrigin,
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

  const clearStateAndRedirect = (targetUrl: string) => {
    const res = NextResponse.redirect(targetUrl);
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', getSessionCookieOptions(0, secure));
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
  const storedState = req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;
  if (!verifyOAuthState(storedState, state)) {
    return clearStateAndRedirect(`${origin}/login?error=invalid_state`);
  }

  const code = req.nextUrl.searchParams.get('code');
  if (!code) {
    return clearStateAndRedirect(`${origin}/login?error=oauth_failed`);
  }

  try {
    const googleUser = await exchangeCodeForGoogleUser(req, code);

    // Optional domain whitelist check (if ALLOWED_EMAIL_DOMAINS is configured)
    if (!isEmailAllowedByDomain(googleUser.email)) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`
      );
    }

    const snapshot = await loadDirectorySnapshot();
    const matchedRecord = snapshot.employees.find(
      (emp) => normalizeEmail(emp.email) === googleUser.email
    );

    // Explicitly deactivated employee record -> always deny
    if (matchedRecord && !matchedRecord.isActive) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`
      );
    }

    // Strict whitelist mode: reject emails not yet listed in EMPLOYEES
    if (!matchedRecord && isStrictWhitelistEnabled()) {
      return clearStateAndRedirect(
        `${origin}/login?denied=1&email=${encodeURIComponent(googleUser.email)}`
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
