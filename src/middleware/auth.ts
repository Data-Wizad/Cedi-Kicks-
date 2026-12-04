import { NextFunction, Request, Response } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser, getUserById } from '../db/users.ts';
import { verifyAuthToken } from '../lib/security.ts';

export interface AuthUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  passwordHash: string | null;
  mfaEnabled: boolean;
  mfaMethod: string;
  mfaSecret: string | null;
  mfaPendingSecret: string | null;
  mfaRecoveryHashes: string | null;
  lastLoginAt: Date | null;
  loginCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: AuthUserRecord;
  mfaVerified?: boolean;
  authProvider?: 'password' | 'firebase';
}

function extractCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return null;
}

async function resolveRequestAuth(req: AuthRequest): Promise<boolean> {
  const authHeader = req.headers.authorization;
  let token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split('Bearer ')[1]?.trim()
      : undefined;

  if (!token) {
    token = extractCookie(req.headers.cookie, 'ck_session') || undefined;
  }
  if (!token) return false;

  // 1. Custom signed session token
  if (token.startsWith('ck1.')) {
    const payload = verifyAuthToken(token, 'session');
    if (!payload) return false;
    const user = await getUserById(payload.sub);
    if (!user) return false;

    req.dbUser = user;
    req.authProvider = 'password';
    req.mfaVerified = user.mfaEnabled ? Boolean(payload.mfaVerified) : true;
    return true;
  }

  // 2. Firebase ID token
  const decoded = await adminAuth.verifyIdToken(token);
  req.firebaseUser = decoded;
  const user = await getOrCreateUser(
    decoded.uid,
    decoded.email || `${decoded.uid}@users.cedikicks.local`,
    decoded.name || null
  );
  req.dbUser = user;
  req.authProvider = 'firebase';

  if (user.mfaEnabled) {
    const assertionHeader = req.headers['x-mfa-assertion'];
    const assertionToken = typeof assertionHeader === 'string' ? assertionHeader.trim() : '';
    const assertion = verifyAuthToken(assertionToken, 'mfa_assertion');
    req.mfaVerified = Boolean(assertion && assertion.sub === user.id && assertion.mfaVerified);
  } else {
    req.mfaVerified = true;
  }
  return true;
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    await resolveRequestAuth(req);
  } catch {
    // Ignore invalid optional tokens
  }
  next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const resolved = await resolveRequestAuth(req);
    if (!resolved || !req.dbUser) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    next();
  } catch (error) {
    console.error('Error verifying authentication token:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const requireMfaVerified = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.dbUser.mfaEnabled && !req.mfaVerified) {
    return res.status(403).json({
      error: 'Multi-factor authentication verification required.',
      code: 'MFA_REQUIRED',
    });
  }
  next();
};

export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.dbUser.role !== 'admin') {
    return res.status(403).json({
      error: 'Only the Cedi Kicks administrator can edit dataset records.',
      code: 'ADMIN_ONLY',
    });
  }
  next();
};
