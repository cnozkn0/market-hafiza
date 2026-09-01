import { normalizeProductName } from '@/utils/normalize';

export type SizeUnit = 'ml' | 'l' | 'g' | 'kg' | 'adet' | string;

export type ParsedProductAttributes = {
  /** Fully normalized raw string (unit-canonicalized). */
  normalizedName: string;
  brand: string | null;
  /** Remaining tokens after brand/size/variant extraction, joined. */
  baseName: string | null;
  sizeValue: number | null;
  sizeUnit: SizeUnit | null;
  /** Canonical size in base units (ml or g) for comparison; null if unknown. */
  sizeCanonical: number | null;
  sizeKind: 'volume' | 'mass' | 'count' | null;
  variant: string | null;
  barcode: string | null;
};

/** Known retail brands (folded). Longer multi-word brands first. */
const KNOWN_BRANDS: string[] = [
  'coca cola',
  'cocacola',
  'dr oetker',
  'mehmet efendi',
  'sek sut',
  'icim',
  'sutas',
  'ulker',
  'eti',
  'pano',
  'torku',
  'filiz',
  'yayla',
  'migros',
  'carrefour',
  'uno',
  'tat',
  'superfresh',
  'penguen',
  'calve',
  'knorr',
  'nestle',
  'danone',
  'activia',
  'algida',
  'lipton',
  'caykur',
  'dogus',
  'jacobs',
  'nescafe',
  'pepsi',
  'fanta',
  'sprite',
  'schweppes',
].sort((a, b) => b.length - a.length);

/** Variant tokens that distinguish products (must not merge across). */
const VARIANT_TOKENS = new Set([
  'zero',
  'light',
  'lite',
  'diet',
  'diyet',
  'sekersiz',
  'yagli',
  'yarim',
  'yagsiz',
  'tam',
  'organik',
  'glutensiz',
  'probiyotik',
  'laktozsuz',
]);

const SIZE_RE =
  /\b(\d+(?:\.\d+)?)(ml|l|kg|g|adet)\b/g;

function extractBarcode(normalized: string): string | null {
  const tokens = normalized.split(' ');
  for (const t of tokens) {
    if (/^\d{8,14}$/.test(t)) return t;
  }
  return null;
}

function extractBrand(normalized: string): { brand: string | null; rest: string } {
  for (const brand of KNOWN_BRANDS) {
    if (normalized === brand || normalized.startsWith(`${brand} `)) {
      const rest = normalized.slice(brand.length).trim();
      // Normalize cocacola → coca cola for storage consistency
      const canonicalBrand = brand === 'cocacola' ? 'coca cola' : brand;
      return { brand: canonicalBrand, rest };
    }
  }
  return { brand: null, rest: normalized };
}

function extractSize(text: string): {
  sizeValue: number | null;
  sizeUnit: SizeUnit | null;
  sizeCanonical: number | null;
  sizeKind: 'volume' | 'mass' | 'count' | null;
  rest: string;
} {
  SIZE_RE.lastIndex = 0;
  const match = SIZE_RE.exec(text);
  if (!match) {
    return {
      sizeValue: null,
      sizeUnit: null,
      sizeCanonical: null,
      sizeKind: null,
      rest: text,
    };
  }

  const sizeValue = Number(match[1]);
  const sizeUnit = match[2] as SizeUnit;
  const rest = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`
    .replace(/\s+/g, ' ')
    .trim();

  let sizeCanonical: number | null = null;
  let sizeKind: 'volume' | 'mass' | 'count' | null = null;

  if (sizeUnit === 'ml') {
    sizeCanonical = sizeValue;
    sizeKind = 'volume';
  } else if (sizeUnit === 'l') {
    sizeCanonical = sizeValue * 1000;
    sizeKind = 'volume';
  } else if (sizeUnit === 'g') {
    sizeCanonical = sizeValue;
    sizeKind = 'mass';
  } else if (sizeUnit === 'kg') {
    sizeCanonical = sizeValue * 1000;
    sizeKind = 'mass';
  } else if (sizeUnit === 'adet') {
    sizeCanonical = sizeValue;
    sizeKind = 'count';
  }

  return { sizeValue, sizeUnit, sizeCanonical, sizeKind, rest };
}

function extractVariant(tokens: string[]): { variant: string | null; rest: string[] } {
  const found: string[] = [];
  const rest: string[] = [];
  for (const t of tokens) {
    if (VARIANT_TOKENS.has(t)) {
      found.push(t);
    } else {
      rest.push(t);
    }
  }
  // Keep compound dairy fat variants together when present
  const variant = found.length > 0 ? found.sort().join(' ') : null;
  return { variant, rest };
}

/**
 * Parse structured product attributes from a raw receipt line.
 * Conservative: unknown brands stay null; do not invent size/variant.
 */
export function parseProductAttributes(rawName: string): ParsedProductAttributes {
  const normalizedName = normalizeProductName(rawName);
  const barcode = extractBarcode(normalizedName);

  let working = normalizedName;
  if (barcode) {
    working = working
      .split(' ')
      .filter((t) => t !== barcode)
      .join(' ')
      .trim();
  }

  const { brand, rest: afterBrand } = extractBrand(working);
  const {
    sizeValue,
    sizeUnit,
    sizeCanonical,
    sizeKind,
    rest: afterSize,
  } = extractSize(afterBrand);

  const tokens = afterSize.split(' ').filter(Boolean);
  const { variant, rest: baseTokens } = extractVariant(tokens);
  const baseName = baseTokens.length > 0 ? baseTokens.join(' ') : null;

  return {
    normalizedName,
    brand,
    baseName,
    sizeValue,
    sizeUnit,
    sizeCanonical,
    sizeKind,
    variant,
    barcode,
  };
}

/**
 * Structured exact-match key. Divergent size/variant/brand → different keys.
 * Brand + size is enough for branded goods with empty base (e.g. Coca Cola).
 */
export function structuredMatchKey(attrs: ParsedProductAttributes): string | null {
  const brand = attrs.brand ?? '';
  const base = attrs.baseName ?? '';
  const size =
    attrs.sizeCanonical != null && attrs.sizeKind
      ? `${attrs.sizeKind}:${attrs.sizeCanonical}`
      : '';
  const variant = attrs.variant ?? '';

  const hasBrand = Boolean(brand);
  const hasBase = Boolean(base);
  const hasSize = Boolean(size);

  // Too weak: no brand and no size, or nothing identifying
  if (!hasBrand && !hasBase) return null;
  if (!hasBrand && !hasSize) return null;
  if (hasBrand && !hasBase && !hasSize && !variant) return null;

  return `${brand}|${base}|${size}|${variant}`;
}

/** True when sizes conflict (both known, different). */
export function sizesConflict(
  a: ParsedProductAttributes,
  b: ParsedProductAttributes,
): boolean {
  if (a.sizeCanonical == null || b.sizeCanonical == null) return false;
  if (a.sizeKind != null && b.sizeKind != null && a.sizeKind !== b.sizeKind) {
    return true;
  }
  return Math.abs(a.sizeCanonical - b.sizeCanonical) > 0.5;
}

/** True when variants conflict (including present vs missing). */
export function variantsConflict(
  a: ParsedProductAttributes,
  b: ParsedProductAttributes,
): boolean {
  return (a.variant ?? '') !== (b.variant ?? '');
}

/** True when brands conflict (both known, different). */
export function brandsConflict(
  a: ParsedProductAttributes,
  b: ParsedProductAttributes,
): boolean {
  if (!a.brand || !b.brand) return false;
  return a.brand !== b.brand;
}
