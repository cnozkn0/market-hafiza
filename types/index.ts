export type Receipt = {
  id: string;
  merchant: string;
  purchaseDate: string; // YYYY-MM-DD
  totalAmountCents: number;
  imageUri: string | null;
  createdAt: string;
};

export type Product = {
  id: string;
  normalizedName: string;
  displayName: string;
  brand?: string | null;
  baseName?: string | null;
  sizeValue?: number | null;
  sizeUnit?: string | null;
  variant?: string | null;
  barcode?: string | null;
  createdAt: string;
};

export type ReceiptItem = {
  id: string;
  receiptId: string;
  productId: string;
  rawName: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
};

export type ReceiptItemWithProduct = ReceiptItem & {
  displayName: string;
  merchant?: string;
  purchaseDate?: string;
};

export type ReceiptWithItems = Receipt & {
  items: ReceiptItemWithProduct[];
  itemCount: number;
};

export type SplitPerson = {
  id: string;
  receiptId: string;
  name: string;
};

export type AllocationType = 'person' | 'shared';

export type SplitAllocation = {
  id: string;
  receiptItemId: string;
  personId: string | null;
  allocationType: AllocationType;
  amountCents: number;
};

/** Optional unit hint from receipt (kg, g, adet, lt, …). */
export type ParsedReceiptItemUnit = string;

/**
 * Structured product line from OCR/AI.
 * Money values are TRY floats (not kuruş). Prefer null over guessing.
 */
export type ParsedReceiptItem = {
  rawName: string;
  /** Kept for backward compat; do not aggressively correct OCR typos. */
  normalizedName?: string | null;
  quantity: number;
  unitPrice?: number | null;
  /** Line amount charged after any item-level discount. */
  totalPrice: number;
  /** Absolute item-level discount (positive). Null/omit if none. */
  discountAmount?: number | null;
  /** Weighed goods mass when distinct from quantity (optional). */
  weight?: number | null;
  unit?: ParsedReceiptItemUnit | null;
};

export type ReceiptAdjustmentKind =
  | 'basket_discount'
  | 'loyalty_discount'
  | 'other';

/**
 * Receipt-level money adjustment not attributable to a single line.
 * Do not randomly spread basket discounts across items.
 * `amount` is signed TRY: discounts are negative.
 */
export type ReceiptAdjustment = {
  kind: ReceiptAdjustmentKind;
  label: string | null;
  amount: number;
};

export type ParsedReceiptWarning =
  | 'ITEM_TOTAL_MISMATCH'
  | 'EMPTY_ITEMS'
  | 'NOISE_LINES_REMOVED'
  | 'SUSPECT_DATE'
  | 'TOTAL_NOT_FOUND'
  | 'DATE_NOT_FOUND'
  | 'LOW_OCR_CONFIDENCE';

export type ParsedReceipt = {
  merchant: string | null;
  /** Original OCR merchant header when normalized. */
  rawMerchant?: string | null;
  /** Purchase date YYYY-MM-DD only (time is discarded). */
  date: string | null;
  receiptNumber?: string | null;
  total: number | null;
  items: ParsedReceiptItem[];
  adjustments?: ReceiptAdjustment[];
  validationWarnings?: ParsedReceiptWarning[];
};

export type EditableReceiptItem = {
  localId: string;
  rawName: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
};

export type EditableReceiptDraft = {
  merchant: string;
  purchaseDate: string;
  totalAmountCents: number;
  imageUri: string | null;
  items: EditableReceiptItem[];
};

export type ProductMemoryRow = {
  productId: string;
  displayName: string;
  lastPriceCents: number;
  lastMerchant: string;
  lastPurchaseDate: string;
  purchaseCount: number;
  previousPriceCents: number | null;
  changePercent: number | null;
};

export type ProductStats = {
  productId: string;
  displayName: string;
  lastPriceCents: number;
  previousPriceCents: number | null;
  changePercent: number | null;
  minPriceCents: number;
  maxPriceCents: number;
  avgPriceCents: number;
  purchaseCount: number;
};

export type ProductPurchaseHistory = {
  receiptItemId: string;
  receiptId: string;
  purchaseDate: string;
  merchant: string;
  unitPriceCents: number;
  totalPriceCents: number;
  quantity: number;
};

export type PriceChangeHighlight = {
  productId: string;
  displayName: string;
  lastPriceCents: number;
  changePercent: number;
};

export type InflationSummary = {
  overallChangePercent: number | null;
  lookbackLabel: string;
  topMovers: Array<{
    productId: string;
    displayName: string;
    changePercent: number;
  }>;
  estimatedImpactCents: number | null;
  comparableProductCount: number;
};

export type SplitResult = {
  personId: string;
  name: string;
  amountCents: number;
};
