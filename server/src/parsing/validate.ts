import { parseTurkishNumber, toKurus } from './numbers.js';
import { isDiscountLabelLine, isNoiseProductLine } from './noise.js';
import {
  parsedReceiptSchema,
  type ParsedReceiptResponse,
  type ParsedReceiptWarning,
  type ReceiptAdjustment,
} from './schema.js';

export class ParseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ParseValidationError';
  }
}

const TOTAL_TOLERANCE_KURUS = 2; // ±0.02 TL

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function coerceNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return parseTurkishNumber(value);
}

function coerceNullableString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

/** Accept YYYY-MM-DD, or strip datetime / TR date forms when unambiguous. */
export function normalizeReceiptDate(value: unknown): {
  date: string | null;
  suspect: boolean;
} {
  if (value == null) return { date: null, suspect: false };
  if (typeof value !== 'string') return { date: null, suspect: true };

  const raw = value.trim();
  if (!raw) return { date: null, suspect: false };

  // ISO datetime → date only
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
  if (iso) {
    return { date: iso[1], suspect: false };
  }

  if (DATE_RE.test(raw)) {
    const [, y, m, d] = raw.match(DATE_RE)!;
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) {
      return { date: null, suspect: true };
    }
    return { date: raw, suspect: false };
  }

  // TR: 27.08.2026 or 27/08/2026
  const tr = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (tr) {
    const day = Number(tr[1]);
    const month = Number(tr[2]);
    const year = Number(tr[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) {
      return { date: null, suspect: true };
    }
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { date, suspect: false };
  }

  return { date: null, suspect: true };
}

function inferUnit(rawName: string, unit: string | null, quantity: number): string | null {
  if (unit) return unit.trim().toLowerCase() || null;
  const name = rawName.toLocaleLowerCase('tr-TR');
  if (/\bkg\b/.test(name) || name.includes('kilogram')) return 'kg';
  if (/\bgr?\b/.test(name) && quantity < 10 && !Number.isInteger(quantity)) return 'g';
  if (/\blt\b/.test(name) || name.includes('litre') || name.includes('liter')) return 'lt';
  return null;
}

function preprocessPayload(payload: unknown): unknown {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) {
    return payload;
  }

  const body = payload as Record<string, unknown>;
  const itemsIn = Array.isArray(body.items) ? body.items : [];

  const items = itemsIn.map((row) => {
    if (row == null || typeof row !== 'object' || Array.isArray(row)) return row;
    const r = row as Record<string, unknown>;
    return {
      ...r,
      quantity: coerceNumber(r.quantity) ?? r.quantity,
      unitPrice: r.unitPrice == null ? null : coerceNumber(r.unitPrice),
      totalPrice: coerceNumber(r.totalPrice) ?? r.totalPrice,
      discountAmount:
        r.discountAmount == null ? null : coerceNumber(r.discountAmount),
      weight: r.weight == null ? null : coerceNumber(r.weight),
    };
  });

  const adjustmentsIn = Array.isArray(body.adjustments) ? body.adjustments : [];
  const adjustments = adjustmentsIn.map((row) => {
    if (row == null || typeof row !== 'object' || Array.isArray(row)) return row;
    const r = row as Record<string, unknown>;
    return {
      ...r,
      amount: coerceNumber(r.amount) ?? r.amount,
    };
  });

  return {
    ...body,
    merchant: body.merchant == null ? null : coerceNullableString(body.merchant),
    receiptNumber:
      body.receiptNumber == null ? null : coerceNullableString(body.receiptNumber),
    total: body.total == null ? null : coerceNumber(body.total),
    items,
    adjustments,
  };
}

/**
 * Validate + deterministically clean AI extraction into ParsedReceipt.
 */
export function validateParsedReceipt(payload: unknown): ParsedReceiptResponse {
  const preprocessed = preprocessPayload(payload);
  const parsed = parsedReceiptSchema.safeParse(preprocessed);
  if (!parsed.success) {
    throw new ParseValidationError('Model response failed schema validation.');
  }

  const warnings: ParsedReceiptWarning[] = [];
  const { date, suspect } = normalizeReceiptDate(parsed.data.date);
  if (suspect) warnings.push('SUSPECT_DATE');

  let noiseRemoved = false;
  const items = [];

  for (const item of parsed.data.items) {
    const rawName = item.rawName.trim();
    if (!rawName) continue;

    if (isNoiseProductLine(rawName)) {
      noiseRemoved = true;
      continue;
    }

    // Discount labels wrongly listed as products → skip (should be item discount or adjustment)
    if (isDiscountLabelLine(rawName) && item.totalPrice <= 0) {
      noiseRemoved = true;
      continue;
    }

    const quantity = item.quantity > 0 ? item.quantity : 1;
    const discountAmount =
      item.discountAmount != null && item.discountAmount > 0
        ? item.discountAmount
        : null;

    // Prefer net line total. If model left gross (qty×unit) + discountAmount, convert.
    let totalPrice = item.totalPrice;
    if (discountAmount != null && item.unitPrice != null) {
      const gross = quantity * item.unitPrice;
      if (Math.abs(toKurus(totalPrice) - toKurus(gross)) <= 1) {
        totalPrice = Number((gross - discountAmount).toFixed(2));
      }
    }

    items.push({
      rawName,
      normalizedName: item.normalizedName ?? null,
      quantity,
      unitPrice: item.unitPrice ?? null,
      totalPrice,
      discountAmount,
      weight: item.weight ?? null,
      unit: inferUnit(rawName, item.unit ?? null, quantity),
    });
  }

  if (noiseRemoved) warnings.push('NOISE_LINES_REMOVED');

  const adjustments: ReceiptAdjustment[] = (parsed.data.adjustments ?? [])
    .map((adj) => ({
      kind: adj.kind,
      label: adj.label?.trim() ? adj.label.trim() : null,
      amount: adj.amount,
    }))
    .filter((adj) => Number.isFinite(adj.amount) && adj.amount !== 0);

  if (items.length === 0) {
    warnings.push('EMPTY_ITEMS');
  }

  const total =
    parsed.data.total != null && Number.isFinite(parsed.data.total)
      ? parsed.data.total
      : null;

  if (total != null && items.length > 0) {
    const itemsSum = items.reduce((s, i) => s + i.totalPrice, 0);
    const adjSum = adjustments.reduce((s, a) => s + a.amount, 0);
    const expected = itemsSum + adjSum;
    if (Math.abs(toKurus(expected) - toKurus(total)) > TOTAL_TOLERANCE_KURUS) {
      warnings.push('ITEM_TOTAL_MISMATCH');
    }
  }

  // Hard fail only when nothing usable — empty items still returned with warning
  // so mobile can fall back to manual review. Route layer may map EMPTY_ITEMS to 422.
  if (items.length === 0) {
    throw new ParseValidationError('No product lines after validation.');
  }

  return {
    merchant: parsed.data.merchant,
    date,
    receiptNumber: parsed.data.receiptNumber ?? null,
    total,
    items,
    adjustments,
    validationWarnings: warnings,
  };
}
