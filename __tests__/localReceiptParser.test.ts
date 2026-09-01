import { parseOcrToReceipt } from '@/services/localReceiptParser';
import { ocrFixtures } from '@/services/fixtures/ocrReceipts';

describe('LocalReceiptParser (OCR fixtures)', () => {
  it('parses a simple Migros receipt', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.migrosSimple);
    expect(parsed.merchant).toBe('Migros');
    expect(parsed.date).toBe('2026-08-20');
    expect(parsed.total).toBeCloseTo(134.8);
    expect(parsed.items.length).toBeGreaterThanOrEqual(2);
    expect(parsed.items.some((i) => /SUTAS/i.test(i.rawName))).toBe(true);
    expect(parsed.items.every((i) => !/KDV|KREDI/i.test(i.rawName))).toBe(true);
  });

  it('parses a simple A101 receipt', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.a101Simple);
    expect(parsed.merchant).toBe('A101');
    expect(parsed.date).toBe('2026-08-21');
    expect(parsed.total).toBeCloseTo(32.49);
    expect(parsed.items.length).toBe(2);
  });

  it('parses a BİM kg line', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.bimReceipt);
    expect(parsed.merchant).toBe('BİM');
    expect(parsed.items[0].quantity).toBeCloseTo(0.725);
    expect(parsed.items[0].unit).toBe('kg');
    expect(parsed.items[0].unitPrice).toBeCloseTo(79.9);
    expect(parsed.items[0].totalPrice).toBeCloseTo(57.93);
  });

  it('parses a ŞOK receipt', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.sokReceipt);
    expect(parsed.merchant).toBe('ŞOK');
    expect(parsed.total).toBeCloseTo(89.9);
    expect(parsed.items.length).toBe(2);
  });

  it('parses multi-qty 3 X 19,99', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.twoQty);
    expect(parsed.items[0].quantity).toBe(3);
    expect(parsed.items[0].unitPrice).toBeCloseTo(19.99);
    expect(parsed.items[0].totalPrice).toBeCloseTo(59.97);
  });

  it('parses kg product with unit', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.kgProduct);
    expect(parsed.items[0].unit).toBe('kg');
    expect(parsed.items[0].quantity).toBeCloseTo(1.25);
  });

  it('applies item discount and nets totalPrice', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.discountedItem);
    expect(parsed.items[0].discountAmount).toBeCloseTo(10);
    expect(parsed.items[0].totalPrice).toBeCloseTo(79.8);
    expect(parsed.total).toBeCloseTo(79.8);
  });

  it('warns when total is missing', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.missingTotal);
    expect(parsed.total).toBeNull();
    expect(parsed.validationWarnings).toContain('TOTAL_NOT_FOUND');
    expect(parsed.items.length).toBeGreaterThanOrEqual(1);
  });

  it('skips OCR-garbled price lines and keeps valid ones', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.badPriceOcr);
    expect(parsed.items.every((i) => Number.isFinite(i.totalPrice))).toBe(true);
    expect(parsed.items.some((i) => /SU/i.test(i.rawName))).toBe(true);
  });

  it('keeps long product names', () => {
    const parsed = parseOcrToReceipt(ocrFixtures.longProductName);
    expect(parsed.items[0].rawName.length).toBeGreaterThan(40);
    expect(parsed.total).toBeCloseTo(149.9);
  });
});
