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

export type ParsedReceiptItem = {
  rawName: string;
  normalizedName?: string;
  quantity: number;
  unitPrice?: number;
  totalPrice: number;
};

export type ParsedReceipt = {
  merchant: string | null;
  date: string | null;
  total: number | null;
  items: ParsedReceiptItem[];
};

export type EditableReceiptItem = {
  localId: string;
  rawName: string;
  quantity: number;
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
