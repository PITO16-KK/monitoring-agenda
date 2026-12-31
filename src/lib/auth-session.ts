import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import {
  loadDirectorySnapshot,
  normalizeEmail,
  type DirectorySnapshot,
} from '@/lib/directory';
import { isAdminEmail, isEmailAllowedByDomain, isStrictWhitelistEnabled } from '@/lib/google-oauth';
import type { Employee } from '@/types/agenda';

export const SESSION_COOKIE_NAME = 'riset_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export type AuthMethod = 'google' | 'dev-email';

export interface SessionPayload {
  empId: string;
  email: string;
  name?: string;
  authMethod?: AuthMethod;
  iat: number;
  exp: number;
}

export type TokenVerifyResult =
  | { valid: true; payload: SessionPayload }
  | { valid: false; reason: 'missing' | 'invalid' | 'expired'; email?: string };

export type AuthCheckResult =
  | {
      ok: true;
      employee: Employee;
      isViewerOnly: boolean;
      isAdmin: boolean;
      session: SessionPayload;
      snapshot: DirectorySnapshot;
    }
  | {
      ok: false;
      reason: 'missing' | 'invalid' | 'expired' | 'denied';
      email?: string;
      snapshot: DirectorySnapshot;
    };

function getSessionSecret(): Buffer {
  const raw =
    process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.GOOGLE_PRIVATE_KEY?.trim() ||
    'riset-local-session-secret-v1';
  return crypto.createHash('sha256').update(raw).digest();
}

function computeSignature(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

function signPayload(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = computeSignature(encoded);
  return `${encoded}.${signature}`;
}

export function signSessionToken(
  employee: Employee,
  authMethod: AuthMethod = 'google',
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  return signPayload({
    empId: employee.id,
    email: normalizeEmail(employee.email),
    name: employee.name,
    authMethod,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  });
}

/**
 * Signs a verified Google session for a department member whose email has not yet
 * been registered in EMPLOYEES (e.g., before they submit their first Google Form).
 * They can view all department agendas in read-only mode, and are automatically
 * promoted to full ownership of their own agendas the moment they submit a Form.
 */
export function signGoogleViewerSessionToken(
  email: string,
  name: string,
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const cleanEmail = normalizeEmail(email);
  return signPayload({
    empId: `viewer:${cleanEmail}`,
    email: cleanEmail,
    name: name.trim() || cleanEmail.split('@')[0] || 'Pegawai Riset',
    authMethod: 'google',
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  });
}

export function verifySessionToken(token: string | undefined | null): TokenVerifyResult {
  if (!token || !token.trim()) {
    return { valid: false, reason: 'missing' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'invalid' };
  }

  const [encoded, signature] = parts;
  if (!encoded || !signature) {
    return { valid: false, reason: 'invalid' };
  }

  const expectedSig = computeSignature(encoded);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: 'invalid' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || !parsed.email || typeof parsed.exp !== 'number') {
      return { valid: false, reason: 'invalid' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec >= parsed.exp) {
      return { valid: false, reason: 'expired', email: parsed.email };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'invalid' };
  }
}

export function isSecureRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.nextUrl.protocol === 'https:';
}

export function getSessionCookieOptions(maxAge = SESSION_TTL_SECONDS, secure = false) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge,
  };
}

/**
 * Reads the current request cookie store and resolves the user strictly by their
 * verified session email against the latest EMPLOYEES directory.
 *
 * - If the email matches an active employee in EMPLOYEES -> full employee session
 *   (automatically promotes Google viewers once they submit their first Form).
 * - If the email matches an inactive employee -> denied.
 * - If not in EMPLOYEES yet, signed in via Google, allowed by domain, and strict
 *   whitelist is off -> read-only viewer session so they can monitor all agendas.
 */
export async function authenticateWithDirectory(
  existingSnapshot?: DirectorySnapshot
): Promise<AuthCheckResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const tokenResult = verifySessionToken(token);
  const snapshot = existingSnapshot ?? (await loadDirectorySnapshot());

  if (!tokenResult.valid) {
    return {
      ok: false,
      reason: tokenResult.reason,
      email: tokenResult.email,
      snapshot,
    };
  }

  const sessionEmail = normalizeEmail(tokenResult.payload.email);
  const adminFlag = isAdminEmail(sessionEmail);
  const matchedRecord = snapshot.employees.find(
    (emp) => normalizeEmail(emp.email) === sessionEmail
  );

  if (matchedRecord) {
    if (!matchedRecord.isActive && !adminFlag) {
      return {
        ok: false,
        reason: 'denied',
        email: sessionEmail,
        snapshot,
      };
    }
    return {
      ok: true,
      employee: matchedRecord,
      isViewerOnly: false,
      isAdmin: adminFlag,
      session: tokenResult.payload,
      snapshot,
    };
  }

  // Verified Google user (or configured admin) who has not yet submitted a Google Form
  if (
    adminFlag ||
    (tokenResult.payload.authMethod === 'google' &&
      !isStrictWhitelistEnabled() &&
      isEmailAllowedByDomain(sessionEmail))
  ) {
    const viewerEmployee: Employee = {
      id: `viewer:${sessionEmail}`,
      name: tokenResult.payload.name?.trim() || sessionEmail.split('@')[0] || 'Pegawai Riset',
      email: sessionEmail,
      sectionId: '',
      isActive: true,
    };
    return {
      ok: true,
      employee: viewerEmployee,
      isViewerOnly: true,
      isAdmin: adminFlag,
      session: tokenResult.payload,
      snapshot,
    };
  }

  return {
    ok: false,
    reason: 'denied',
    email: sessionEmail,
    snapshot,
  };
}
