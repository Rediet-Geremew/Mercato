import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import express from 'express';
import { SqliteStore } from '../server/db';
import {
  AuthenticatedRequest,
  AuthService,
  base64UrlEncode,
  getJwtSecret,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  verifyPassword,
} from '../server/services/authService';
import { UserRecord } from '../server/types';

async function withTestServer(
  run: (ctx: {
    baseUrl: string;
    db: SqliteStore;
    auth: AuthService;
  }) => Promise<void>,
): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mercato-auth-test-'));
  const db = new SqliteStore(path.join(tmpDir, 'auth.sqlite'));
  await db.init();
  const auth = new AuthService(db);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', auth.router);
  app.get('/api/protected/user', auth.requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });
  app.get('/api/protected/admin', auth.requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}/api`;

  try {
    await run({ baseUrl, db, auth });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function forgeToken(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  secret = getJwtSecret(),
): string {
  const h = base64UrlEncode(JSON.stringify(header));
  const p = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${sig}`;
}

describe('AuthService utilities', () => {
  it('hashes passwords with unique per-user salts and verifies correctly', () => {
    const hashA = hashPassword('MercatoPass1');
    const hashB = hashPassword('MercatoPass1');

    assert.notEqual(hashA, hashB);
    assert.ok(hashA.startsWith('scrypt$'));
    assert.equal(verifyPassword('MercatoPass1', hashA), true);
    assert.equal(verifyPassword('WrongPass', hashA), false);
    assert.equal(verifyPassword('MercatoPass1', 'plain$hash'), false);
    assert.equal(verifyPassword('MercatoPass1', 'scrypt$$'), false);
    assert.equal(verifyPassword('MercatoPass1', 'not-a-valid-hash'), false);
  });

  it('normalizes and validates email addresses', () => {
    assert.equal(normalizeEmail('  User@Mercato.Local '), 'user@mercato.local');
    assert.equal(isValidEmail('user@mercato.local'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('missing@domain'), false);
  });
});

describe('AuthService registration, login, and /me', () => {
  it('registers customers, prevents privilege escalation, and rejects duplicates', async () => {
    await withTestServer(async ({ baseUrl }) => {
      const res = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({
          fullName: '  Hanna Kebede ',
          email: '  Hanna@Example.com ',
          password: 'password123',
          role: 'admin',
        }),
      });
      assert.equal(res.status, 201);
      const body = (await res.json()) as {
        user: UserRecord & { password_hash?: string; passwordHash?: string };
        token: string;
      };
      assert.equal(body.user.fullName, 'Hanna Kebede');
      assert.equal(body.user.email, 'hanna@example.com');
      assert.equal(body.user.role, 'customer');
      assert.equal(body.user.password_hash, undefined);
      assert.equal(body.user.passwordHash, undefined);
      assert.ok(body.token.split('.').length === 3);

      const dup = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({
          fullName: 'Hanna Duplicate',
          email: 'hanna@example.com',
          password: 'password123',
        }),
      });
      assert.equal(dup.status, 409);

      const invalidEmail = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({
          fullName: 'Bad Email',
          email: 'invalid-email',
          password: 'password123',
        }),
      });
      assert.equal(invalidEmail.status, 400);

      const shortPass = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({
          fullName: 'Short Pass',
          email: 'short@example.com',
          password: '123',
        }),
      });
      assert.equal(shortPass.status, 400);

      const missingName = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({
          fullName: '   ',
          email: 'noname@example.com',
          password: 'password123',
        }),
      });
      assert.equal(missingName.status, 400);
    });
  });

  it('logs in registered users and rejects invalid credentials', async () => {
    await withTestServer(async ({ baseUrl }) => {
      await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Dawit Bekele',
          email: 'dawit@example.com',
          password: 'secretPassword',
        }),
      });

      const ok = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'DAWIT@Example.COM',
          password: 'secretPassword',
        }),
      });
      assert.equal(ok.status, 200);
      const body = (await ok.json()) as { user: UserRecord; token: string };
      assert.equal(body.user.email, 'dawit@example.com');
      assert.ok(body.token);

      const wrongPass = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({ email: 'dawit@example.com', password: 'wrong' }),
      });
      assert.equal(wrongPass.status, 401);

      const unknown = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({ email: 'nobody@example.com', password: 'secretPassword' }),
      });
      assert.equal(unknown.status, 401);

      const missing = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
        body: JSON.stringify({ email: 'dawit@example.com' }),
      });
      assert.equal(missing.status, 400);

      const meOk = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${body.token}` },
      });
      assert.equal(meOk.status, 200);
      const meBody = (await meOk.json()) as { user: UserRecord };
      assert.equal(meBody.user.id, body.user.id);

      const meNoAuth = await fetch(`${baseUrl}/auth/me`);
      assert.equal(meNoAuth.status, 401);
    });
  });
});

describe('AuthService token verification and middleware', () => {
  it('rejects tampered, expired, wrong-alg, and deleted-user tokens', async () => {
    await withTestServer(async ({ baseUrl, db, auth }) => {
      const reg = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Selam Tadesse',
          email: 'selam@example.com',
          password: 'password123',
        }),
      });
      const { user, token } = (await reg.json()) as { user: UserRecord; token: string };

      assert.equal(auth.verifyToken(token)?.id, user.id);
      assert.equal(auth.verifyToken(`${token}tampered`), null);
      assert.equal(auth.verifyToken('malformed'), null);

      const wrongAlg = forgeToken(
        { alg: 'none', typ: 'JWT' },
        { sub: user.id, email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) + 600 },
      );
      assert.equal(auth.verifyToken(wrongAlg), null);

      const expired = forgeToken(
        { alg: 'HS256', typ: 'JWT' },
        { sub: user.id, email: user.email, role: user.role, exp: Math.floor(Date.now() / 1000) - 10 },
      );
      assert.equal(auth.verifyToken(expired), null);

      db.run('DELETE FROM users WHERE id = ?', [user.id]);
      assert.equal(auth.verifyToken(token), null);
    });
  });

  it('enforces requireAuth and requireAdmin middleware with localized errors', async () => {
    await withTestServer(async ({ baseUrl }) => {
      const customerRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Customer One',
          email: 'customer@example.com',
          password: 'password123',
        }),
      });
      const { token: customerToken } = (await customerRes.json()) as { token: string };

      const adminRes = await fetch(`${baseUrl}/auth/setup-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Admin One',
          email: 'admin@mercato.local',
          password: 'AdminPassword123',
        }),
      });
      const { token: adminToken } = (await adminRes.json()) as { token: string };

      const unauthEn = await fetch(`${baseUrl}/protected/user`, {
        headers: { 'Accept-Language': 'en' },
      });
      assert.equal(unauthEn.status, 401);
      const unauthEnBody = (await unauthEn.json()) as { error: string };
      assert.match(unauthEnBody.error, /Authentication required/);

      const unauthAm = await fetch(`${baseUrl}/protected/user`, {
        headers: { 'Accept-Language': 'am' },
      });
      assert.equal(unauthAm.status, 401);
      const unauthAmBody = (await unauthAm.json()) as { error: string };
      assert.match(unauthAmBody.error, /መግባት/);

      const customerUserRoute = await fetch(`${baseUrl}/protected/user`, {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      assert.equal(customerUserRoute.status, 200);

      const customerAdminRoute = await fetch(`${baseUrl}/protected/admin`, {
        headers: { Authorization: `Bearer ${customerToken}`, 'Accept-Language': 'en' },
      });
      assert.equal(customerAdminRoute.status, 403);

      const adminRoute = await fetch(`${baseUrl}/protected/admin`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(adminRoute.status, 200);
    });
  });
});

