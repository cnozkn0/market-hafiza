import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { receiptFixtures } from '../fixtures/receipts/index.js';
import {
  isBarcodeLikeName,
  isNoiseProductLine,
  normalizeReceiptDate,
  parseTurkishNumber,
  ParseValidationError,
  validateParsedReceipt,
} from '../src/parsing/index.js';

describe('parseTurkishNumber', () => {
  it('converts Turkish decimal comma', () => {
    assert.equal(parseTurkishNumber('44,90'), 44.9);
    assert.equal(parseTurkishNumber('0,725'), 0.725);
    assert.equal(parseTurkishNumber('1.234,50'), 1234.5);
    assert.equal(parseTurkishNumber('-10,00'), -10);
  });

  it('accepts plain JSON numbers', () => {
    assert.equal(parseTurkishNumber(79.9), 79.9);
  });
});

describe('noise detection', () => {
  it('flags KDV / TOPLAM / payment / barcode lines', () => {
    assert.equal(isNoiseProductLine('KDV %20'), true);
    assert.equal(isNoiseProductLine('ARA TOPLAM'), true);
    assert.equal(isNoiseProductLine('TOPLAM'), true);
    assert.equal(isNoiseProductLine('NAKİT'), true);
    assert.equal(isNoiseProductLine('KREDİ KARTI'), true);
    assert.equal(isNoiseProductLine('PARA ÜSTÜ'), true);
    assert.equal(isBarcodeLikeName('8690123456789'), true);
    assert.equal(isNoiseProductLine('DOMATES KG'), false);
  });
});

describe('normalizeReceiptDate', () => {
  it('keeps YYYY-MM-DD and strips time', () => {
    assert.equal(normalizeReceiptDate('2026-08-27').date, '2026-08-27');
    assert.equal(normalizeReceiptDate('2026-08-27T14:32:00').date, '2026-08-27');
  });

  it('parses TR dotted dates', () => {
    assert.equal(normalizeReceiptDate('27.08.2026').date, '2026-08-27');
  });
});

describe('validateParsedReceipt fixtures', () => {
  it('normal receipt passes without mismatch warning', () => {
    const parsed = validateParsedReceipt(receiptFixtures.normal);
    assert.equal(parsed.merchant, 'Migros');
    assert.equal(parsed.items.length, 3);
    assert.ok(!(parsed.validationWarnings ?? []).includes('ITEM_TOTAL_MISMATCH'));
  });

  it('converts item discount gross+discount to net totalPrice', () => {
    const parsed = validateParsedReceipt(receiptFixtures.itemDiscount);
    assert.equal(parsed.items[0].totalPrice, 79.8);
    assert.equal(parsed.items[0].discountAmount, 10);
    assert.ok(!(parsed.validationWarnings ?? []).includes('ITEM_TOTAL_MISMATCH'));
  });

  it('keeps kilogram quantity/unit', () => {
    const parsed = validateParsedReceipt(receiptFixtures.kilogram);
    assert.equal(parsed.items[0].quantity, 0.725);
    assert.equal(parsed.items[0].unit, 'kg');
    assert.equal(parsed.items[0].totalPrice, 57.93);
  });

  it('keeps multi-qty lines', () => {
    const parsed = validateParsedReceipt(receiptFixtures.multiQty);
    assert.equal(parsed.items[0].quantity, 3);
    assert.equal(parsed.items[0].unitPrice, 19.99);
  });

  it('preserves long rawName', () => {
    const parsed = validateParsedReceipt(receiptFixtures.longName);
    assert.ok(parsed.items[0].rawName.length > 40);
  });

  it('does not “fix” bad OCR in rawName', () => {
    const parsed = validateParsedReceipt(receiptFixtures.badOcr);
    assert.equal(parsed.items[0].rawName, 'SUT4S SUT 1 LT');
    assert.equal(parsed.items[0].normalizedName, null);
  });

  it('allows missing date', () => {
    const parsed = validateParsedReceipt(receiptFixtures.missingDate);
    assert.equal(parsed.date, null);
  });

  it('emits ITEM_TOTAL_MISMATCH when totals disagree', () => {
    const parsed = validateParsedReceipt(receiptFixtures.totalMismatch);
    assert.ok((parsed.validationWarnings ?? []).includes('ITEM_TOTAL_MISMATCH'));
  });

  it('keeps basket discount as adjustment (not on items)', () => {
    const parsed = validateParsedReceipt(receiptFixtures.basketDiscount);
    assert.equal(parsed.items.length, 2);
    assert.equal(parsed.adjustments?.length, 1);
    assert.equal(parsed.adjustments?.[0].kind, 'basket_discount');
    assert.equal(parsed.adjustments?.[0].amount, -25);
    assert.ok(!(parsed.validationWarnings ?? []).includes('ITEM_TOTAL_MISMATCH'));
  });

  it('accepts single-item receipts', () => {
    const parsed = validateParsedReceipt(receiptFixtures.singleItem);
    assert.equal(parsed.items.length, 1);
  });

  it('strips noise / payment / barcode lines and keeps date-only', () => {
    const parsed = validateParsedReceipt(receiptFixtures.withNoise);
    assert.equal(parsed.items.length, 1);
    assert.equal(parsed.items[0].rawName, 'CAY KURUKAHVE');
    assert.equal(parsed.date, '2026-08-18');
    assert.ok((parsed.validationWarnings ?? []).includes('NOISE_LINES_REMOVED'));
  });

  it('coerces Turkish decimal strings and TR dates', () => {
    const parsed = validateParsedReceipt(receiptFixtures.turkishDecimals);
    assert.equal(parsed.date, '2026-08-27');
    assert.equal(parsed.total, 57.93);
    assert.equal(parsed.items[0].quantity, 0.725);
    assert.equal(parsed.items[0].unitPrice, 79.9);
  });

  it('keeps loyalty discount at receipt level', () => {
    const parsed = validateParsedReceipt(receiptFixtures.loyaltyDiscount);
    assert.equal(parsed.adjustments?.[0].kind, 'loyalty_discount');
    assert.equal(parsed.adjustments?.[0].amount, -10);
    assert.ok(!(parsed.validationWarnings ?? []).includes('ITEM_TOTAL_MISMATCH'));
  });

  it('rejects empty product lists after noise removal', () => {
    assert.throws(
      () =>
        validateParsedReceipt({
          merchant: null,
          date: null,
          receiptNumber: null,
          total: null,
          items: [
            {
              rawName: 'TOPLAM',
              normalizedName: null,
              quantity: 1,
              unitPrice: 10,
              totalPrice: 10,
              discountAmount: null,
              weight: null,
              unit: null,
            },
          ],
          adjustments: [],
        }),
      ParseValidationError,
    );
  });
});
