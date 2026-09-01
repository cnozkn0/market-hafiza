import type { ParsedReceipt } from '@/types';
import { todayISO } from '@/utils/date';

/**
 * Development OCR fixtures.
 * Use `valid` for the default camera/gallery mock path.
 * Use `mismatch` only when deliberately testing total vs items mismatch UI.
 */
export const mockReceipts = {
  /** Receipt total === sum of line totals (integer-cents consistent). */
  valid(): ParsedReceipt {
    // 2×44,90=89,80 | 3×19,99=59,97 | 0,725×79,90→57,93
    // Line sum: 89,80 + 89,90 + 119,90 + 59,97 + 57,93 = 417,50
    return {
      merchant: 'Migros',
      date: todayISO(),
      receiptNumber: null,
      total: 417.5,
      items: [
        {
          rawName: 'SÜTAŞ TAM YAĞLI SÜT 1L',
          normalizedName: 'sutas sut 1l',
          quantity: 2,
          unitPrice: 44.9,
          totalPrice: 89.8,
        },
        {
          rawName: "YUMURTA 10'LU",
          quantity: 1,
          unitPrice: 89.9,
          totalPrice: 89.9,
        },
        {
          rawName: 'MEHMET EFENDI TURK KAHVESI',
          quantity: 1,
          unitPrice: 119.9,
          totalPrice: 119.9,
        },
        {
          rawName: 'ÜLKER ÇİKOLATALI GOFRET',
          quantity: 3,
          unitPrice: 19.99,
          totalPrice: 59.97,
        },
        {
          rawName: 'DOMATES KG',
          quantity: 0.725,
          unitPrice: 79.9,
          totalPrice: 57.93,
          weight: 0.725,
          unit: 'kg',
        },
      ],
      adjustments: [],
    };
  },

  /** Receipt total intentionally differs from items sum (mismatch warning UI). */
  mismatch(): ParsedReceipt {
    // Items sum to 417,50 but printed total is 312,50
    return {
      ...mockReceipts.valid(),
      total: 312.5,
    };
  },
} as const;
