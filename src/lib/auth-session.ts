import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import {
  findActiveEmployeeById,
  loadDirectorySnapshot,
  normalizeEmail,
  type DirectorySnapshot,
} from '@/lib/directory';
import type { Employee } from '@/types/agenda';

export const SESSION_COOKIE_NAME = 'riset_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionPayload {
  empId: string;
  email: string;
  iat: number;
  exp: number;
}

export type TokenVerifyResult =
  | { valid: true; payload: SessionPayload }
  | { valid: false; reason: 'missing' | 'invalid' | 'expired'; email?: string };

export type AuthCheckResult =
  | { ok: true; employee: Employee; session: SessionPayload; snapshot: DirectorySnapshot }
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

export function signSessionToken(employee: Employee, ttlSeconds = SESSION_TTL_SECONDS): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    empId: employee.id,
    email: normalizeEmail(employee.email),
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = computeSignature(encoded);
  return `${encoded}.${signature}`;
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
    if (!parsed || !parsed.empId || !parsed.email || typeof parsed.exp !== 'number') {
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
 * Reads the current request cookie store and validates the user session
 * against the active employee directory.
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

  const employee = findActiveEmployeeById(snapshot.employees, tokenResult.payload.empId);
  if (!employee || normalizeEmail(employee.email) !== normalizeEmail(tokenResult.payload.email)) {
    return {
      ok: false,
      reason: 'denied',
      email: tokenResult.payload.email,
      snapshot,
    };
  }

  return {
    ok: true,
    employee,
    session: tokenResult.payload,
    snapshot,
  };
}
