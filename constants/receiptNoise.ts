/**
 * Non-product receipt lines (Turkish markets).
 * Folded / uppercase matching is applied by the parser.
 */
export const RECEIPT_NOISE_LABELS = [
  'TOPLAM',
  'ARA TOPLAM',
  'ARATOPLAM',
  'GENEL TOPLAM',
  'ODENECEK',
  'ÖDENECEK',
  'KDV',
  'TOPKDV',
  'TOP KDV',
  'NAKIT',
  'NAKİT',
  'KREDI KARTI',
  'KREDİ KARTI',
  'KREDI',
  'KART',
  'PARA USTU',
  'PARA ÜSTÜ',
  'TUTAR',
  'POS',
  'VISA',
  'MASTERCARD',
  'MASTER CARD',
  'TROY',
  'FIS NO',
  'FİŞ NO',
  'FISNO',
  'BELGE NO',
  'ISLEM NO',
  'İŞLEM NO',
  'TARIH',
  'TARİH',
  'SAAT',
  'VERGI',
  'VKN',
  'MERSIS',
  'MERSİS',
  'KASIYER',
  'KASİYER',
  'KASA',
  'MONEY',
  'BONUS',
  'PUAN',
  'TESEKKUR',
  'TEŞEKKÜR',
  'IYI GUNLER',
  'İYİ GÜNLER',
  'INDIRIM TOPLAM',
  'İNDİRİM TOPLAM',
] as const;

/** Known chain display names keyed by folded OCR prefixes. */
export const MERCHANT_ALIASES: Array<{ match: RegExp; display: string }> = [
  { match: /\bmigros\b/, display: 'Migros' },
  { match: /\bmacro\s*center\b|\bmacrocenter\b/, display: 'Macrocenter' },
  { match: /\bcarrefour\b/, display: 'CarrefourSA' },
  { match: /\ba\s*101\b|\ba101\b/, display: 'A101' },
  { match: /\bbim\b/, display: 'BİM' },
  { match: /\bsok\b|\bşok\b/, display: 'ŞOK' },
  { match: /\bfile\b/, display: 'File Market' },
];

export const LOCAL_PARSER_CONFIG = {
  /** |items sum + adjustments − total| above this (kuruş) → ITEM_TOTAL_MISMATCH */
  totalToleranceCents: 2,
  /** Average OCR confidence below this → LOW_OCR_CONFIDENCE */
  lowConfidenceThreshold: 0.7,
} as const;
