import {
  isAppleOcrAvailable,
  recognizeReceiptText,
} from '@/modules/market-receipt-ocr';
import type { ParsedReceipt } from '@/types';

import { localReceiptParser } from './localReceiptParser';
import { ReceiptParseError } from './parseReceiptValidation';
import type { ReceiptParser } from './receiptParser';

/**
 * iPhone on-device OCR: Apple Vision → LocalReceiptParser.
 * Never sends the photo off-device. Never silently falls back to mock.
 */
export class AppleReceiptParser implements ReceiptParser {
  async parseFromImage(imageUri: string): Promise<ParsedReceipt> {
    if (!imageUri) {
      throw new ReceiptParseError('Fiş görseli bulunamadı.', 'config');
    }

    if (!isAppleOcrAvailable()) {
      throw new ReceiptParseError(
        "Apple Vision OCR bu build'de mevcut değil. Development Build kullan (npx expo run:ios --device).",
        'config',
      );
    }

    let ocr;
    try {
      ocr = await recognizeReceiptText(imageUri);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Apple Vision OCR başarısız.';
      throw new ReceiptParseError(message, 'network', error);
    }

    if (!ocr.lines?.length && !ocr.fullText?.trim()) {
      throw new ReceiptParseError(
        'Fiş otomatik olarak okunamadı. Bilgileri kontrol ederek devam edebilirsin.',
        'invalid_shape',
      );
    }

    const parsed = localReceiptParser.parse(ocr);
    if (!parsed.items.length) {
      // Still return structure so Review can be filled manually — but signal failure
      // via warnings; parsing screen may treat empty items as soft fail.
      return {
        ...parsed,
        validationWarnings: [
          ...(parsed.validationWarnings ?? []),
          'EMPTY_ITEMS',
        ],
      };
    }

    return parsed;
  }
}
