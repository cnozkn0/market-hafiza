import type { ParsedReceiptResponse } from '../validation.js';

export type VisionInput = {
  bytes: Buffer;
  mimeType: string;
};

export interface VisionAdapter {
  readonly name: string;
  parseReceipt(input: VisionInput): Promise<unknown>;
}

export type { ParsedReceiptResponse };
