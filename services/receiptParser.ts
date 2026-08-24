import type { ParsedReceipt } from '@/types';

export interface ReceiptParser {
  parseFromImage(imageUri: string): Promise<ParsedReceipt>;
}

export type { ParsedReceipt };
