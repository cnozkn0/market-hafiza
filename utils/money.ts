/** Convert TL float to kuruş integer. Avoid floating point drift. */
export function toCents(amountTl: number): number {
  return Math.round(amountTl * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/** Display formatter — e.g. ₺44,90 */
export function formatMoney(cents: number, options?: { withSymbol?: boolean }): string {
  const withSymbol = options?.withSymbol ?? true;
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(safeCents));

  return withSymbol ? `₺${formatted}` : `${formatted} TL`;
}

/**
 * Input-only formatter (no currency symbol/suffix).
 * 4490 -> "44,90"
 * 128460 -> "1.284,60"
 */
export function formatMoneyInput(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(safeCents));
}

/**
 * Parse user money text to kuruş.
 * Accepts: 44,90 | 44.90 | 1.284,60 | 1284,60 | 0,99
 * Returns null for empty / invalid / negative / NaN.
 */
export function parseMoneyInput(value: string): number | null {
  const cleaned = value
    .replace(/\s/g, '')
    .replace(/₺/g, '')
    .replace(/TL/gi, '')
    .trim();

  if (!cleaned) return null;
  if (cleaned.includes('-')) return null;

  // Accept both "44,90" and "44.90" and "1.284,60"
  let normalized = cleaned;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  // Disallow anything except digits and one decimal point after normalize
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed < 0) return null;

  return toCents(parsed);
}

/** quantity × unitPriceCents → line total in kuruş (rounded). */
export function lineTotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (!Number.isFinite(unitPriceCents) || unitPriceCents < 0) return 0;
  return Math.round(quantity * unitPriceCents);
}

/** Derive unit price in kuruş from line total / quantity. */
export function unitFromLineTotal(quantity: number, totalPriceCents: number): number {
  if (!Number.isFinite(totalPriceCents) || totalPriceCents < 0) return 0;
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return Math.round(totalPriceCents);
  }
  return Math.round(totalPriceCents / quantity);
}

/** Parse quantity text (supports 2 | 0,725 | 0.725). */
export function parseQuantityInput(value: string): number | null {
  const cleaned = value.replace(/\s/g, '').trim();
  if (!cleaned) return null;
  if (cleaned.includes('-')) return null;

  let normalized = cleaned;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

/** Format quantity for inputs: 2 -> "2", 0.725 -> "0,725" */
export function formatQuantityInput(quantity: number): string {
  if (!Number.isFinite(quantity) || quantity <= 0) return '';
  const trimmed = Number(quantity.toFixed(3));
  return String(trimmed).replace('.', ',');
}

/** Split cents as evenly as possible; remainder goes to earlier people. */
export function splitCentsEvenly(totalCents: number, parts: number): number[] {
  if (parts <= 0) return [];
  if (totalCents < 0) throw new Error('totalCents must be non-negative');

  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
