import type { ParsedReceipt } from '@/types';
import { mockReceipts } from './fixtures/mockReceipts';
import type { ReceiptParser } from './receiptParser';

export type MockReceiptFixture = keyof typeof mockReceipts;

/**
 * Development mock parser.
 * Swap via EXPO_PUBLIC_RECEIPT_PARSER=remote for the HTTP backend path.
 * Never put secret API keys in the mobile client.
 *
 * Default fixture: `valid` (totals match).
 * For mismatch UI testing: `new MockReceiptParser('mismatch')`.
 */
export class MockReceiptParser implements ReceiptParser {
  constructor(private readonly fixture: MockReceiptFixture = 'valid') {}

  async parseFromImage(_imageUri: string): Promise<ParsedReceipt> {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return mockReceipts[this.fixture]();
  }
}
