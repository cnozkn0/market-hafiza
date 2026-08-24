import type { ParsedReceipt } from '@/types';
import type { ReceiptParser } from './receiptParser';
import { todayISO } from '@/utils/date';

/**
 * Development mock parser.
 * Swap this implementation for a backend OCR / vision service later.
 * Never put secret API keys in the mobile client.
 */
export class MockReceiptParser implements ReceiptParser {
  async parseFromImage(_imageUri: string): Promise<ParsedReceipt> {
    // Simulate OCR latency
    await new Promise((resolve) => setTimeout(resolve, 1200));

    return {
      merchant: 'Migros',
      date: todayISO(),
      total: 312.5,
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
          rawName: 'COCA COLA 1L',
          quantity: 1,
          unitPrice: 42.5,
          totalPrice: 42.5,
        },
        {
          rawName: 'ETI BURCAK',
          quantity: 1,
          unitPrice: 28.5,
          totalPrice: 28.5,
        },
        {
          rawName: 'DOMATES KG',
          quantity: 1,
          unitPrice: 41.9,
          totalPrice: 41.9,
        },
      ],
    };
  }
}

export const receiptParser: ReceiptParser = new MockReceiptParser();
