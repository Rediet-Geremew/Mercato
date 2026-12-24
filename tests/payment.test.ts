import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import express from 'express';
import { SqliteStore } from '../server/db';
import { IAuthService, AuthenticatedRequest } from '../server/services/authService';
import { PaymentService } from '../server/services/paymentService';
import { UserRecord } from '../server/types';

function makeAuthStub(user: UserRecord): Pick<IAuthService, 'requireAuth' | 'requireAdmin'> {
  return {
    requireAuth: (req, _res, next) => {
      (req as AuthenticatedRequest).user = user;
      next();
    },
    requireAdmin: (req, res, next) => {
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required.' });
        return;
      }
      (req as AuthenticatedRequest).user = user;
      next();
    },
  };
}

async function startServer(payment: PaymentService) {
  const app = express();
  app.use(express.json());
  app.use('/api/payments', payment.router);
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

describe('PaymentService (sandbox ETB adapter)', () => {
  const previousKey = process.env.INTERNAL_SERVICE_KEY;
  afterEach(() => {
    if (previousKey === undefined) delete process.env.INTERNAL_SERVICE_KEY;
    else process.env.INTERNAL_SERVICE_KEY = previousKey;
  });

  async function setup(role: 'customer' | 'admin' = 'admin') {
    process.env.INTERNAL_SERVICE_KEY = 'test-payment-key';
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mercato-payment-'));
    const db = new SqliteStore(path.join(tmpDir, 'payments.sqlite'));
    await db.init();
    const user: UserRecord = {
      id: `user-${role}`,
      email: `${role}@example.com`,
      fullName: `Test ${role}`,
      role,
      createdAt: new Date().toISOString(),
    };
    const service = new PaymentService(db, makeAuthStub(user));
    const seedOrder = (orderId: string, amount = 1000) => {
      const now = new Date().toISOString();
      db.run(
        `INSERT INTO orders (
          id, order_number, user_id, customer_name, customer_email,
          shipping_address, shipping_city, shipping_phone, status,
          subtotal, shipping_fee, tax, total, payment_provider, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          `ORD-${orderId}`,
          user.id,
          user.fullName,
          user.email,
          'Bole',
          'Addis Ababa',
          '0911000000',
          'PENDING_PAYMENT',
          amount,
          0,
          0,
          amount,
          'sandbox_card',
          now,
          now,
        ],
      );
    };
    return { db, service, seedOrder };
  }

  it('lists all five ETB sandbox payment providers including Telebirr', async () => {
    const { service } = await setup();
    const { server, baseUrl } = await startServer(service);
    try {
      const res = await fetch(`${baseUrl}/api/payments/providers`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.currency, 'ETB');
      assert.deepEqual(
        data.providers.map((p: { id: string }) => p.id),
        ['sandbox_card', 'chapa_sandbox', 'cbe_sandbox', 'telebirr_sandbox', 'stripe_test'],
      );
    } finally {
      server.close();
    }
  });

  it('persists charges and returns approve, decline, and timeout outcomes', async () => {
    const { service, seedOrder } = await setup();
    seedOrder('ord-1', 1250.5);
    seedOrder('ord-2', 900);
    seedOrder('ord-3', 450);

    const approved = service.charge({
      orderId: 'ord-1',
      amount: 1250.5,
      provider: 'telebirr_sandbox',
      outcomeMode: 'approve',
      locale: 'en',
      accountHint: '0911223344',
    });
    assert.equal(approved.status, 'SUCCEEDED');
    assert.equal(approved.currency, 'ETB');
    assert.equal(approved.maskedAccount, 'Telebirr-***3344');

    const declinedAm = service.charge({
      orderId: 'ord-2',
      amount: 900,
      provider: 'chapa_sandbox',
      outcomeMode: 'decline',
      locale: 'am',
    });
    assert.equal(declinedAm.status, 'DECLINED');
    assert.equal(declinedAm.failureReason, 'የሙከራ ክፍያው ውድቅ ሆኗል።');

    const timedOutEn = service.charge({
      orderId: 'ord-3',
      amount: 450,
      provider: 'cbe_sandbox',
      outcomeMode: 'timeout',
      locale: 'en',
    });
    assert.equal(timedOutEn.status, 'TIMEOUT');
    assert.match(timedOutEn.failureReason ?? '', /timed out/i);

    assert.equal(service.getLatestPaymentForOrder('ord-1')?.id, approved.id);
    assert.equal(service.listPaymentsForOrder('ord-2').length, 1);
  });

  it('restricts the ledger endpoint to admins and localizes internal errors', async () => {
    const customer = await setup('customer');
    const cSrv = await startServer(customer.service);
    try {
      const denied = await fetch(`${cSrv.baseUrl}/api/payments/ledger`);
      assert.equal(denied.status, 403);

      const badPayloadAm = await fetch(`${cSrv.baseUrl}/api/payments/internal/charge`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-service-key': 'test-payment-key',
          'accept-language': 'am',
        },
        body: JSON.stringify({}),
      });
      assert.equal(badPayloadAm.status, 400);
      assert.equal((await badPayloadAm.json()).error, 'የክፍያ ጥያቄው ልክ አይደለም።');

      const badPayloadEn = await fetch(`${cSrv.baseUrl}/api/payments/internal/charge`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-internal-service-key': 'test-payment-key',
          'accept-language': 'en',
        },
        body: JSON.stringify({}),
      });
      assert.equal(badPayloadEn.status, 400);
      assert.equal((await badPayloadEn.json()).error, 'Invalid payment charge payload.');
    } finally {
      cSrv.server.close();
    }

    const admin = await setup('admin');
    admin.seedOrder('ord-admin', 500);
    admin.service.charge({
      orderId: 'ord-admin',
      amount: 500,
      provider: 'stripe_test',
      outcomeMode: 'approve',
      locale: 'en',
    });
    const aSrv = await startServer(admin.service);
    try {
      const res = await fetch(`${aSrv.baseUrl}/api/payments/ledger`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.ok(data.payments.length >= 1);
      const match = data.payments.find((p: { orderId: string }) => p.orderId === 'ord-admin');
      assert.ok(match);
      assert.equal(match.provider, 'stripe_test');
    } finally {
      aSrv.server.close();
    }
  });
});
