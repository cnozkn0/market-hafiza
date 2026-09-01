import {
  ReceiptParseError,
  validateParsedReceipt,
} from '@/services/parseReceiptValidation';

describe('validateParsedReceipt', () => {
  it('accepts a well-formed remote payload', () => {
    const parsed = validateParsedReceipt({
      merchant: 'Migros',
      date: '2026-08-26',
      total: 89.8,
      items: [
        {
          rawName: 'SÜT 1L',
          quantity: 2,
          unitPrice: 44.9,
          totalPrice: 89.8,
        },
      ],
    });

    expect(parsed.merchant).toBe('Migros');
    expect(parsed.date).toBe('2026-08-26');
    expect(parsed.total).toBe(89.8);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].rawName).toBe('SÜT 1L');
    expect(parsed.items[0].unitPrice).toBe(44.9);
  });

  it('defaults missing quantity to 1 and allows null merchant/total', () => {
    const parsed = validateParsedReceipt({
      merchant: null,
      date: null,
      total: null,
      items: [{ rawName: 'Ekmek', totalPrice: 12.5 }],
    });

    expect(parsed.merchant).toBeNull();
    expect(parsed.total).toBeNull();
    expect(parsed.items[0].quantity).toBe(1);
  });

  it('throws ReceiptParseError for non-object JSON', () => {
    expect(() => validateParsedReceipt(null)).toThrow(ReceiptParseError);
    expect(() => validateParsedReceipt('oops')).toThrow(ReceiptParseError);
    expect(() => validateParsedReceipt([])).toThrow(ReceiptParseError);
  });

  it('throws when items array is missing or item prices are invalid', () => {
    expect(() => validateParsedReceipt({ merchant: 'X' })).toThrow(ReceiptParseError);
    expect(() =>
      validateParsedReceipt({
        items: [{ rawName: 'Süt', totalPrice: 'abc' }],
      }),
    ).toThrow(ReceiptParseError);
    expect(() =>
      validateParsedReceipt({
        items: [{ totalPrice: 10 }],
      }),
    ).toThrow(ReceiptParseError);
  });

  it('accepts numeric strings for money fields without crashing', () => {
    const parsed = validateParsedReceipt({
      total: '59,97',
      items: [{ rawName: 'Gofret', quantity: '3', unitPrice: '19.99', totalPrice: '59.97' }],
    });
    expect(parsed.total).toBeCloseTo(59.97);
    expect(parsed.items[0].quantity).toBe(3);
    expect(parsed.items[0].unitPrice).toBeCloseTo(19.99);
  });

  it('accepts kg unit, discount, adjustments and validationWarnings', () => {
    const parsed = validateParsedReceipt({
      merchant: 'BİM',
      date: '27.08.2026',
      receiptNumber: '1',
      total: 47.93,
      items: [
        {
          rawName: 'DOMATES KG',
          quantity: 0.725,
          unitPrice: 79.9,
          totalPrice: 57.93,
          discountAmount: 10,
          weight: 0.725,
          unit: 'kg',
        },
      ],
      adjustments: [
        { kind: 'basket_discount', label: 'SEPET INDIRIMI', amount: -10 },
      ],
      validationWarnings: ['ITEM_TOTAL_MISMATCH'],
    });

    expect(parsed.date).toBe('2026-08-27');
    expect(parsed.receiptNumber).toBe('1');
    expect(parsed.items[0].unit).toBe('kg');
    expect(parsed.items[0].discountAmount).toBe(10);
    expect(parsed.adjustments?.[0].amount).toBe(-10);
    expect(parsed.validationWarnings).toContain('ITEM_TOTAL_MISMATCH');
  });
});
