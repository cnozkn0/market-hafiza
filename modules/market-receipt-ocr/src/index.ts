import { NativeModule, requireNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export type OcrBoundingBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type OcrLine = {
  text: string;
  confidence: number;
  boundingBox?: OcrBoundingBox;
};

export type OcrResult = {
  fullText: string;
  lines: OcrLine[];
  durationMs?: number;
  recognitionLanguages?: string[];
};

type MarketReceiptOcrNativeModule = NativeModule & {
  isAvailable(): boolean;
  recognizeReceiptText(imageUri: string): Promise<OcrResult>;
};

let nativeModule: MarketReceiptOcrNativeModule | null = null;
let loadAttempted = false;

function getNativeModule(): MarketReceiptOcrNativeModule | null {
  if (loadAttempted) return nativeModule;
  loadAttempted = true;
  if (Platform.OS !== 'ios') {
    nativeModule = null;
    return null;
  }
  try {
    nativeModule = requireNativeModule<MarketReceiptOcrNativeModule>('MarketReceiptOcr');
  } catch {
    nativeModule = null;
  }
  return nativeModule;
}

/** True only when the Apple Vision native module is linked (Dev Build / run:ios). */
export function isAppleOcrAvailable(): boolean {
  const mod = getNativeModule();
  if (!mod) return false;
  try {
    return mod.isAvailable();
  } catch {
    return false;
  }
}

/**
 * Run on-device Apple Vision OCR.
 * Throws if the native module is missing (e.g. Expo Go).
 */
export async function recognizeReceiptText(imageUri: string): Promise<OcrResult> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error(
      'Apple Vision OCR bu build\'de mevcut değil. Development Build kullan (npx expo run:ios --device).',
    );
  }
  if (!imageUri) {
    throw new Error('Fiş görseli bulunamadı.');
  }
  return mod.recognizeReceiptText(imageUri);
}

export default {
  isAppleOcrAvailable,
  recognizeReceiptText,
};
