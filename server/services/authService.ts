import crypto from 'node:crypto';
import { NextFunction, Request, Response, Router } from 'express';
import { SqliteStore } from '../db';
import { UserRecord, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
}

export interface IAuthService {
  router: Router;
  verifyToken(token: string): UserRecord | null;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
  requireAdmin: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
}

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export interface AuthResponse {
  user: UserRecord;
  token: string;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

const FALLBACK_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MIN_ADMIN_PASSWORD_LENGTH = 8;
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_BYTES = 16;

export function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || FALLBACK_JWT_SECRET;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

export function mapUserRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

export function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SCRYPT_SALT_BYTES).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (actual.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export class AuthService implements IAuthService {
  readonly router: Router;
  private readonly db: SqliteStore;

  constructor(db: SqliteStore) {
    this.db = db;
    this.router = Router();
    this.router.use((_req, res) => {
      res.status(501).json({ error: 'Auth component is not implemented yet.' });
    });
  }

  verifyToken(_token: string): UserRecord | null {
    return null;
  }

  requireAuth = (_req: AuthenticatedRequest, res: Response, _next: NextFunction): void => {
    res.status(501).json({ error: 'Auth component is not implemented yet.' });
  };

  requireAdmin = (_req: AuthenticatedRequest, res: Response, _next: NextFunction): void => {
    res.status(501).json({ error: 'Auth component is not implemented yet.' });
  };

  protected getUserRowByEmail(email: string): UserRow | null {
    return this.db.get<UserRow>('SELECT * FROM users WHERE email = ?', [normalizeEmail(email)]);
  }

  protected getUserRowById(id: string): UserRow | null {
    return this.db.get<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
  }
}

export {
  MIN_PASSWORD_LENGTH,
  MIN_ADMIN_PASSWORD_LENGTH,
  TOKEN_TTL_SECONDS,
};
