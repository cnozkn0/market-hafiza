import { Platform } from 'react-native';

export const APP_NAME = 'Market Hafızam';
export const APP_VERSION = '0.1.0';
export const CURRENCY_CODE = 'TRY';
export const CURRENCY_SYMBOL = '₺';

export const STORAGE_KEYS = {
  onboardingComplete: '@market_hafizam/onboarding_complete',
} as const;

export const INFLATION_LOOKBACK_DAYS = 90;
export const MIN_COMPARISON_PURCHASES = 2;

/**
 * Receipt OCR client config.
 * Secrets never live here — only public endpoint URL + mode.
 *
 * EXPO_PUBLIC_RECEIPT_PARSER=mock|apple|remote
 * EXPO_PUBLIC_RECEIPT_API_URL=https://api.example.com
 * EXPO_PUBLIC_RECEIPT_API_TIMEOUT_MS=45000
 */
export type ReceiptParserMode = 'mock' | 'apple' | 'remote';

function readParserMode(): ReceiptParserMode {
  const raw = (process.env.EXPO_PUBLIC_RECEIPT_PARSER ?? '').trim().toLowerCase();
  if (raw === 'mock' || raw === 'apple' || raw === 'remote') return raw;
  // Jest / unit tests: avoid requiring native Vision module.
  if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return 'mock';
  // Product default for iPhone Development Builds.
  return Platform.OS === 'ios' ? 'apple' : 'mock';
}

function readTimeoutMs(): number {
  const raw = Number(process.env.EXPO_PUBLIC_RECEIPT_API_TIMEOUT_MS ?? 45000);
  if (!Number.isFinite(raw) || raw < 1000) return 45000;
  return Math.round(raw);
}

export const receiptApiConfig = {
  mode: readParserMode(),
  /** Base URL of the optional parse backend (no trailing slash). Public, not a secret. */
  baseUrl: (process.env.EXPO_PUBLIC_RECEIPT_API_URL ?? '').replace(/\/$/, ''),
  /** Relative path appended to baseUrl. */
  parsePath: '/v1/parse-receipt',
  timeoutMs: readTimeoutMs(),
} as const;
