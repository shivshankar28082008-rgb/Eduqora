import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface VerifiedStudentUser {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  provider: 'firebase';
}

export interface StudentAuthenticatedRequest extends Request {
  studentUser?: VerifiedStudentUser;
}

const GOOGLE_SECURETOKEN_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

let cachedProjectId: string | null = null;

function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  const fromEnv = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) {
    cachedProjectId = fromEnv;
    return fromEnv;
  }
  try {
    const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (parsed?.projectId) {
        cachedProjectId = String(parsed.projectId);
        return cachedProjectId;
      }
    }
  } catch {
    // Fallback below
  }
  cachedProjectId = 'gen-lang-client-0898051795';
  return cachedProjectId;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 20) return token;
  }
  return null;
}

export async function verifyStudentIdToken(token: string): Promise<VerifiedStudentUser | null> {
  try {
    const projectId = getFirebaseProjectId();
    const issuer = `https://securetoken.google.com/${projectId}`;
    const { payload } = await jwtVerify(token, GOOGLE_SECURETOKEN_JWKS, {
      issuer,
      audience: projectId,
      algorithms: ['RS256'],
    });
    const uid = typeof payload.user_id === 'string' ? payload.user_id : typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) return null;

    return {
      uid,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase().trim() : '',
      name: typeof payload.name === 'string' ? payload.name.trim() : '',
      emailVerified: Boolean(payload.email_verified),
      provider: 'firebase',
    };
  } catch {
    return null;
  }
}

export async function optionalStudentAuth(
  req: StudentAuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (token) {
    const verified = await verifyStudentIdToken(token);
    if (verified) {
      req.studentUser = verified;
    }
  }
  next();
}

export async function requireStudentAuth(
  req: StudentAuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      success: false,
      error: 'Please sign in to your Codevaible student account to continue.',
    });
    return;
  }

  const verified = await verifyStudentIdToken(token);
  if (!verified) {
    res.status(401).json({
      success: false,
      error: 'Your sign-in session is invalid or expired. Please sign in again.',
    });
    return;
  }

  req.studentUser = verified;
  next();
}
