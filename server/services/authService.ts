import crypto from 'node:crypto';
import { NextFunction, Request, Response, Router } from 'express';
import { SqliteStore } from '../db';
import { localizedError } from '../locale';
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

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export class AuthService implements IAuthService {
  readonly router: Router;
  private readonly db: SqliteStore;

  constructor(db: SqliteStore) {
    this.db = db;
    this.router = Router();
    this.registerRoutes();
    this.router.use((_req, res) => {
      res.status(501).json({ error: 'Auth component is not implemented yet.' });
    });
  }

  private registerRoutes(): void {
    this.router.post('/register', (req: Request, res: Response) => {
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!fullName) {
        res.status(400).json({
          error: localizedError(req, 'Full name is required.', 'ሙሉ ስም ያስፈልጋል።'),
        });
        return;
      }
      if (!email || !isValidEmail(email)) {
        res.status(400).json({
          error: localizedError(
            req,
            'A valid email address is required.',
            'ትክክለኛ የኢሜይል አድራሻ ያስፈልጋል።',
          ),
        });
        return;
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        res.status(400).json({
          error: localizedError(
            req,
            `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
            `የይለፍ ቃል ቢያንስ ${MIN_PASSWORD_LENGTH} ቁምፊዎች መሆን አለበት።`,
          ),
        });
        return;
      }

      if (this.getUserRowByEmail(email)) {
        res.status(409).json({
          error: localizedError(
            req,
            'An account with this email already exists.',
            'በዚህ ኢሜይል የተመዘገበ መለያ ቀድሞ አለ።',
          ),
        });
        return;
      }

      const id = `usr-${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();
      const passwordHash = hashPassword(password);

      this.db.run(
        `INSERT INTO users (id, email, full_name, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, 'customer', ?)`,
        [id, email, fullName, passwordHash, createdAt],
      );

      const user: UserRecord = {
        id,
        email,
        fullName,
        role: 'customer',
        createdAt,
      };
      const token = this.signToken(user);
      const response: AuthResponse = { user, token };
      res.status(201).json(response);
    });

    this.router.post('/login', (req: Request, res: Response) => {
      const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({
          error: localizedError(
            req,
            'Email and password are required.',
            'ኢሜይል እና የይለፍ ቃል ያስፈልጋሉ።',
          ),
        });
        return;
      }

      const row = this.getUserRowByEmail(email);
      if (!row || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({
          error: localizedError(
            req,
            'Invalid email or password.',
            'ኢሜይል ወይም የይለፍ ቃል የተሳሳተ ነው።',
          ),
        });
        return;
      }

      const user = mapUserRow(row);
      const token = this.signToken(user);
      const response: AuthResponse = { user, token };
      res.status(200).json(response);
    });
  }

  signToken(user: UserRecord): string {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SECONDS,
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${header}.${encodedPayload}`;
    const signature = crypto
      .createHmac('sha256', getJwtSecret())
      .update(signingInput)
      .digest('base64url');
    return `${signingInput}.${signature}`;
  }

  verifyToken(token: string): UserRecord | null {
    if (!token || typeof token !== 'string') {
      return null;
    }
    const segments = token.split('.');
    if (segments.length !== 3) {
      return null;
    }
    const [headerB64, payloadB64, signatureB64] = segments;
    if (!headerB64 || !payloadB64 || !signatureB64) {
      return null;
    }

    let header: { alg?: unknown; typ?: unknown };
    try {
      header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: unknown; typ?: unknown };
    } catch {
      return null;
    }
    if (header?.alg !== 'HS256') {
      return null;
    }

    const expectedSig = crypto
      .createHmac('sha256', getJwtSecret())
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');

    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const actualBuf = Buffer.from(signatureB64, 'utf8');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      return null;
    }

    let payload: Partial<AuthTokenPayload>;
    try {
      payload = JSON.parse(base64UrlDecode(payloadB64)) as Partial<AuthTokenPayload>;
    } catch {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      nowSec >= payload.exp
    ) {
      return null;
    }

    const row = this.getUserRowById(payload.sub);
    return row ? mapUserRow(row) : null;
  }

  requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: localizedError(
          req,
          'Authentication required. Please sign in.',
          'መግባት ያስፈልጋል። እባክዎ ይግቡ።',
        ),
      });
      return;
    }
    const user = this.verifyToken(token);
    if (!user) {
      res.status(401).json({
        error: localizedError(
          req,
          'Invalid or expired session token. Please sign in again.',
          'የመግቢያ ቶከኑ ልክ ያልሆነ ወይም ጊዜው ያለፈበት ነው። እባክዎ እንደገና ይግቡ።',
        ),
      });
      return;
    }
    req.user = user;
    next();
  };

  requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    this.requireAuth(req, res, () => {
      if (!req.user || req.user.role !== 'admin') {
        res.status(403).json({
          error: localizedError(
            req,
            'Administrator access required.',
            'የአስተዳዳሪ መዳረሻ ያስፈልጋል።',
          ),
        });
        return;
      }
      next();
    });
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
