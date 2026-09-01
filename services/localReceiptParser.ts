import type { OcrResult } from '@/modules/market-receipt-ocr';
import { fromCents, lineTotalCents, parseMoneyInput, toCents } from '@/utils/money';
import type {
  ParsedReceipt,
  ParsedReceiptItem,
  ParsedReceiptWarning,
  ReceiptAdjustment,
} from '@/types';
import {
  LOCAL_PARSER_CONFIG,
  MERCHANT_ALIASES,
  RECEIPT_NOISE_LABELS,
} from '@/constants/receiptNoise';

export type LocalParseDebug = {
  ocrLineCount: number;
  averageConfidence: number | null;
  durationMs?: number;
};

function fold(text: string): string {
  return text
    .toLocaleUpperCase('tr-TR')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/İ/g, 'I')
    .replace(/I/g, 'I')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNoiseLine(text: string): boolean {
  const f = fold(text);
  if (!f) return true;
  for (const label of RECEIPT_NOISE_LABELS) {
    const lf = fold(label);
    if (f === lf || f.startsWith(`${lf} `) || f.startsWith(`${lf}:`)) return true;
  }
  // Bare tax / payment percent lines
  if (/^KDV\b/.test(f)) return true;
  if (/^%\s*\d+/.test(f)) return true;
  return false;
}

function isLikelyTotalLine(text: string): boolean {
  const f = fold(text);
  return (
    /^(GENEL\s+)?TOPLAM\b/.test(f) ||
    /^ODENECEK\b/.test(f) ||
    /^TOPLAM\s*TUTAR\b/.test(f)
  );
}

function extractTrailingMoneyCents(text: string): { cents: number; rest: string } | null {
  // Match trailing money: 44,90 | 1.284,60 | 44.90 | -10,00
  const m = text.match(/(-?\d{1,3}(?:[.\s]\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})\s*$/);
  if (!m || m.index == null) return null;
  const cents = parseMoneyInput(m[1].replace(/\s/g, ''));
  // parseMoneyInput rejects negatives — handle discount separately
  if (cents == null) {
    const neg = m[1].trim().startsWith('-');
    const abs = parseMoneyInput(m[1].replace(/^-/, ''));
    if (abs == null) return null;
    return {
      cents: neg ? -abs : abs,
      rest: text.slice(0, m.index).trim(),
    };
  }
  return { cents, rest: text.slice(0, m.index).trim() };
}

function parseQtyUnitPrice(
  text: string,
): { quantity: number; unitPriceCents: number; unit: string | null; weight: number | null } | null {
  // 0,725 KG X 79,90  |  2 X 44,90  |  2X44,90  |  2 * 44,90
  const kg = text.match(
    /(\d+(?:[.,]\d+)?)\s*(KG|KİLO|KILO|GR|G)\s*[xX×*]\s*(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})/i,
  );
  if (kg) {
    const qtyRaw = kg[1].replace(',', '.');
    const quantity = Number(qtyRaw);
    const unitToken = kg[2].toLocaleUpperCase('tr-TR');
    const unit = unitToken.startsWith('K') ? 'kg' : 'g';
    const unitPriceCents = parseMoneyInput(kg[3]);
    if (!Number.isFinite(quantity) || quantity <= 0 || unitPriceCents == null) return null;
    return {
      quantity,
      unitPriceCents,
      unit,
      weight: quantity,
    };
  }

  const multi = text.match(
    /(\d+(?:[.,]\d+)?)\s*[xX×*]\s*(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})/,
  );
  if (multi) {
    const quantity = Number(multi[1].replace(',', '.'));
    const unitPriceCents = parseMoneyInput(multi[2]);
    if (!Number.isFinite(quantity) || quantity <= 0 || unitPriceCents == null) return null;
    return { quantity, unitPriceCents, unit: null, weight: null };
  }

  return null;
}

