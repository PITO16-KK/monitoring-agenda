import crypto from 'node:crypto';
import { google } from 'googleapis';
import type { NextRequest } from 'next/server';
import { normalizeEmail } from '@/lib/directory';

export const OAUTH_STATE_COOKIE_NAME = 'riset_oauth_state';
export const OAUTH_STATE_TTL_SECONDS = 60 * 10; // 10 minutes

export interface VerifiedGoogleUser {
  email: string;
  name: string;
  picture?: string;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim()
  );
}

export function isDevEmailLoginAllowed(): boolean {
  if (process.env.ALLOW_DEV_EMAIL_LOGIN?.trim().toLowerCase() === 'true') {
    return true;
  }
  // Automatically disable passwordless email-only login once Google OAuth is configured
  return !isGoogleOAuthConfigured();
}

export function isStrictWhitelistEnabled(): boolean {
  return process.env.AUTH_REQUIRE_WHITELIST?.trim().toLowerCase() === 'true';
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

export function getAllowedEmailDomains(): string[] {
  const raw = process.env.ALLOWED_EMAIL_DOMAINS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
}

export function isEmailAllowedByDomain(email: string): boolean {
  const domains = getAllowedEmailDomains();
  if (domains.length === 0) return true;
  const normalized = normalizeEmail(email);
  const atIdx = normalized.lastIndexOf('@');
  if (atIdx === -1) return false;
  const domain = normalized.slice(atIdx + 1);
  return domains.includes(domain);
}

export function getOAuthOrigin(req: NextRequest): string {
  const configured = (process.env.AUTH_URL || process.env.NEXTAUTH_URL || '').trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = forwardedHost || req.headers.get('host')?.trim();
  if (host) {
    const proto = forwardedProto || req.nextUrl.protocol.replace(':', '') || 'http';
    return `${proto}://${host}`;
  }
  return req.nextUrl.origin;
}

export function getOAuthRedirectUri(req: NextRequest): string {
  return `${getOAuthOrigin(req)}/api/auth/google/callback`;
}

function createOAuthClient(req: NextRequest) {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID atau GOOGLE_OAUTH_CLIENT_SECRET belum dikonfigurasi.');
  }
  return new google.auth.OAuth2(clientId, clientSecret, getOAuthRedirectUri(req));
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function verifyOAuthState(
  expectedState: string | undefined | null,
  actualState: string | undefined | null
): boolean {
  if (!expectedState || !actualState) return false;
  const a = Buffer.from(expectedState, 'utf8');
  const b = Buffer.from(actualState, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export type GoogleOAuthMode = 'user' | 'admin';

export function encodeOAuthStateCookie(nonce: string, mode: GoogleOAuthMode): string {
  return `${nonce}:${mode}`;
}

export function decodeOAuthStateCookie(
  raw: string | undefined | null
): { nonce: string; mode: GoogleOAuthMode } | null {
  if (!raw) return null;
  const idx = raw.lastIndexOf(':');
  if (idx === -1) return { nonce: raw, mode: 'user' };
  const nonce = raw.slice(0, idx);
  const modeRaw = raw.slice(idx + 1);
  if (!nonce) return null;
  return { nonce, mode: modeRaw === 'admin' ? 'admin' : 'user' };
}

export function createGoogleAuthUrl(
  req: NextRequest,
  state: string,
  mode: GoogleOAuthMode = 'user'
): string {
  const client = createOAuthClient(req);
  // Always force account chooser (select_account) so unregistered devices cannot auto-login
  // and admins must sign in with their registered admin Google email & password.
  return client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    prompt: mode === 'admin' ? 'select_account consent' : 'select_account',
    state,
  });
}

export async function exchangeCodeForGoogleUser(
  req: NextRequest,
  code: string
): Promise<VerifiedGoogleUser> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID belum dikonfigurasi.');
  }

  const client = createOAuthClient(req);
  const { tokens } = await client.getToken(code);

  if (!tokens.id_token) {
    throw new Error('Google tidak mengembalikan ID token yang valid.');
  }

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: clientId,
  });

  const payload = ticket.getPayload();
  const email = normalizeEmail(payload?.email);
  if (!payload || !email) {
    throw new Error('Email akun Google tidak ditemukan pada token.');
  }
  if (!payload.email_verified) {
    throw new Error('EMAIL_UNVERIFIED');
  }

  const fallbackName = email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return {
    email,
    name: String(payload.name || '').trim() || fallbackName || 'Pegawai Riset',
    picture: payload.picture || undefined,
  };
}
