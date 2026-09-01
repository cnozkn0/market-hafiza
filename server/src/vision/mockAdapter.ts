import type { VisionAdapter, VisionInput } from './types.js';

/**
 * Deterministic fixture for local/e2e without paying for AI.
 * Shape matches canonical ParsedReceipt (pre-validation).
 */
export class MockVisionAdapter implements VisionAdapter {
  readonly name = 'mock';

  async parseReceipt(_input: VisionInput): Promise<unknown> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      merchant: 'Migros',
      date: new Date().toISOString().slice(0, 10),
      receiptNumber: 'A123456',
      total: 417.5,
      items: [
        {
          rawName: 'SÜTAŞ TAM YAĞLI SÜT 1L',
          normalizedName: null,
          quantity: 2,
          unitPrice: 44.9,
          totalPrice: 89.8,
          discountAmount: null,
          weight: null,
          unit: 'adet',
        },
        {
          rawName: "YUMURTA 10'LU",
          normalizedName: null,
          quantity: 1,
          unitPrice: 89.9,
          totalPrice: 89.9,
          discountAmount: null,
          weight: null,
          unit: null,
        },
        {
          rawName: 'MEHMET EFENDI TURK KAHVESI',
          normalizedName: null,
          quantity: 1,
          unitPrice: 119.9,
          totalPrice: 119.9,
          discountAmount: null,
          weight: null,
          unit: null,
        },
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
    };
  }
}
