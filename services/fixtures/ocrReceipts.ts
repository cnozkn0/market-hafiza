import type { OcrResult } from '@/modules/market-receipt-ocr';

function lines(...texts: string[]): OcrResult {
  return {
    fullText: texts.join('\n'),
    lines: texts.map((text) => ({ text, confidence: 0.95 })),
    durationMs: 120,
  };
}

/** Synthetic OCR fixtures for LocalReceiptParser unit tests (no images). */
export const ocrFixtures = {
  migrosSimple: lines(
    'MIGROS TICARET A.S.',
    'TARIH 20.08.2026 14:32',
    'SUTAS SUT 1L 44,90',
    'YUMURTA 10LU 89,90',
    'KDV %20 22,47',
    'TOPLAM 134,80',
    'KREDI KARTI 134,80',
  ),

  a101Simple: lines(
    'A101 YENI MAGAZACILIK A.S.',
    '21.08.2026',
    'ULKER GOFRET 19,99',
    'EKMEK 12,50',
    'GENEL TOPLAM 32,49',
    'NAKIT 50,00',
    'PARA USTU 17,51',
  ),

  bimReceipt: lines(
    'BIM BIRLESIK MAGAZALAR A.S.',
    '22/08/2026',
    'DOMATES KG',
    '0,725 KG X 79,90 57,93',
    'TOPLAM 57,93',
  ),

  sokReceipt: lines(
    'SOK MARKETLER TICARET A.S.',
    '23.08.2026',
    'CAY KURUKAHVE 84,90',
    'SU 0.5L 5,00',
    'TOPLAM 89,90',
  ),

  twoQty: lines(
    'MIGROS',
    '24.08.2026',
    'ULKER CIKOLATALI GOFRET 3 X 19,99 59,97',
    'TOPLAM 59,97',
  ),

  kgProduct: lines(
    'CARREFOURSA',
    '25.08.2026',
    'PATATES KG 1,250 KG X 24,90 31,13',
    'TOPLAM 31,13',
  ),

  discountedItem: lines(
    'MIGROS',
    '26.08.2026',
    'SUTAS SUT 2 X 44,90 89,80',
    'MONEY INDIRIMI -10,00',
    'TOPLAM 79,80',
  ),

  missingTotal: lines(
    'FILE MARKET',
    '27.08.2026',
    'AYRAN 1L 32,40',
    'KDV %1 0,32',
  ),

  badPriceOcr: lines(
    'MIGROS',
    '27.08.2026',
    'ETI BURCAK abc,xx',
    'SU 10,00',
    'TOPLAM 10,00',
  ),

  longProductName: lines(
    'MACROCENTER',
    '28.08.2026',
    'ICIM YARIM YAGLI UHT SUT 1 LITRE TETRA PAKET AILE BOYUTU 149,90',
    'TOPLAM 149,90',
  ),
} as const;
