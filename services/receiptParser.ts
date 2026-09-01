import { Platform } from 'react-native';

import type { ParsedReceipt } from '@/types';
import { receiptApiConfig, type ReceiptParserMode } from '@/constants/config';

import { AppleReceiptParser } from './appleReceiptParser';
import { MockReceiptParser } from './mockReceiptParser';
import { RemoteReceiptParser } from './remoteReceiptParser';

export interface ReceiptParser {
  parseFromImage(imageUri: string): Promise<ParsedReceipt>;
}

export type { ParsedReceipt };

/**
 * Central factory — UI must not branch on parser mode.
 *
 * Modes: mock | apple | remote
 * Default: apple on iOS, mock elsewhere (unless EXPO_PUBLIC_RECEIPT_PARSER set).
 */
export function createReceiptParser(
  mode: ReceiptParserMode = receiptApiConfig.mode,
): ReceiptParser {
  switch (mode) {
    case 'apple':
      return new AppleReceiptParser();
    case 'remote':
      return new RemoteReceiptParser();
    case 'mock':
    default:
      return new MockReceiptParser('valid');
  }
}

/** Preferred iPhone path; never silently swaps to mock when apple fails. */
export function getReceiptParser(): ReceiptParser {
  return createReceiptParser();
}

/** Singleton used by the parsing screen. */
export const receiptParser: ReceiptParser = getReceiptParser();

export function describeActiveParser(): string {
  const mode = receiptApiConfig.mode;
  if (mode === 'apple') {
    return Platform.OS === 'ios'
      ? 'Apple Vision (cihaz içi)'
      : 'Apple Vision (yalnızca iOS)';
  }
  if (mode === 'remote') return 'Uzak OCR backend';
  return 'Mock fixture';
}
