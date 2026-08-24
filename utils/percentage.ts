export function calcChangePercent(
  newPriceCents: number,
  oldPriceCents: number | null | undefined,
): number | null {
  if (oldPriceCents == null || oldPriceCents === 0) return null;
  return ((newPriceCents - oldPriceCents) / oldPriceCents) * 100;
}

export function formatChangePercent(percent: number | null): string | null {
  if (percent == null || Number.isNaN(percent)) return null;
  const rounded = Math.round(percent * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  const text = Number.isInteger(rounded)
    ? `${sign}${rounded}`
    : `${sign}${rounded.toFixed(1).replace('.', ',')}`;
  return `%${text.replace('%', '')}`.replace('%%', '%');
}

/** Returns e.g. "+%12,5" or "↓ %5" friendly label without arrow. */
export function formatSignedPercent(percent: number | null): string | null {
  if (percent == null || Number.isNaN(percent)) return null;
  const rounded = Math.round(percent * 10) / 10;
  const abs = Math.abs(rounded);
  const body = Number.isInteger(abs)
    ? String(abs)
    : abs.toFixed(1).replace('.', ',');
  if (rounded > 0) return `+%${body}`;
  if (rounded < 0) return `-%${body}`;
  return `%0`;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round(sum / values.length);
}
