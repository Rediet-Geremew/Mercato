import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CURRENCY_CODE,
  FREE_SHIPPING_THRESHOLD_ETB,
  STANDARD_SHIPPING_FEE_ETB,
  TAX_RATE,
  formatETB,
} from '../src/lib/currency';
import { formatBirr, formatETB as formatServerETB, roundCurrency } from '../server/currency';
import { ARTWORK_KEYS, PRODUCT_CATEGORIES } from '../src/lib/catalogueMeta';

describe('Web storefront helpers', () => {
  it('uses ETB currency, 15% VAT, and Addis delivery thresholds', () => {
    assert.equal(CURRENCY_CODE, 'ETB');
    assert.equal(TAX_RATE, 0.15);
    assert.equal(FREE_SHIPPING_THRESHOLD_ETB, 15000);
    assert.equal(STANDARD_SHIPPING_FEE_ETB, 350);
    assert.equal(roundCurrency(1000 * TAX_RATE), 150);
  });

  it('formats money cleanly in English and Amharic', () => {
    assert.match(formatETB(2450.5, 2, 'en'), /2,450\.50 ETB$/);
    assert.match(formatETB(2450.5, 2, 'am'), /^ብር\s+2,450\.50$/);
    assert.match(formatServerETB(1500), /1,500\.00 ETB$/);
    assert.match(formatBirr(1500), /^ብር\s+1,500\.00$/);
  });

  it('bundles local product photos for every artwork key', () => {
    assert.ok(PRODUCT_CATEGORIES.length >= 6);
    for (const key of ARTWORK_KEYS) {
      const photoPath = path.join(process.cwd(), 'public', 'product-images', `${key}.jpg`);
      assert.equal(fs.existsSync(photoPath), true, `Missing photo asset: ${photoPath}`);
    }
  });
});
