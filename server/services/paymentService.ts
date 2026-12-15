import crypto from 'crypto';
import { Request, Response, Router } from 'express';
import { CURRENCY_CODE, roundCurrency } from '../currency';
import { SqliteStore } from '../db';
import {
  PaymentOutcomeMode,
  PaymentProvider,
  PaymentRecord,
  PaymentStatus,
} from '../types';
import { IAuthService } from './authService';

export interface ChargeRequest {
  orderId: string;
  amount: number;
  provider: PaymentProvider;
  outcomeMode: PaymentOutcomeMode;
  accountHint?: string;
}

export interface IPaymentService {
  router: Router;
  charge(req: ChargeRequest): Promise<PaymentRecord> | PaymentRecord;
  getLatestPaymentForOrder(orderId: string): Promise<PaymentRecord | null> | PaymentRecord | null;
  listPaymentsForOrder(orderId: string): PaymentRecord[];
}

interface PaymentRow {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  reference: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  failure_reason: string | null;
  masked_account: string;
  created_at: string;
}

const VALID_PROVIDERS: PaymentProvider[] = [
  'sandbox_card',
];

function mapPayment(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    orderId: row.order_id,
    provider: row.provider,
    reference: row.reference,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    failureReason: row.failure_reason,
    maskedAccount: row.masked_account,
    createdAt: row.created_at,
  };
}

export class PaymentService implements IPaymentService {
  readonly router: Router;

  constructor(
    _db: SqliteStore,
    _auth: Pick<IAuthService, 'requireAuth' | 'requireAdmin'>,
  ) {
    this.router = Router();
    this.registerRoutes();
  }

  charge(req: ChargeRequest): PaymentRecord {
    return {
      id: 'stub',
      orderId: req.orderId,
      provider: req.provider,
      reference: 'stub',
      amount: roundCurrency(req.amount),
      currency: CURRENCY_CODE,
      status: 'DECLINED',
      failureReason: 'Payment charging is not implemented yet.',
      maskedAccount: '****',
      createdAt: new Date().toISOString(),
    };
  }

  getLatestPaymentForOrder(orderId: string): PaymentRecord | null {
    return null;
  }

  listPaymentsForOrder(orderId: string): PaymentRecord[] {
    return [];
  }

  private registerRoutes(): void {
    this.router.get('/providers', (_req: Request, res: Response) => {
      res.json({
        currency: CURRENCY_CODE,
        providers: [
          {
            id: 'sandbox_card',
            label: 'Sandbox Card (Mock ETB)',
            description: 'Simulated debit/credit authorization adapter in ETB (no real charges)',
          },
        ],
      });
    });

  }
}
