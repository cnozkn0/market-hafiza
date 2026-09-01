/**
 * Deterministic noise detection for Turkish market receipts.
 * Used after AI extraction to drop non-product lines the model may have leaked.
 */

function foldTr(raw: string): string {
  return raw
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
    .trim();
}

const NOISE_PATTERNS: RegExp[] = [
  /^k\.?\s*d\.?\s*v\.?(\s*%?\s*\d+)?$/,
  /^topkdv/,
  /^top\.?\s*kdv/,
  /^ara\s*toplam/,
  /^genel\s*toplam/,
  /^odenecek/,
  /^toplam(\s*tutar)?$/,
  /^mal\s*hizmet\s*toplam/,
  /^nakit$/,
  /^kredi(\s*karti)?$/,
  /^kart\s*ile\s*odeme/,
  /^para\s*ustu/,
  /^banka/,
  /^contactless/,
  /^temassiz/,
  /^pos(\s*islem)?$/,
  /^fis\s*no/,
  /^z\s*no/,
  /^belge\s*no/,
  /^islem\s*no/,
  /^merci/,
  /^tesekkur/,
  /^kasiyer/,
  /^satis\s*eleman/,
];

const DISCOUNT_LABEL_PATTERNS: RegExp[] = [
  /^money\s*indirim/,
  /^indirim$/,
  /^sepet\s*indirim/,
  /^market\s*kart/,
  /^kart\s*indirim/,
  /^promosyon/,
  /^kampanya/,
  /^puan\s*kullan/,
];

export function normalizeLabel(raw: string): string {
  return foldTr(raw);
}

export function isBarcodeLikeName(rawName: string): boolean {
  const compact = rawName.replace(/[\s-]/g, '');
  if (/^\d{8,14}$/.test(compact)) return true;
  const digits = (compact.match(/\d/g) ?? []).length;
  const letters = (compact.match(/[A-Za-zÇĞİÖŞÜçğıöşü]/g) ?? []).length;
  return digits >= 8 && letters === 0;
}

export function isNoiseProductLine(rawName: string): boolean {
  const label = normalizeLabel(rawName);
  if (!label) return true;
  if (isBarcodeLikeName(label)) return true;

  for (const re of NOISE_PATTERNS) {
    if (re.test(label)) return true;
  }

  if (/^(ara\s*)?toplam\b/.test(label)) return true;
  if (/^kdv\b/.test(label)) return true;

  return false;
}

export function isDiscountLabelLine(rawName: string): boolean {
  const label = normalizeLabel(rawName);
  for (const re of DISCOUNT_LABEL_PATTERNS) {
    if (re.test(label)) return true;
  }
  return false;
}