describe('AuthService bootstrap status and admin setup', () => {
  it('supports claiming the first admin once and enforces min password length', async () => {
    const previousPasscode = process.env.ADMIN_PASSCODE;
    delete process.env.ADMIN_PASSCODE;

    try {
      await withTestServer(async ({ baseUrl }) => {
        const before = (await (await fetch(`${baseUrl}/auth/bootstrap-status`)).json()) as {
          adminClaimed: boolean;
          envPasscodeConfigured: boolean;
          requiresAdminSetup: boolean;
        };
        assert.deepEqual(before, {
          adminClaimed: false,
          envPasscodeConfigured: false,
          requiresAdminSetup: true,
        });

        const weakAdmin = await fetch(`${baseUrl}/auth/setup-admin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
          body: JSON.stringify({
            fullName: 'Root Admin',
            email: 'admin@mercato.local',
            password: 'short',
          }),
        });
        assert.equal(weakAdmin.status, 400);

        const created = await fetch(`${baseUrl}/auth/setup-admin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: 'Root Admin',
            email: 'admin@mercato.local',
            password: 'StrongAdminPassword',
          }),
        });
        assert.equal(created.status, 201);
        const createdBody = (await created.json()) as { user: UserRecord; token: string };
        assert.equal(createdBody.user.role, 'admin');

        const after = (await (await fetch(`${baseUrl}/auth/bootstrap-status`)).json()) as {
          adminClaimed: boolean;
          envPasscodeConfigured: boolean;
          requiresAdminSetup: boolean;
        };
        assert.deepEqual(after, {
          adminClaimed: true,
          envPasscodeConfigured: false,
          requiresAdminSetup: false,
        });

        const second = await fetch(`${baseUrl}/auth/setup-admin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
          body: JSON.stringify({
            fullName: 'Second Admin',
            email: 'second@mercato.local',
            password: 'AnotherStrongPassword',
          }),
        });
        assert.equal(second.status, 409);
      });
    } finally {
      if (previousPasscode === undefined) delete process.env.ADMIN_PASSCODE;
      else process.env.ADMIN_PASSCODE = previousPasscode;
    }
  });

  it('requires matching ADMIN_PASSCODE when configured', async () => {
    const previousPasscode = process.env.ADMIN_PASSCODE;
    process.env.ADMIN_PASSCODE = 'mercato-secret-passcode';

    try {
      await withTestServer(async ({ baseUrl }) => {
        const status = (await (await fetch(`${baseUrl}/auth/bootstrap-status`)).json()) as {
          envPasscodeConfigured: boolean;
        };
        assert.equal(status.envPasscodeConfigured, true);

        const denied = await fetch(`${baseUrl}/auth/setup-admin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en' },
          body: JSON.stringify({
            fullName: 'Root Admin',
            email: 'admin@mercato.local',
            password: 'StrongAdminPassword',
            passcode: 'wrong-passcode',
          }),
        });
        assert.equal(denied.status, 403);

        const allowed = await fetch(`${baseUrl}/auth/setup-admin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: 'Root Admin',
            email: 'admin@mercato.local',
            password: 'StrongAdminPassword',
            passcode: 'mercato-secret-passcode',
          }),
        });
        assert.equal(allowed.status, 201);
      });
    } finally {
      if (previousPasscode === undefined) delete process.env.ADMIN_PASSCODE;
      else process.env.ADMIN_PASSCODE = previousPasscode;
    }
  });
});
