import { z } from 'zod';

/**
 * Canonical ParsedReceipt contract for all vision providers.
 * Keep this file as the single source of truth for shape + JSON Schema.
 */

export const RECEIPT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'merchant',
    'date',
    'receiptNumber',
    'total',
    'items',
    'adjustments',
  ],
  properties: {
    merchant: { type: ['string', 'null'] },
    date: {
      type: ['string', 'null'],
      description: 'Purchase date only as YYYY-MM-DD. Never include time.',
    },
    receiptNumber: { type: ['string', 'null'] },
    total: { type: ['number', 'null'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'rawName',
          'normalizedName',
          'quantity',
          'unitPrice',
          'totalPrice',
          'discountAmount',
          'weight',
          'unit',
        ],
        properties: {
          rawName: { type: 'string' },
          normalizedName: { type: ['string', 'null'] },
          quantity: { type: 'number' },
          unitPrice: { type: ['number', 'null'] },
          totalPrice: { type: 'number' },
          discountAmount: { type: ['number', 'null'] },
          weight: { type: ['number', 'null'] },
          unit: { type: ['string', 'null'] },
        },
      },
    },
    adjustments: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'label', 'amount'],
        properties: {
          kind: {
            type: 'string',
            enum: ['basket_discount', 'loyalty_discount', 'other'],
          },
          label: { type: ['string', 'null'] },
          amount: {
            type: 'number',
            description: 'Signed TRY. Discounts are negative.',
          },
        },
      },
    },
  },
} as const;

export const parsedReceiptItemSchema = z.object({
  rawName: z.string().min(1),
  normalizedName: z.string().nullable().optional().default(null),
  quantity: z.number().finite().positive(),
  unitPrice: z.number().finite().nonnegative().nullable().optional().default(null),
  totalPrice: z.number().finite(),
  discountAmount: z.number().finite().nonnegative().nullable().optional().default(null),
  weight: z.number().finite().positive().nullable().optional().default(null),
  unit: z.string().nullable().optional().default(null),
});

export const receiptAdjustmentSchema = z.object({
  kind: z.enum(['basket_discount', 'loyalty_discount', 'other']),
  label: z.string().nullable().optional().default(null),
  amount: z.number().finite(),
});

export const parsedReceiptSchema = z.object({
  merchant: z.string().nullable(),
  date: z.string().nullable(),
  receiptNumber: z.string().nullable().optional().default(null),
  total: z.number().finite().nullable(),
  items: z.array(parsedReceiptItemSchema),
  adjustments: z.array(receiptAdjustmentSchema).optional().default([]),
  validationWarnings: z.array(z.string()).optional().default([]),
});

export type ParsedReceiptItem = z.infer<typeof parsedReceiptItemSchema>;
export type ReceiptAdjustment = z.infer<typeof receiptAdjustmentSchema>;
export type ParsedReceiptResponse = z.infer<typeof parsedReceiptSchema>;

export type ParsedReceiptWarning =
  | 'ITEM_TOTAL_MISMATCH'
  | 'EMPTY_ITEMS'
  | 'NOISE_LINES_REMOVED'
  | 'SUSPECT_DATE';
