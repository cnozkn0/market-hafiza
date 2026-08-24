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
 * Conservative product name normalization for matching.
 * Prefer keeping products separate over false merges.
 */
export function normalizeProductName(raw: string): string {
  let value = raw.trim().toLocaleLowerCase('tr-TR');

  value = value
    .split('')
    .map((ch) => TR_CHAR_MAP[ch] ?? ch)
    .join('');

  value = value
    .replace(/[''`´]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return value;
}

export function toDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'İsimsiz ürün';

  // Title-case Turkish-ish display without being overly aggressive
  return cleaned
    .toLocaleLowerCase('tr-TR')
    .split(' ')
    .map((word) => {
      if (!word) return word;
      return word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
    })
    .join(' ');
}
