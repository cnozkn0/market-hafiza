/** Convert TL float to kuruş integer. Avoid floating point drift. */
export function toCents(amountTl: number): number {
  return Math.round(amountTl * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function formatMoney(cents: number, options?: { withSymbol?: boolean }): string {
  const withSymbol = options?.withSymbol ?? true;
  const formatted = new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(cents));

  return withSymbol ? `₺${formatted}` : `${formatted} TL`;
}

export function parseMoneyInput(value: string): number | null {
  const cleaned = value
    .replace(/\s/g, '')
    .replace('₺', '')
    .replace('TL', '')
    .replace('tl', '')
    .trim();

  if (!cleaned) return null;

  // Accept both "44,90" and "44.90" and "1.284,60"
  let normalized = cleaned;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  const parsed = Number(normalized);
  if (Number.isNaN(parsed)) return null;
  return toCents(parsed);
}

/** Split cents as evenly as possible; remainder goes to earlier people. */
export function splitCentsEvenly(totalCents: number, parts: number): number[] {
  if (parts <= 0) return [];
  if (totalCents < 0) throw new Error('totalCents must be non-negative');

  const base = Math.floor(totalCents / parts);
  const remainder = totalCents % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}
