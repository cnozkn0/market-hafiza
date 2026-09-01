/**
 * Parse Turkish / mixed money and quantity strings into finite numbers.
 * "44,90" → 44.9 | "1.234,56" → 1234.56 | "0.725" → 0.725
 */
export function parseTurkishNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== 'string') return null;

  let s = value.trim();
  if (!s) return null;

  // Strip currency / noise noise
  s = s.replace(/[₺TL\s]/gi, '').replace(/%/g, '');

  // Parenthesized negative: (10,00)
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  if (s.startsWith('+')) s = s.slice(1);

  if (!s) return null;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // Assume . thousands, , decimal (TR): 1.234,56
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // Rare: 1,234.56
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    s = s.replace(',', '.');
  }

  if (!/^\d+(\.\d+)?$/.test(s)) return null;

  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

/** Round to kuruş for stable money compares. */
export function toKurus(value: number): number {
  return Math.round(value * 100);
}
