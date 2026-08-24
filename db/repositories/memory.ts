import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  PriceChangeHighlight,
  ProductMemoryRow,
  ProductPurchaseHistory,
  ProductStats,
} from '@/types';
import { calcChangePercent, average } from '@/utils/percentage';
import { daysBefore, todayISO } from '@/utils/date';
import { INFLATION_LOOKBACK_DAYS } from '@/constants/config';

export async function listProductMemory(
  db: SQLiteDatabase,
  search?: string,
): Promise<ProductMemoryRow[]> {
  const products = await db.getAllAsync<{
    id: string;
    display_name: string;
  }>(
    search?.trim()
      ? `SELECT id, display_name FROM products
         WHERE display_name LIKE ?
         ORDER BY display_name COLLATE NOCASE ASC`
      : `SELECT id, display_name FROM products
         ORDER BY display_name COLLATE NOCASE ASC`,
    search?.trim() ? [`%${search.trim()}%`] : [],
  );

  const rows: ProductMemoryRow[] = [];

  for (const product of products) {
    const purchases = await db.getAllAsync<{
      unit_price_cents: number;
      merchant: string;
      purchase_date: string;
    }>(
      `SELECT ri.unit_price_cents, r.merchant, r.purchase_date
       FROM receipt_items ri
       JOIN receipts r ON r.id = ri.receipt_id
       WHERE ri.product_id = ?
       ORDER BY r.purchase_date DESC, r.created_at DESC`,
      [product.id],
    );

    if (purchases.length === 0) continue;

    const latest = purchases[0];
    const previous = purchases[1] ?? null;
    const changePercent = calcChangePercent(
      latest.unit_price_cents,
      previous?.unit_price_cents,
    );

    rows.push({
      productId: product.id,
      displayName: product.display_name,
      lastPriceCents: latest.unit_price_cents,
      lastMerchant: latest.merchant,
      lastPurchaseDate: latest.purchase_date,
      purchaseCount: purchases.length,
      previousPriceCents: previous?.unit_price_cents ?? null,
      changePercent,
    });
  }

  return rows.sort((a, b) =>
    b.lastPurchaseDate.localeCompare(a.lastPurchaseDate),
  );
}

export async function getRecentPurchases(
  db: SQLiteDatabase,
  limit = 8,
): Promise<ProductMemoryRow[]> {
  const all = await listProductMemory(db);
  return all.slice(0, limit);
}

export async function getPriceChangeHighlights(
  db: SQLiteDatabase,
  limit = 6,
): Promise<PriceChangeHighlight[]> {
  const all = await listProductMemory(db);
  return all
    .filter((row) => row.changePercent != null && Math.abs(row.changePercent) >= 0.5)
    .sort((a, b) => Math.abs(b.changePercent!) - Math.abs(a.changePercent!))
    .slice(0, limit)
    .map((row) => ({
      productId: row.productId,
      displayName: row.displayName,
      lastPriceCents: row.lastPriceCents,
      changePercent: row.changePercent!,
    }));
}

export async function getProductStats(
  db: SQLiteDatabase,
  productId: string,
): Promise<ProductStats | null> {
  const product = await db.getFirstAsync<{ id: string; display_name: string }>(
    'SELECT id, display_name FROM products WHERE id = ?',
    [productId],
  );
  if (!product) return null;

  const purchases = await db.getAllAsync<{ unit_price_cents: number }>(
    `SELECT ri.unit_price_cents
     FROM receipt_items ri
     JOIN receipts r ON r.id = ri.receipt_id
     WHERE ri.product_id = ?
     ORDER BY r.purchase_date DESC, r.created_at DESC`,
    [productId],
  );

  if (purchases.length === 0) return null;

  const prices = purchases.map((p) => p.unit_price_cents);
  const last = prices[0];
  const previous = prices[1] ?? null;

  return {
    productId: product.id,
    displayName: product.display_name,
    lastPriceCents: last,
    previousPriceCents: previous,
    changePercent: calcChangePercent(last, previous),
    minPriceCents: Math.min(...prices),
    maxPriceCents: Math.max(...prices),
    avgPriceCents: average(prices) ?? last,
    purchaseCount: prices.length,
  };
}

export async function getProductHistory(
  db: SQLiteDatabase,
  productId: string,
): Promise<ProductPurchaseHistory[]> {
  const rows = await db.getAllAsync<{
    receipt_item_id: string;
    receipt_id: string;
    purchase_date: string;
    merchant: string;
    unit_price_cents: number;
    total_price_cents: number;
    quantity: number;
  }>(
    `SELECT ri.id as receipt_item_id,
            ri.receipt_id,
            r.purchase_date,
            r.merchant,
            ri.unit_price_cents,
            ri.total_price_cents,
            ri.quantity
     FROM receipt_items ri
     JOIN receipts r ON r.id = ri.receipt_id
     WHERE ri.product_id = ?
     ORDER BY r.purchase_date DESC, r.created_at DESC`,
    [productId],
  );

  return rows.map((row) => ({
    receiptItemId: row.receipt_item_id,
    receiptId: row.receipt_id,
    purchaseDate: row.purchase_date,
    merchant: row.merchant,
    unitPriceCents: row.unit_price_cents,
    totalPriceCents: row.total_price_cents,
    quantity: row.quantity,
  }));
}

export async function getMonthlyPersonalInflation(
  db: SQLiteDatabase,
): Promise<number | null> {
  const lookbackStart = daysBefore(todayISO(), INFLATION_LOOKBACK_DAYS);
  const products = await db.getAllAsync<{ id: string }>('SELECT id FROM products');
  const changes: number[] = [];

  for (const product of products) {
    const purchases = await db.getAllAsync<{
      unit_price_cents: number;
      purchase_date: string;
    }>(
      `SELECT ri.unit_price_cents, r.purchase_date
       FROM receipt_items ri
       JOIN receipts r ON r.id = ri.receipt_id
       WHERE ri.product_id = ?
       ORDER BY r.purchase_date ASC, r.created_at ASC`,
      [product.id],
    );

    if (purchases.length < 2) continue;

    const recent = [...purchases].reverse().find((p) => p.purchase_date >= lookbackStart)
      ?? purchases[purchases.length - 1];
    const olderCandidates = purchases.filter((p) => p.purchase_date < recent.purchase_date);
    if (olderCandidates.length === 0) continue;

    const older = olderCandidates[olderCandidates.length - 1];
    const change = calcChangePercent(recent.unit_price_cents, older.unit_price_cents);
    if (change != null) changes.push(change);
  }

  if (changes.length === 0) return null;
  const avg = changes.reduce((a, b) => a + b, 0) / changes.length;
  return Math.round(avg * 10) / 10;
}
