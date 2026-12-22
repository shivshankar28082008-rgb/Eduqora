import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AdminRole, AdminUserRecord } from '../types/cms';
import { cmsRepository } from '../services/cmsRepository';

export const ADMIN_COOKIE_NAME = 'codevaible_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface AuthenticatedRequest extends Request {
  adminUser?: AdminUserRecord;
  adminSessionTokenHash?: string;
}

const loginAttemptBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function hashSessionToken(rawToken: string): string {
  const pepper = process.env.SESSION_SECRET || '';
  return crypto
    .createHash('sha256')
    .update(`${pepper}:${rawToken}`)
    .digest('hex');
}

export function generateRawSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function extractAdminToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length >= 32) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 32) {
    return cookieToken;
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  const origin = String(req.headers.origin || '').toLowerCase();
  return origin.startsWith('https://');
}

export function setAdminSessionCookie(req: Request, res: Response, rawToken: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const https = isHttpsRequest(req);
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (https) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function loginRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const bucket = loginAttemptBuckets.get(ip);

  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= 10) {
      const waitSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.status(429).json({
        success: false,
        error: `Too many authentication attempts. Please wait ${waitSec}s before trying again.`,
      });
      return;
    }
  } else if (bucket && bucket.resetAt <= now) {
    loginAttemptBuckets.delete(ip);
  }

  next();
}

export function recordFailedLoginAttempt(req: Request): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const existing = loginAttemptBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    loginAttemptBuckets.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    existing.count += 1;
  }
}

export function clearLoginRateLimit(req: Request): void {
  loginAttemptBuckets.delete(getClientIp(req));
}

export function csrfOriginGuard(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  // Bearer token auth is inherently immune to ambient-cookie CSRF
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    next();
    return;
  }

  const origin = req.headers.origin;
  const rawHostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const hostHeader = rawHostHeader.split(',')[0].trim().toLowerCase();
  if (origin && hostHeader) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const normalizeApex = (h: string) => (h === 'www.codevaible.in' ? 'codevaible.in' : h);
      if (originHost !== hostHeader && normalizeApex(originHost) !== normalizeApex(hostHeader)) {
        res.status(403).json({
          success: false,
          error: 'Cross-origin mutation blocked by CSRF origin policy.',
        });
        return;
      }
    } catch {
      res.status(403).json({ success: false, error: 'Invalid request origin.' });
      return;
    }
  }

  next();
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = extractAdminToken(req);
    if (!rawToken) {
      res.status(401).json({ success: false, error: 'Admin authentication required.' });
      return;
    }

    const tokenHash = hashSessionToken(rawToken);
    const admin = await cmsRepository.findAdminBySessionHash(tokenHash);
    if (!admin || !admin.isActive) {
      res.status(401).json({ success: false, error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    req.adminUser = admin;
    req.adminSessionTokenHash = tokenHash;
    next();
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Unable to verify admin session.' });
  }
}

export function requireRole(allowedRoles: AdminRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.adminUser) {
      res.status(401).json({ success: false, error: 'Admin authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.adminUser.role)) {
      res.status(403).json({
        success: false,
        error: `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export { SESSION_TTL_MS, getClientIp };
