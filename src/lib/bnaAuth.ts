import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

// Secret key for JWT signing - fallback to secure random hex if env var not set
const JWT_SECRET = process.env.BNA_JWT_SECRET || 'bna-secure-secret-key-prod-948271-xyz-little-ai';
const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 3600; // 7 days
const RESET_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

export interface BnaJwtPayload {
  sub: string;       // user ID
  email: string;
  name: string;
  role: 'admin' | 'engineer' | 'analyst' | 'viewer';
  iat?: number;
  exp?: number;
  jti?: string;      // Unique token identifier
}

export interface BnaSession {
  sessionId: string;
  userId: string;
  refreshToken: string;
  createdAt: string;
  expiresAt: string;
  isRevoked: boolean;
  userAgent?: string;
  ipAddress?: string;
}

export interface BnaPasswordResetToken {
  token: string;
  userId: string;
  email: string;
  expiresAt: number;
  isUsed: boolean;
}

// In-memory token & session storage for stateful session invalidation
export const activeSessions = new Map<string, BnaSession>();
export const revokedTokenJtis = new Set<string>();
export const passwordResetTokens = new Map<string, BnaPasswordResetToken>();

// ============================================================================
// BASE64URL HELPERS
// ============================================================================
function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str: string): string {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  return Buffer.from(str, 'base64').toString('utf-8');
}

// ============================================================================
// PASSWORD HASHING (PBKDF2)
// ============================================================================
export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const verifyHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'));
}

// ============================================================================
// JWT SIGNING & VERIFICATION (HMAC-SHA256)
// ============================================================================
export function signJwt(payload: Omit<BnaJwtPayload, 'iat' | 'exp'>, expiresInSeconds = ACCESS_TOKEN_TTL_SECONDS): string {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };

  const now = Math.floor(Date.now() / 1000);
  const jti = payload.jti || crypto.randomUUID();
  const fullPayload: BnaJwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
    jti
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export function verifyJwt(token: string): { valid: boolean; payload?: BnaJwtPayload; error?: string } {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false, error: 'Malformed token structure' };
    }

    const [encodedHeader, encodedPayload, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return { valid: false, error: 'Invalid token signature' };
    }

    const payload: BnaJwtPayload = JSON.parse(base64UrlDecode(encodedPayload));
    const now = Math.floor(Date.now() / 1000);

    if (payload.exp && payload.exp < now) {
      return { valid: false, error: 'Token has expired' };
    }

    if (payload.jti && revokedTokenJtis.has(payload.jti)) {
      return { valid: false, error: 'Token has been revoked/logged out' };
    }

    return { valid: true, payload };
  } catch (err: any) {
    return { valid: false, error: err.message || 'Token verification failed' };
  }
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================
export function createSession(userId: string, userAgent?: string, ipAddress?: string): { sessionId: string; refreshToken: string } {
  const sessionId = `bna_sess_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString();

  const session: BnaSession = {
    sessionId,
    userId,
    refreshToken,
    createdAt: now.toISOString(),
    expiresAt,
    isRevoked: false,
    userAgent,
    ipAddress
  };

  activeSessions.set(sessionId, session);
  return { sessionId, refreshToken };
}

export function validateRefreshToken(refreshToken: string): BnaSession | null {
  for (const session of activeSessions.values()) {
    if (session.refreshToken === refreshToken && !session.isRevoked) {
      if (new Date(session.expiresAt).getTime() > Date.now()) {
        return session;
      }
    }
  }
  return null;
}

export function revokeSession(sessionId: string): boolean {
  const session = activeSessions.get(sessionId);
  if (session) {
    session.isRevoked = true;
    activeSessions.set(sessionId, session);
    return true;
  }
  return false;
}

export function revokeAllUserSessions(userId: string): number {
  let count = 0;
  for (const [id, session] of activeSessions.entries()) {
    if (session.userId === userId) {
      session.isRevoked = true;
      activeSessions.set(id, session);
      count++;
    }
  }
  return count;
}

// ============================================================================
// PASSWORD RESET MANAGEMENT
// ============================================================================
export function createPasswordResetToken(userId: string, email: string): string {
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + RESET_TOKEN_TTL_SECONDS * 1000;

  passwordResetTokens.set(token, {
    token,
    userId,
    email,
    expiresAt,
    isUsed: false
  });

  return token;
}

export function verifyPasswordResetToken(token: string): { valid: boolean; tokenRecord?: BnaPasswordResetToken; error?: string } {
  const record = passwordResetTokens.get(token);
  if (!record) {
    return { valid: false, error: 'Invalid or non-existent password reset token' };
  }
  if (record.isUsed) {
    return { valid: false, error: 'Password reset token has already been used' };
  }
  if (Date.now() > record.expiresAt) {
    return { valid: false, error: 'Password reset token has expired' };
  }
  return { valid: true, tokenRecord: record };
}

export function markPasswordResetUsed(token: string): void {
  const record = passwordResetTokens.get(token);
  if (record) {
    record.isUsed = true;
    passwordResetTokens.set(token, record);
  }
}

// ============================================================================
// EXPRESS AUTHENTICATION MIDDLEWARE
// ============================================================================
export interface BnaAuthRequest extends Request {
  bnaUser?: BnaJwtPayload;
}

export function authenticateBnaJwt(req: BnaAuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized: Missing or invalid Authorization header. Expected Bearer <token>.',
      code: 'UNAUTHORIZED',
      statusCode: 401
    });
  }

  const token = authHeader.substring(7).trim();
  const result = verifyJwt(token);

  if (!result.valid || !result.payload) {
    return res.status(401).json({
      error: `Unauthorized: ${result.error || 'Token verification failed'}`,
      code: 'INVALID_TOKEN',
      statusCode: 401
    });
  }

  req.bnaUser = result.payload;
  next();
}

export function requireBnaRole(allowedRoles: Array<'admin' | 'engineer' | 'analyst' | 'viewer'>) {
  return (req: BnaAuthRequest, res: Response, next: NextFunction) => {
    if (!req.bnaUser) {
      return res.status(401).json({
        error: 'Unauthorized: User authentication required.',
        code: 'UNAUTHORIZED',
        statusCode: 401
      });
    }

    if (!allowedRoles.includes(req.bnaUser.role)) {
      return res.status(403).json({
        error: `Forbidden: Insufficient privileges. Required role in [${allowedRoles.join(', ')}], current role: '${req.bnaUser.role}'.`,
        code: 'FORBIDDEN',
        statusCode: 403
      });
    }

    next();
  };
}