function parseDateFromText(text: string): string | null {
  // 27.08.2026 | 27/08/2026 | 2026-08-27
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const tr = text.match(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/);
  if (tr) {
    const d = Number(tr[1]);
    const m = Number(tr[2]);
    const y = Number(tr[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return null;
}

function normalizeMerchant(raw: string | null): { merchant: string | null; rawMerchant: string | null } {
  if (!raw) return { merchant: null, rawMerchant: null };
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return { merchant: null, rawMerchant: null };
  const folded = fold(cleaned)
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

  for (const alias of MERCHANT_ALIASES) {
    if (alias.match.test(folded)) {
      return { merchant: alias.display, rawMerchant: cleaned };
    }
  }

  // Title-case first few tokens if looks like a store header
  const display = cleaned
    .split(' ')
    .slice(0, 4)
    .map((w) => w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR'))
    .join(' ');
  return { merchant: display || cleaned, rawMerchant: cleaned };
}

function findMerchant(lines: string[]): string | null {
  for (let i = 0; i < Math.min(8, lines.length); i += 1) {
    const line = lines[i]?.trim();
    if (!line || isNoiseLine(line)) continue;
    if (extractTrailingMoneyCents(line) && parseQtyUnitPrice(line) == null) {
      // price-only early line — skip
      if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(line.replace(/\d/g, ''))) continue;
    }
    const folded = fold(line);
    if (/A\.?\s*S\.?|LIMITED|LTD|TICARET|TİCARET|GIDA|MARKET/.test(folded) || MERCHANT_ALIASES.some((a) => a.match.test(folded.toLocaleLowerCase('tr-TR').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')))) {
      return line;
    }
    // First substantial alphabetic header
    if (/[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(line) && !isLikelyTotalLine(line)) {
      return line;
    }
  }
  return null;
}

function isDiscountLabel(text: string): boolean {
  const f = fold(text);
  return (
    /\bINDIRIM\b/.test(f) ||
    /\bİNDİRİM\b/.test(f) ||
    /\bMONEY\b/.test(f) ||
    /\bKAMPANYA\b/.test(f) ||
    /\bPROMO\b/.test(f) ||
    /\bSEPET\b/.test(f)
  );
}

/**
 * Parse Apple Vision (or any) OCR lines into ParsedReceipt.
 * Image-free — fixtures can drive unit tests.
 */
export function parseOcrToReceipt(ocr: OcrResult): ParsedReceipt & {
  rawMerchant?: string | null;
  _debug?: LocalParseDebug;
} {
  const warnings: ParsedReceiptWarning[] = [];
  const lines = ocr.lines.map((l) => l.text.trim()).filter(Boolean);
  const confidences = ocr.lines.map((l) => l.confidence).filter((c) => Number.isFinite(c));
  const averageConfidence =
    confidences.length > 0
      ? confidences.reduce((a, b) => a + b, 0) / confidences.length
      : null;

  if (
    averageConfidence != null &&
    averageConfidence < LOCAL_PARSER_CONFIG.lowConfidenceThreshold
  ) {
    warnings.push('LOW_OCR_CONFIDENCE');
  }

  let date: string | null = null;
  for (const line of lines) {
    const d = parseDateFromText(line);
    if (d) {
      date = d;
      break;
    }
  }
  if (!date) warnings.push('DATE_NOT_FOUND');

  const rawMerchantLine = findMerchant(lines);
  const { merchant, rawMerchant } = normalizeMerchant(rawMerchantLine);

  let totalCents: number | null = null;
  for (const line of lines) {
    if (!isLikelyTotalLine(line)) continue;
    const money = extractTrailingMoneyCents(line);
    if (money && money.cents > 0) {
      totalCents = money.cents;
    }
  }
  if (totalCents == null) {
    // Sometimes TOPLAM is on its own line and amount on the next
    for (let i = 0; i < lines.length; i += 1) {
      if (!isLikelyTotalLine(lines[i])) continue;
      const money = extractTrailingMoneyCents(lines[i]);
      if (money && money.cents > 0) {
        totalCents = money.cents;
        break;
      }
      const next = lines[i + 1];
      if (next) {
        const n = extractTrailingMoneyCents(next);
        if (n && n.cents > 0 && !n.rest) {
          totalCents = n.cents;
          break;
        }
      }
    }
  }
  if (totalCents == null) warnings.push('TOTAL_NOT_FOUND');

  const items: ParsedReceiptItem[] = [];
  const adjustments: ReceiptAdjustment[] = [];
  let noiseRemoved = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (isLikelyTotalLine(line)) continue;
    if (isNoiseLine(line) && !isDiscountLabel(line)) {
      noiseRemoved = true;
      continue;
    }

    // Receipt-level discount (not tied to a product name with qty)
    if (isDiscountLabel(line)) {
      const money = extractTrailingMoneyCents(line);
      if (money && money.cents !== 0) {
        const amountTl = fromCents(-Math.abs(money.cents));
        adjustments.push({
          kind: /MONEY|KART|BONUS/.test(fold(line))
            ? 'loyalty_discount'
            : 'basket_discount',
          label: line.slice(0, 48),
          amount: amountTl,
        });
      }
      continue;
    }

    const qtyPrice = parseQtyUnitPrice(line);
    const trailing = extractTrailingMoneyCents(line);

    if (qtyPrice && trailing) {
      let totalPriceCents =
        trailing.cents > 0
          ? trailing.cents
          : lineTotalCents(qtyPrice.quantity, qtyPrice.unitPriceCents);
      let discountAmount: number | null = null;
      const next = lines[i + 1];
      if (next && isDiscountLabel(next)) {
        const dm = extractTrailingMoneyCents(next);
        if (dm && dm.cents !== 0) {
          discountAmount = fromCents(Math.abs(dm.cents));
          totalPriceCents = Math.max(0, totalPriceCents - Math.abs(dm.cents));
          i += 1;
        }
      }
      const name =
        trailing.rest
          .replace(
            /(\d+(?:[.,]\d+)?)\s*(KG|KİLO|KILO|GR|G)?\s*[xX×*]\s*(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})/i,
            '',
          )
          .trim() || trailing.rest;
      if (name && /[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(name)) {
        items.push({
          rawName: name,
          quantity: qtyPrice.quantity,
          unitPrice: fromCents(qtyPrice.unitPriceCents),
          totalPrice: fromCents(totalPriceCents),
          unit: qtyPrice.unit,
          weight: qtyPrice.weight,
          discountAmount,
          normalizedName: null,
        });
      }
      continue;
    }

    // Product name + price on same line
    if (trailing && trailing.cents > 0 && trailing.rest) {
      const rest = trailing.rest;
      if (isNoiseLine(rest)) {
        noiseRemoved = true;
        continue;
      }
      // Skip if rest is only a qty pattern leftover
      const qp = parseQtyUnitPrice(rest);
      let quantity = 1;
      let unitPrice: number | null = fromCents(trailing.cents);
      let unit: string | null = null;
      let weight: number | null = null;
      let rawName = rest;

      if (qp) {
        quantity = qp.quantity;
        unitPrice = fromCents(qp.unitPriceCents);
        unit = qp.unit;
        weight = qp.weight;
        rawName = rest
          .replace(
            /(\d+(?:[.,]\d+)?)\s*(KG|KİLO|KILO|GR|G)?\s*[xX×*]\s*(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})/i,
            '',
          )
          .trim();
      }

      // Look ahead for item-level discount on next line
      let discountAmount: number | null = null;
      let totalPriceCents = trailing.cents;
      const next = lines[i + 1];
      if (next && isDiscountLabel(next)) {
        const dm = extractTrailingMoneyCents(next);
        if (dm && dm.cents !== 0) {
          discountAmount = fromCents(Math.abs(dm.cents));
          totalPriceCents = Math.max(0, trailing.cents - Math.abs(dm.cents));
          i += 1; // consume discount line
        }
      }

      if (rawName && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(rawName)) {
        items.push({
          rawName,
          quantity,
          unitPrice,
          totalPrice: fromCents(totalPriceCents),
          unit,
          weight,
          discountAmount,
          normalizedName: null,
        });
      }
      continue;
    }

    // Qty pattern on its own line, price on next
    if (qtyPrice) {
      const next = lines[i + 1];
      const nextMoney = next ? extractTrailingMoneyCents(next) : null;
      if (nextMoney && nextMoney.cents > 0) {
        const name = nextMoney.rest || line;
        items.push({
          rawName: name.replace(
            /(\d+(?:[.,]\d+)?)\s*(KG|KİLO|KILO|GR|G)?\s*[xX×*]\s*(-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2})/i,
            '',
          ).trim() || name,
          quantity: qtyPrice.quantity,
          unitPrice: fromCents(qtyPrice.unitPriceCents),
          totalPrice: fromCents(nextMoney.cents),
          unit: qtyPrice.unit,
          weight: qtyPrice.weight,
          discountAmount: null,
          normalizedName: null,
        });
        i += 1;
      }
    }
  }

  if (noiseRemoved) warnings.push('NOISE_LINES_REMOVED');

  if (items.length === 0) {
    warnings.push('EMPTY_ITEMS');
  }

  if (totalCents != null && items.length > 0) {
    const itemsSum = items.reduce((s, it) => s + toCents(it.totalPrice), 0);
    const adjSum = adjustments.reduce((s, a) => s + toCents(a.amount), 0);
    const expected = itemsSum + adjSum;
    if (
      Math.abs(expected - totalCents) > LOCAL_PARSER_CONFIG.totalToleranceCents
    ) {
      warnings.push('ITEM_TOTAL_MISMATCH');
    }
  }

  return {
    merchant,
    rawMerchant,
    date,
    receiptNumber: null,
    total: totalCents != null ? fromCents(totalCents) : null,
    items,
    adjustments: adjustments.length > 0 ? adjustments : [],
    validationWarnings: warnings,
    _debug: {
      ocrLineCount: ocr.lines.length,
      averageConfidence,
      durationMs: ocr.durationMs,
    },
  };
}

export class LocalReceiptParser {
  parse(ocr: OcrResult): ParsedReceipt {
    const { _debug: _d, rawMerchant: _r, ...parsed } = parseOcrToReceipt(ocr);
    return parsed;
  }
}

export const localReceiptParser = new LocalReceiptParser();
