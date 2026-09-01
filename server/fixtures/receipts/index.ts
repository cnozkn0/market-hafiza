/**
 * Synthetic AI extraction payloads for deterministic validation tests.
 * These simulate model output (including common mistakes) — not photo bytes.
 */
export const receiptFixtures = {
  /** Clean Migros-like receipt; totals match. */
  normal: {
    merchant: 'Migros',
    date: '2026-08-20',
    receiptNumber: '000123',
    total: 134.7,
    items: [
      {
        rawName: 'SUTAS SUT 1L',
        normalizedName: null,
        quantity: 2,
        unitPrice: 44.9,
        totalPrice: 89.8,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'EKMEK NORMAL',
        normalizedName: null,
        quantity: 1,
        unitPrice: 12.5,
        totalPrice: 12.5,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'AYRAN 1L',
        normalizedName: null,
        quantity: 1,
        unitPrice: 32.4,
        totalPrice: 32.4,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Item-level MONEY indirimi; gross+discount → net. */
  itemDiscount: {
    merchant: 'CarrefourSA',
    date: '2026-08-21',
    receiptNumber: null,
    total: 79.8,
    items: [
      {
        rawName: 'SUTAS SUT',
        normalizedName: null,
        quantity: 2,
        unitPrice: 44.9,
        totalPrice: 89.8,
        discountAmount: 10,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Weighed produce. */
  kilogram: {
    merchant: 'BİM',
    date: '2026-08-22',
    receiptNumber: 'B9',
    total: 57.93,
    items: [
      {
        rawName: 'DOMATES KG',
        normalizedName: null,
        quantity: 0.725,
        unitPrice: 79.9,
        totalPrice: 57.93,
        discountAmount: null,
        weight: 0.725,
        unit: 'kg',
      },
    ],
    adjustments: [],
  },

  /** Multi-qty line "3 X 19,99". */
  multiQty: {
    merchant: 'A101',
    date: '2026-08-23',
    receiptNumber: null,
    total: 59.97,
    items: [
      {
        rawName: 'ÜLKER ÇİKOLATALI GOFRET',
        normalizedName: null,
        quantity: 3,
        unitPrice: 19.99,
        totalPrice: 59.97,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Long product name kept as-is. */
  longName: {
    merchant: 'ŞOK',
    date: '2026-08-24',
    receiptNumber: null,
    total: 149.9,
    items: [
      {
        rawName:
          'ICIM YARIM YAGLI UHT SUT 1 LITRE TETRA PAKET AILE BOYUTU OZEL',
        normalizedName: null,
        quantity: 1,
        unitPrice: 149.9,
        totalPrice: 149.9,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Bad OCR name — must stay faithful (no aggressive fix). */
  badOcr: {
    merchant: 'File Market',
    date: '2026-08-25',
    receiptNumber: null,
    total: 44.9,
    items: [
      {
        rawName: 'SUT4S SUT 1 LT',
        normalizedName: null,
        quantity: 1,
        unitPrice: 44.9,
        totalPrice: 44.9,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Missing date. */
  missingDate: {
    merchant: 'Macrocenter',
    date: null,
    receiptNumber: 'MC1',
    total: 25,
    items: [
      {
        rawName: 'SU 0.5L',
        normalizedName: null,
        quantity: 1,
        unitPrice: 25,
        totalPrice: 25,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Printed total does not match item sum. */
  totalMismatch: {
    merchant: 'Migros',
    date: '2026-08-26',
    receiptNumber: null,
    total: 100,
    items: [
      {
        rawName: 'PEYNIR 500G',
        normalizedName: null,
        quantity: 1,
        unitPrice: 120,
        totalPrice: 120,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Basket discount as receipt-level adjustment (not spread to items). */
  basketDiscount: {
    merchant: 'CarrefourSA',
    date: '2026-08-27',
    receiptNumber: null,
    total: 170,
    items: [
      {
        rawName: 'MAKARNA 500G',
        normalizedName: null,
        quantity: 2,
        unitPrice: 40,
        totalPrice: 80,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'ZEYTINTAGI 1L',
        normalizedName: null,
        quantity: 1,
        unitPrice: 115,
        totalPrice: 115,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [
      {
        kind: 'basket_discount',
        label: 'SEPET INDIRIMI',
        amount: -25,
      },
    ],
  },

  /** Single product receipt. */
  singleItem: {
    merchant: 'Yerel Market',
    date: '2026-08-19',
    receiptNumber: null,
    total: 8.5,
    items: [
      {
        rawName: 'POSET',
        normalizedName: null,
        quantity: 1,
        unitPrice: 8.5,
        totalPrice: 8.5,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Noise lines + barcode that must be stripped. */
  withNoise: {
    merchant: 'A101',
    date: '2026-08-18T14:32:00',
    receiptNumber: '99',
    total: 50,
    items: [
      {
        rawName: 'CAY KURUKAHVE',
        normalizedName: null,
        quantity: 1,
        unitPrice: 50,
        totalPrice: 50,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'KDV %20',
        normalizedName: null,
        quantity: 1,
        unitPrice: 10,
        totalPrice: 10,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'TOPLAM',
        normalizedName: null,
        quantity: 1,
        unitPrice: 50,
        totalPrice: 50,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'NAKİT',
        normalizedName: null,
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: 'PARA ÜSTÜ',
        normalizedName: null,
        quantity: 1,
        unitPrice: 50,
        totalPrice: 50,
        discountAmount: null,
        weight: null,
        unit: null,
      },
      {
        rawName: '8690123456789',
        normalizedName: null,
        quantity: 1,
        unitPrice: 50,
        totalPrice: 50,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [],
  },

  /** Turkish decimal strings as the model sometimes emits. */
  turkishDecimals: {
    merchant: 'BİM',
    date: '27.08.2026',
    receiptNumber: null,
    total: '57,93',
    items: [
      {
        rawName: 'PATLICAN KG',
        normalizedName: null,
        quantity: '0,725',
        unitPrice: '79,90',
        totalPrice: '57,93',
        discountAmount: null,
        weight: '0,725',
        unit: 'kg',
      },
    ],
    adjustments: [],
  },

  /** Loyalty / market kart as adjustment. */
  loyaltyDiscount: {
    merchant: 'Migros',
    date: '2026-08-15',
    receiptNumber: null,
    total: 90,
    items: [
      {
        rawName: 'DETERJAN 3KG',
        normalizedName: null,
        quantity: 1,
        unitPrice: 100,
        totalPrice: 100,
        discountAmount: null,
        weight: null,
        unit: null,
      },
    ],
    adjustments: [
      {
        kind: 'loyalty_discount',
        label: 'MONEY KART INDIRIMI',
        amount: -10,
      },
    ],
  },
} as const;
