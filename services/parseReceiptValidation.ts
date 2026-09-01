import type { ParsedReceipt, ParsedReceiptItem, ReceiptAdjustment, ParsedReceiptWarning } from '@/types';

export class ReceiptParseError extends Error {
  constructor(
    message: string,
    readonly reason:
      | 'network'
      | 'timeout'
      | 'http'
      | 'invalid_json'
      | 'invalid_shape'
      | 'config' = 'network',
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'ReceiptParseError';
  }
}

/** Turkish / mixed decimal → finite number. */
function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return null;
  let s = value.trim().replace(/[₺TL\s]/gi, '');
  if (!s) return null;
  let negative = false;
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDate(value: unknown): string | null {
  const raw = asNullableString(value);
  if (!raw) return null;
  const iso = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const tr = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (tr) {
    const day = Number(tr[1]);
    const month = Number(tr[2]);
    const year = Number(tr[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}

function validateItem(raw: unknown, index: number): ParsedReceiptItem {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ReceiptParseError(
      `Ürün satırı #${index + 1} geçersiz.`,
      'invalid_shape',
    );
  }

  const row = raw as Record<string, unknown>;
  const rawName = asNullableString(row.rawName) ?? asNullableString(row.name);
  if (!rawName) {
    throw new ReceiptParseError(
      `Ürün satırı #${index + 1} adı eksik.`,
      'invalid_shape',
    );
  }

  const totalPrice = asFiniteNumber(row.totalPrice);
  if (totalPrice == null) {
    throw new ReceiptParseError(
      `Ürün satırı #${index + 1} toplam fiyatı geçersiz.`,
      'invalid_shape',
    );
  }

  const quantityRaw = asFiniteNumber(row.quantity);
  const quantity = quantityRaw != null && quantityRaw > 0 ? quantityRaw : 1;

  const unitPrice = asFiniteNumber(row.unitPrice);
  const discountAmount = asFiniteNumber(row.discountAmount);
  const weight = asFiniteNumber(row.weight);
  const unit = asNullableString(row.unit);
  const normalizedName = asNullableString(row.normalizedName);

  const item: ParsedReceiptItem = {
    rawName,
    quantity,
    totalPrice,
  };

  if (unitPrice != null && unitPrice >= 0) item.unitPrice = unitPrice;
  if (normalizedName) item.normalizedName = normalizedName;
  else item.normalizedName = null;
  if (discountAmount != null && discountAmount > 0) item.discountAmount = discountAmount;
  if (weight != null && weight > 0) item.weight = weight;
  if (unit) item.unit = unit;

  return item;
}

function validateAdjustment(raw: unknown): ReceiptAdjustment | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const kindRaw = asNullableString(row.kind);
  const kind =
    kindRaw === 'basket_discount' ||
    kindRaw === 'loyalty_discount' ||
    kindRaw === 'other'
      ? kindRaw
      : 'other';
  const amount = asFiniteNumber(row.amount);
  if (amount == null || amount === 0) return null;
  return {
    kind,
    label: asNullableString(row.label),
    amount,
  };
}

/**
 * Validates unknown API JSON into ParsedReceipt.
 * Server already ran deterministic cleaning; this is a defensive client pass.
 */
export function validateParsedReceipt(payload: unknown): ParsedReceipt {
  if (payload == null || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ReceiptParseError('Sunucu yanıtı beklenen formatta değil.', 'invalid_shape');
  }

  const body = payload as Record<string, unknown>;
  if (!Array.isArray(body.items)) {
    throw new ReceiptParseError('Sunucu yanıtında ürün listesi yok.', 'invalid_shape');
  }

  const items = body.items.map((item, index) => validateItem(item, index));
  const total = asFiniteNumber(body.total);

  const adjustments = Array.isArray(body.adjustments)
    ? body.adjustments
        .map(validateAdjustment)
        .filter((a): a is ReceiptAdjustment => a != null)
    : undefined;

  const validationWarnings = Array.isArray(body.validationWarnings)
    ? (body.validationWarnings.filter(
        (w): w is ParsedReceiptWarning => typeof w === 'string',
      ) as ParsedReceiptWarning[])
    : undefined;

  const result: ParsedReceipt = {
    merchant: asNullableString(body.merchant),
    date: normalizeDate(body.date),
    receiptNumber: asNullableString(body.receiptNumber),
    total: total != null ? total : null,
    items,
  };

  if (adjustments && adjustments.length > 0) result.adjustments = adjustments;
  if (validationWarnings && validationWarnings.length > 0) {
    result.validationWarnings = validationWarnings;
  }

  return result;
}
