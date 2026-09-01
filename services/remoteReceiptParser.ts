import { receiptApiConfig } from '@/constants/config';
import type { ParsedReceipt } from '@/types';

import type { ReceiptParser } from './receiptParser';
import { ReceiptParseError, validateParsedReceipt } from './parseReceiptValidation';

function guessMimeType(uri: string): string {
  const lower = uri.split('?')[0]?.toLowerCase() ?? '';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) return 'image/heic';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/jpeg';
}

function guessFileName(uri: string, mime: string): string {
  const base = uri.split('/').pop()?.split('?')[0];
  if (base && /\.[a-z0-9]+$/i.test(base)) return base;
  if (mime === 'image/png') return 'receipt.png';
  if (mime === 'image/heic') return 'receipt.heic';
  if (mime === 'image/webp') return 'receipt.webp';
  return 'receipt.jpg';
}

/**
 * Calls a secure backend that holds AI/OCR credentials.
 * Mobile only knows the public HTTPS endpoint — never the provider API key.
 */
export class RemoteReceiptParser implements ReceiptParser {
  constructor(
    private readonly options: {
      baseUrl?: string;
      parsePath?: string;
      timeoutMs?: number;
    } = {},
  ) {}

  async parseFromImage(imageUri: string): Promise<ParsedReceipt> {
    const baseUrl = (this.options.baseUrl ?? receiptApiConfig.baseUrl).replace(/\/$/, '');
    const parsePath = this.options.parsePath ?? receiptApiConfig.parsePath;
    const timeoutMs = this.options.timeoutMs ?? receiptApiConfig.timeoutMs;

    if (!baseUrl) {
      throw new ReceiptParseError(
        'Uzak fiş okuma adresi yapılandırılmamış.',
        'config',
      );
    }
    if (!imageUri) {
      throw new ReceiptParseError('Fiş görseli bulunamadı.', 'config');
    }

    const mime = guessMimeType(imageUri);
    const form = new FormData();
    form.append('image', {
      uri: imageUri,
      name: guessFileName(imageUri, mime),
      type: mime,
    } as unknown as Blob);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${parsePath}`, {
        method: 'POST',
        body: form,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          // Intentionally no Authorization / API key header.
        },
      });
    } catch (error) {
      if (
        (error instanceof Error && error.name === 'AbortError') ||
        controller.signal.aborted
      ) {
        throw new ReceiptParseError('Fiş okuma zaman aşımına uğradı.', 'timeout', error);
      }
      throw new ReceiptParseError('Ağ hatası nedeniyle fiş okunamadı.', 'network', error);
    } finally {
      clearTimeout(timer);
    }

    let text: string;
    try {
      text = await response.text();
    } catch (error) {
      throw new ReceiptParseError('Sunucu yanıtı okunamadı.', 'network', error);
    }

    if (!response.ok) {
      throw new ReceiptParseError(
        `Sunucu fişi okuyamadı (${response.status}).`,
        'http',
        text.slice(0, 200),
      );
    }

    let json: unknown;
    try {
      json = text.trim() ? JSON.parse(text) : null;
    } catch (error) {
      throw new ReceiptParseError('Sunucu geçersiz JSON döndürdü.', 'invalid_json', error);
    }

    return validateParsedReceipt(json);
  }
}
