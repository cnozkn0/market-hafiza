const TR_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  Ç: 'c',
  Ğ: 'g',
  Ö: 'o',
  Ş: 's',
  Ü: 'u',
};

/**
 * Fold Turkish letters, lowercase, strip punctuation, collapse whitespace.
 */
export function foldTurkish(raw: string): string {
  let value = raw.trim().toLocaleLowerCase('tr-TR');
  value = value
    .split('')
    .map((ch) => TR_CHAR_MAP[ch] ?? ch)
    .join('');
  return value
    .replace(/[''`´]/g, '')
    .replace(/[^a-z0-9\s.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic product-name normalization for matching keys.
 * Canonicalizes common size unit spellings (lt/litre → l, gr → g, etc.).
 */
export function normalizeProductName(raw: string): string {
  let value = foldTurkish(raw);

  // Decimal comma in sizes: 0,5l → 0.5l
  value = value.replace(/(\d),(\d)/g, '$1.$2');

  // Unit synonyms → canonical short forms (attached or spaced)
  value = value
    .replace(/\b(\d+(?:\.\d+)?)\s*(litre|liter|ltr|lt)\b/g, '$1l')
    .replace(/\b(\d+(?:\.\d+)?)\s*l\b/g, '$1l')
    .replace(/\b(\d+(?:\.\d+)?)\s*(millilitre|milliliter|ml)\b/g, '$1ml')
    .replace(/\b(\d+(?:\.\d+)?)\s*(kilogram|kilo|kg)\b/g, '$1kg')
    .replace(/\b(\d+(?:\.\d+)?)\s*(gram|gr|g)\b/g, '$1g')
    .replace(/\b(\d+(?:\.\d+)?)\s*(adet|ad)\b/g, '$1adet');

  // Glue "1 l" leftovers already handled; collapse spaces again
  value = value.replace(/\s+/g, ' ').trim();

  return value;
}

export function toDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'İsimsiz ürün';

  return cleaned
    .toLocaleLowerCase('tr-TR')
    .split(' ')
    .map((word) => {
      if (!word) return word;
      return word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
    })
    .join(' ');
}
