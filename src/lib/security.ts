import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Signing secret stays strictly server-side with an ephemeral runtime fallback
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export type TokenKind = 'session' | 'mfa_challenge' | 'mfa_assertion';

export interface SignedTokenPayload {
  typ: TokenKind;
  sub: number;
  uid: string;
  email: string;
  mfaVerified: boolean;
  iat: number;
  exp: number;
}

export interface SafeUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  mfaEnabled: boolean;
  mfaMethod: string;
  hasPassword: boolean;
  lastLoginAt: string | Date | null;
  loginCount: number;
  createdAt: string | Date;
}

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expectedBuf.length, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

export function buildOtpAuthUri(email: string, secret: string, issuer = 'Cedi Kicks'): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function generateTotpCode(secret: string, timestampMs = Date.now(), stepSeconds = 30): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(
  secret: string | null | undefined,
  code: string,
  timestampMs = Date.now(),
  windowSteps = 1
): boolean {
  if (!secret) return false;
  const normalized = String(code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;

  const targetBuf = Buffer.from(normalized, 'utf8');
  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const candidate = generateTotpCode(secret, timestampMs + delta * 30_000);
    const candidateBuf = Buffer.from(candidate, 'utf8');
    if (candidateBuf.length === targetBuf.length && crypto.timingSafeEqual(candidateBuf, targetBuf)) {
      return true;
    }
  }
  return false;
}

const RECOVERY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    let raw = '';
    const bytes = crypto.randomBytes(8);
    for (let j = 0; j < 8; j++) {
      raw += RECOVERY_CHARS[bytes[j] % RECOVERY_CHARS.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const salt = crypto.randomBytes(8).toString('hex');
  const hash = crypto.createHash('sha256').update(`${salt}:${normalized}`).digest('hex');
  return `${salt}:${hash}`;
}

export function verifyAndConsumeRecoveryCode(
  storedHashesJson: string | null | undefined,
  submittedCode: string
): { valid: boolean; remainingHashesJson: string } {
  let hashes: string[] = [];
  try {
    const parsed = JSON.parse(storedHashesJson || '[]');
    if (Array.isArray(parsed)) hashes = parsed.filter((x) => typeof x === 'string');
  } catch {
    hashes = [];
  }

  const normalized = String(submittedCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length < 6 || hashes.length === 0) {
    return { valid: false, remainingHashesJson: JSON.stringify(hashes) };
  }

  let matchedIdx = -1;
  for (let i = 0; i < hashes.length; i++) {
    const [salt, expectedHex] = hashes[i].split(':');
    if (!salt || !expectedHex) continue;
    const actualHex = crypto.createHash('sha256').update(`${salt}:${normalized}`).digest('hex');
    const aBuf = Buffer.from(actualHex, 'hex');
    const eBuf = Buffer.from(expectedHex, 'hex');
    if (aBuf.length === eBuf.length && crypto.timingSafeEqual(aBuf, eBuf)) {
      matchedIdx = i;
      break;
    }
  }

  if (matchedIdx === -1) {
    return { valid: false, remainingHashesJson: JSON.stringify(hashes) };
  }

  const remaining = hashes.filter((_, idx) => idx !== matchedIdx);
  return { valid: true, remainingHashesJson: JSON.stringify(remaining) };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signAuthToken(
  payload: Omit<SignedTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 12
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: SignedTokenPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(body).digest('base64url');
  return `ck1.${body}.${sig}`;
}

export function verifyAuthToken(
  token: string | null | undefined,
  expectedType?: TokenKind
): SignedTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'ck1') return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as SignedTokenPayload;
    if (expectedType && parsed.typ !== expectedType) return null;
    if (typeof parsed.exp !== 'number' || Math.floor(Date.now() / 1000) > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function toPublicUser(row: {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  passwordHash?: string | null;
  mfaEnabled?: boolean;
  mfaMethod?: string;
  lastLoginAt?: Date | string | null;
  loginCount?: number;
  createdAt: Date | string;
}): SafeUserProfile {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName ?? null,
    role: row.role === 'admin' ? 'admin' : 'user',
    mfaEnabled: Boolean(row.mfaEnabled),
    mfaMethod: row.mfaMethod || 'none',
    hasPassword: Boolean(row.passwordHash),
    lastLoginAt: row.lastLoginAt ?? null,
    loginCount: row.loginCount ?? 0,
    createdAt: row.createdAt,
  };
}
